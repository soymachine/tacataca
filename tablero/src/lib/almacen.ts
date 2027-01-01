import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  type Area, type Campos, type Estado, type Novedad, type Principal, type Tarjeta,
  DUENO, VISITANTE, avisoArrancando, encargadaHasta, fusionHasta, leerArea, leerPrincipal, leerTarjeta, nombreCorto, nombreEstado, seEncarga, seFusiona,
} from './datos';
import { type Orden, disparar } from './encargo';

type Paso = { texto: string; deshacer: () => Promise<void> };
export type Conexion = 'abriendo' | 'lista' | 'tarda' | 'sin-base' | 'cortada';

/** Cómo va lo que se ha pedido a un agente en esta pantalla. Con «sin-apuntar» el agente ha arrancado, pero no se pudo guardar. */
export type Pedido = { fase: 'llamando' | 'fallo' | 'duda' | 'sin-apuntar'; texto: string; enlace?: string };

/** Aviso que se enseña tal cual. */
class Aviso extends Error {}
/** Otra sesión cambió el mismo dato mientras se editaba. */
export class Choque extends Aviso {
  constructor(readonly ahora: Tarjeta) {
    super('Otra sesión ha cambiado esto mientras escribías. Revisa y vuelve a guardar si quieres dejar lo tuyo.');
  }
}

function porque(e: unknown): string {
  if (e instanceof Aviso) return e.message;
  const codigo = (e as DbError | undefined)?.code;
  if (codigo === 'invalid_argument') return 'No se ha guardado: esa tarjeta ya no existe o no tienes permiso para cambiarla.';
  if (codigo === 'quota_exceeded') return 'No se ha guardado: la base de datos del tablero está llena.';
  if (codigo === 'revoked' || codigo === 'not_granted') return 'Se ha perdido el acceso a los datos. Vuelve a abrir el tablero.';
  return 'No se ha guardado. Comprueba la conexión y prueba otra vez.';
}

export function useAlmacen() {
  const [db, setDb] = useState<BaseDatos | null>(null);
  const [quien, setQuien] = useState(VISITANTE);
  const [conexion, setConexion] = useState<Conexion>('abriendo');
  const [tarjetas, setTarjetas] = useState<Tarjeta[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [pila, setPila] = useState<Paso[]>([]);
  const pilaRef = useRef<Paso[]>([]);
  // Mientras se guarda un arrastre, la tarjeta ya se ve en su columna nueva.
  const [moviendo, setMoviendo] = useState<Record<string, Estado>>({});
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  // undefined: aún no se sabe; null: esta vista no puede usar conectores.
  const [mcp, setMcp] = useState<Conectores | null | undefined>(undefined);
  const [pedidos, setPedidos] = useState<Record<string, Pedido>>({});
  const llamando = useRef(new Set<string>());
  const [ahora, setAhora] = useState(Date.now);

  useEffect(() => {
    const cada = setInterval(() => setAhora(Date.now()), 20_000);
    return () => clearInterval(cada);
  }, []);

  useEffect(() => {
    let vivo = true;
    const bajas: (() => void)[] = [];
    const reloj = setTimeout(() => setConexion((c) => (c === 'abriendo' ? 'tarda' : c)), 10_000);
    void (async () => {
      const base = (await window.claude?.use('db').catch(() => null)) ?? null;
      if (!vivo) return;
      if (!base) return setConexion('sin-base');
      const cae = (): void => setConexion('cortada');
      bajas.push(
        base.collection('tarjetas').onSnapshot((s) => {
          setTarjetas(s.docs.map((d) => leerTarjeta(d.id, d.data() ?? {})));
          if (!s.metadata.fromCache) setConexion('lista');
        }, cae),
        base.collection('areas').onSnapshot((s) => {
          setAreas(s.docs.map((d) => leerArea(d.id, d.data() ?? {})).sort((a, b) => a.orden - b.orden));
        }, cae),
        base.doc('estado/principal').onSnapshot((s) => setPrincipal(s.exists ? leerPrincipal(s.data() ?? {}) : null), cae),
      );
      setDb(base);
      void (window.claude?.use('mcp').catch(() => null) ?? Promise.resolve(null)).then((m) => { if (vivo) setMcp(m); });
      const usuario = (await window.claude?.use('user').catch(() => null)) ?? null;
      if (vivo && (await usuario?.isOwner().catch(() => null))) setQuien(DUENO);
    })();
    return () => {
      vivo = false;
      clearTimeout(reloj);
      bajas.forEach((f) => f());
    };
  }, []);

  /** Los guardados van de uno en uno, como pide la base de datos. */
  const enCola = useCallback(<T,>(f: () => Promise<T>): Promise<T> => {
    const p = cola.current.then(f, f);
    cola.current = p.catch(() => undefined);
    return p;
  }, []);

  const deshacer = useCallback(async () => {
    const paso = pilaRef.current.at(-1);
    if (!paso) return;
    pilaRef.current = pilaRef.current.slice(0, -1);
    setPila(pilaRef.current);
    try {
      await enCola(paso.deshacer);
      toast(`Deshecho: ${paso.texto}`);
    } catch (e) {
      toast.error(porque(e));
    }
  }, [enCola]);

  const acciones = useMemo(() => {
    const ref = (id: string): RefDoc => {
      if (!db) throw new Aviso('El tablero aún no está conectado a sus datos.');
      return db.doc(`tarjetas/${id}`);
    };
    const leer = async (id: string): Promise<{ crudo: Record<string, unknown>; tarjeta: Tarjeta } | null> => {
      const s = await ref(id).get();
      const crudo = s.data();
      return s.exists && crudo ? { crudo, tarjeta: leerTarjeta(id, crudo) } : null;
    };
    const apilar = (texto: string, vuelta: () => Promise<void>): void => {
      const paso = { texto, deshacer: vuelta };
      pilaRef.current = [...pilaRef.current, paso].slice(-30);
      setPila(pilaRef.current);
      toast(texto, {
        duration: 7000,
        action: { label: 'Deshacer', onClick: () => { if (pilaRef.current.at(-1) === paso) void deshacer(); else toast.error('Has hecho otra cosa después. Usa «Deshacer» arriba, paso a paso.'); } },
      });
    };
    const intenta = async <T,>(f: () => Promise<T>): Promise<T | null> => {
      try {
        return await enCola(f);
      } catch (e) {
        toast.error(porque(e));
        if (e instanceof Choque) throw e;
        return null;
      }
    };

    /** Cambia solo los campos dados; `base` es lo que se veía al empezar a editar. */
    const cambiar = (id: string, campos: Partial<Campos>, aviso: string, nota?: string, base?: Tarjeta) =>
      intenta(async () => {
        const antes = await leer(id);
        if (!antes) throw new Aviso('Esa tarjeta ya no existe: la han borrado desde otro sitio.');
        const claves = Object.keys(campos) as (keyof Campos)[];
        if (base && claves.some((k) => antes.tarjeta[k] !== base[k])) throw new Choque(antes.tarjeta);
        const tocado = new Date().toISOString();
        const novedad: Novedad | null = nota ? { f: tocado, q: quien, t: nota } : null;
        const nuevas = (l: Novedad[]) => ({ novedades: novedad ? [...l, novedad] : l });
        await ref(id).update({ ...campos, tocado, ...(novedad ? nuevas(antes.tarjeta.novedades) : {}) });
        apilar(aviso, async () => {
          const hoy = await leer(id);
          if (!hoy) throw new Aviso('No se puede deshacer: la tarjeta ya no existe.');
          if (!claves.length && (llamando.current.has(`avisar:${id}`) || hoy.tarjeta.avisada >= tocado)) {
            throw new Aviso('No se deshace: ya se ha avisado a un agente para que lo lea.');
          }
          if (claves.some((k) => hoy.tarjeta[k] !== campos[k])) {
            throw new Aviso('No se deshace: otra sesión ha cambiado esa tarjeta después.');
          }
          await ref(id).update({
            ...Object.fromEntries(claves.map((k) => [k, antes.tarjeta[k]])),
            tocado: hoy.tarjeta.tocado === tocado ? antes.tarjeta.tocado : new Date().toISOString(),
            ...(novedad
              ? { novedades: hoy.tarjeta.novedades.filter((n) => !(n.f === novedad.f && n.q === novedad.q && n.t === novedad.t)) }
              : {}),
          });
          // Sin el comentario, el fallo al avisar ya no viene a cuento.
          if (!claves.length) setPedidos(({ [`avisar:${id}`]: _, ...resto }) => resto);
        });
        return true;
      });

    return {
      cambiar,
      crear: (campos: Campos) =>
        intenta(async () => {
          const raiz = nombreCorto(campos.titulo);
          let id = raiz;
          for (let n = 2; await leer(id); n++) id = `${raiz}-${n}`;
          const f = new Date().toISOString();
          await ref(id).set({ ...campos, creado: f, tocado: f, novedades: [{ f, q: quien, t: 'Tarjeta creada.' }] });
          apilar(`Creada «${campos.titulo}»`, async () => {
            const hoy = await leer(id);
            if (hoy && hoy.tarjeta.tocado !== f) throw new Aviso('No se deshace: esa tarjeta ya tiene cambios posteriores.');
            await ref(id).delete();
          });
          return id;
        }),
      mover: async (t: Tarjeta, estado: Estado) => {
        if (t.estado === estado) return;
        setMoviendo((m) => ({ ...m, [t.id]: estado }));
        await cambiar(t.id, { estado }, `«${t.titulo}» pasa a ${nombreEstado(estado)}`, `Pasa de ${nombreEstado(t.estado)} a ${nombreEstado(estado)}.`);
        setMoviendo(({ [t.id]: _, ...resto }) => resto);
      },
      /** Llama a la tarea una sola vez y, solo si arranca, lo apunta en la tarjeta. */
      pedir: async (t: Tarjeta, orden: Exclude<Orden, 'avisar'>): Promise<void> => {
        const clave = `${orden}:${t.id}`;
        const no = orden === 'encargar' ? 'No se ha encargado' : 'No se ha pedido la fusión';
        if (!mcp || llamando.current.has(clave)) return;
        llamando.current.add(clave);
        const pon = (e: Pedido | null): void => setPedidos(({ [clave]: _, ...resto }) => (e ? { ...resto, [clave]: e } : resto));
        pon({ fase: 'llamando', texto: '' });
        try {
          // Primero acaba lo que se esté guardando; luego se mira la tarjeta tal como está ahora.
          const hoy = (await enCola(() => leer(t.id)))?.tarjeta;
          if (!hoy) throw new Aviso(`${no}: la tarjeta ya no existe.`);
          if (fusionHasta(hoy, Date.now())) throw new Aviso(`${no}: su fusión ya está en marcha.`);
          if (avisoArrancando(hoy, Date.now())) throw new Aviso(`${no}: hay un agente arrancando con tu comentario.`);
          if (orden === 'encargar') {
            if (!seEncarga(hoy.estado)) throw new Aviso(`${no}: la tarjeta está en «${nombreEstado(hoy.estado)}».`);
            if (encargadaHasta(hoy, Date.now())) throw new Aviso(`${no}: ya se encargó hace menos de media hora.`);
          } else {
            if (!seFusiona(hoy, principal)) throw new Aviso(`${no}: la tarjeta ya no está para revisar o no tiene una rama propia.`);
            // Se da por bueno lo que se estaba viendo, no lo que haya llegado después.
            if (hoy.rama !== t.rama) throw new Aviso(`${no}: la tarjeta ha cambiado de rama. Revísala otra vez.`);
          }
          const r = await disparar(mcp, orden, t.id);
          if (r.fase !== 'arranca') return pon(r);
          const f = new Date().toISOString();
          try {
            await enCola(async () => {
              const antes = await leer(t.id);
              if (!antes) throw new Aviso('La tarjeta ya no existe.');
              const nota = orden === 'encargar' ? 'Encargada a un agente.' : 'Dada por buena. Pedida la fusión.';
              await ref(t.id).update({
                ...(orden === 'fusionar'
                  ? { fusion: f, enlaceFusion: r.sesion }
                  // Si el agente ha sido más rápido y ya la tiene en curso, se queda ahí.
                  : { ...(antes.tarjeta.estado === 'curso' ? {} : { estado: 'hacer' }), encargada: f, enlace: r.sesion }),
                tocado: f,
                novedades: [...antes.tarjeta.novedades, { f, q: quien, t: nota }],
              });
            });
            pon(null);
            toast(orden === 'encargar' ? `Encargada «${hoy.titulo}»` : `Fusión pedida: «${hoy.titulo}»`);
          } catch {
            pon({
              fase: 'sin-apuntar', enlace: r.sesion,
              texto: orden === 'encargar'
                ? 'El agente ha arrancado, pero no se ha podido apuntar en la tarjeta. No la encargues otra vez.'
                : 'El agente ha arrancado, pero no se ha podido apuntar tu permiso en la tarjeta, así que no fusionará. Vuelve a abrir el tablero y repítelo.',
            });
          }
        } catch (e) {
          pon({ fase: 'fallo', texto: e instanceof Aviso ? e.message : `${no}: no se ha podido leer la tarjeta.` });
        } finally {
          llamando.current.delete(clave);
        }
      },
      /** Abre una sesión que lea los comentarios ya guardados. Devuelve su enlace si todo ha ido bien; si no, lo cuenta en `pedidos`. */
      avisar: async (t: Tarjeta): Promise<string | null> => {
        const clave = `avisar:${t.id}`;
        if (!mcp || llamando.current.has(clave)) return null;
        llamando.current.add(clave);
        const pon = (e: Pedido | null): void => setPedidos(({ [clave]: _, ...resto }) => (e ? { ...resto, [clave]: e } : resto));
        pon({ fase: 'llamando', texto: '' });
        try {
          const r = await disparar(mcp, 'avisar', t.id);
          if (r.fase !== 'arranca') {
            pon(r);
            return null;
          }
          try {
            // Ni «enlace», ni columna, ni rama: el agente nuevo mira ahí quién llevaba la tarjeta.
            await enCola(() => {
              const f = new Date().toISOString();
              return ref(t.id).update({ avisada: f, enlaceAviso: r.sesion, tocado: f });
            });
            pon(null);
            return r.sesion;
          } catch {
            pon({ fase: 'sin-apuntar', enlace: r.sesion, texto: 'El agente ha arrancado, pero no se ha podido apuntar en la tarjeta. No lo avises otra vez.' });
            return null;
          }
        } finally {
          llamando.current.delete(clave);
        }
      },
      anotar: (t: Tarjeta, nota: string) => cambiar(t.id, {}, 'Novedad apuntada', nota),
      borrar: (t: Tarjeta) =>
        intenta(async () => {
          const antes = await leer(t.id);
          if (!antes) throw new Aviso('Esa tarjeta ya estaba borrada.');
          await ref(t.id).delete();
          apilar(`Borrada «${t.titulo}»`, async () => {
            if (await leer(t.id)) throw new Aviso('No se recupera: ya hay otra tarjeta con ese nombre.');
            await ref(t.id).set(structuredClone(antes.crudo));
          });
          return true;
        }),
    };
  }, [db, mcp, principal, quien, enCola, deshacer]);

  const vistas = useMemo(
    () =>
      tarjetas
        .map((t) => (moviendo[t.id] ? { ...t, estado: moviendo[t.id]! } : t))
        .sort((a, b) => b.tocado.localeCompare(a.tocado)),
    [tarjetas, moviendo],
  );
  // Se fusiona de una en una: dos a la vez se pisarían en la rama principal.
  const fusionando = tarjetas.find((t) => fusionHasta(t, ahora) !== null || pedidos[`fusionar:${t.id}`]?.fase === 'llamando') ?? null;
  return { conexion, ahora, puedeAvisar: Boolean(mcp) && quien === DUENO, mcp, pedidos, fusionando, tarjetas: vistas, areas, principal, acciones, deshacer, ultimo: pila.at(-1)?.texto ?? null };
}
export type Almacen = ReturnType<typeof useAlmacen>;
