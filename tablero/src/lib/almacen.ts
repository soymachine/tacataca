import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  type Area, type Campos, type Estado, type Novedad, type Principal, type Tarjeta,
  leerArea, leerPrincipal, leerTarjeta, nombreCorto, nombreEstado,
} from './datos';

const DUENO = 'Dani';
type Paso = { texto: string; deshacer: () => Promise<void> };
export type Conexion = 'abriendo' | 'lista' | 'tarda' | 'sin-base' | 'cortada';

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
  const [quien, setQuien] = useState('Visitante');
  const [conexion, setConexion] = useState<Conexion>('abriendo');
  const [tarjetas, setTarjetas] = useState<Tarjeta[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [pila, setPila] = useState<Paso[]>([]);
  const pilaRef = useRef<Paso[]>([]);
  // Mientras se guarda un arrastre, la tarjeta ya se ve en su columna nueva.
  const [moviendo, setMoviendo] = useState<Record<string, Estado>>({});
  const cola = useRef<Promise<unknown>>(Promise.resolve());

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
  }, [db, quien, enCola, deshacer]);

  const vistas = useMemo(
    () =>
      tarjetas
        .map((t) => (moviendo[t.id] ? { ...t, estado: moviendo[t.id]! } : t))
        .sort((a, b) => b.tocado.localeCompare(a.tocado)),
    [tarjetas, moviendo],
  );
  return { conexion, tarjetas: vistas, areas, principal, acciones, deshacer, ultimo: pila.at(-1)?.texto ?? null };
}
export type Almacen = ReturnType<typeof useAlmacen>;
