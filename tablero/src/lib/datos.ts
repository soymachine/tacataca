/** El formato de los datos del tablero. Está descrito para los agentes en el CLAUDE.md de la raíz. */
export const ESTADOS = [
  { id: 'ideas', nombre: 'Ideas', vacio: 'Nada apuntado todavía.' },
  { id: 'hacer', nombre: 'Por hacer', vacio: 'Nada decidido y a la espera.' },
  { id: 'curso', nombre: 'En curso', vacio: 'Nadie trabaja en nada ahora.' },
  { id: 'revisar', nombre: 'Para revisar', vacio: 'Nada pendiente de tu visto bueno.' },
  { id: 'hecho', nombre: 'Hecho', vacio: 'Aún no hay nada dado por bueno.' },
] as const;
export type Estado = (typeof ESTADOS)[number]['id'];
export const TIPOS = [
  { id: 'idea', nombre: 'Idea' },
  { id: 'mejora', nombre: 'Mejora' },
  { id: 'bug', nombre: 'Bug' },
] as const;
export type Tipo = (typeof TIPOS)[number]['id'];

export type Novedad = { f: string; q: string; t: string };
export type Campos = {
  titulo: string;
  texto: string;
  tipo: Tipo;
  estado: Estado;
  area: string;
  madre: string;
  rama: string;
  sesion: string;
  enlace: string;
};
export const TIPOS_ADJUNTO = ['imagen', 'video', 'archivo'] as const;
export type Adjunto = { id: string; tipo: (typeof TIPOS_ADJUNTO)[number]; nombre: string };
export type Tarjeta = Campos & {
  id: string;
  creado: string;
  tocado: string;
  novedades: Novedad[];
  /** Qué se hizo, qué se comprobó y qué falta. Lo escribe el agente al terminar. */
  resumen: string;
  adjuntos: Adjunto[];
  /** Cuándo se pulsó «Encargar a un agente» por última vez. */
  encargada: string;
  /** Cuándo se pulsó «Dar por buena y fusionar», y la sesión que lo hace. El agente los vacía si no puede fusionar. */
  fusion: string;
  enlaceFusion: string;
  /** Cuándo se avisó a un agente de un comentario por última vez, y la sesión que se abrió. */
  avisada: string;
  enlaceAviso: string;
};
export type Area = { id: string; nombre: string; hay: string[]; falta: string[]; orden: number };
export type Principal = { rama: string; entradas: { f: string; t: string }[] };

type Crudo = Record<string, unknown>;
const texto = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const lista = (v: unknown): Crudo[] =>
  Array.isArray(v) ? v.filter((x): x is Crudo => typeof x === 'object' && x !== null) : [];
/** Una frase por línea; se admite también una lista. */
const frases = (v: unknown): string[] =>
  (Array.isArray(v) ? v.map(texto) : texto(v).split('\n')).map((s) => s.replace(/^[-•]\s*/, '').trim()).filter(Boolean);

/** Los datos los escriben varias manos: lo que falte o venga mal no debe romper la página. */
export function leerTarjeta(id: string, d: Crudo): Tarjeta {
  return {
    id,
    titulo: texto(d.titulo) || id,
    texto: texto(d.texto),
    tipo: TIPOS.find((t) => t.id === d.tipo)?.id ?? 'idea',
    estado: ESTADOS.find((e) => e.id === d.estado)?.id ?? 'ideas',
    area: texto(d.area),
    madre: texto(d.madre),
    rama: texto(d.rama),
    sesion: texto(d.sesion),
    enlace: texto(d.enlace),
    creado: texto(d.creado),
    tocado: texto(d.tocado),
    novedades: lista(d.novedades).map((n) => ({ f: texto(n.f), q: texto(n.q), t: texto(n.t) })),
    resumen: texto(d.resumen),
    adjuntos: lista(d.adjuntos)
      .map((a) => ({ id: texto(a.id), tipo: TIPOS_ADJUNTO.find((t) => t === a.tipo) ?? 'archivo', nombre: texto(a.nombre) }))
      .filter((a) => /^[\w-]+$/.test(a.id)),
    encargada: texto(d.encargada),
    fusion: texto(d.fusion),
    enlaceFusion: texto(d.enlaceFusion),
    avisada: texto(d.avisada),
    enlaceAviso: texto(d.enlaceAviso),
  };
}
export const leerArea = (id: string, d: Crudo): Area => ({
  id,
  nombre: texto(d.nombre) || id,
  hay: frases(d.hay),
  falta: frases(d.falta),
  orden: typeof d.orden === 'number' ? d.orden : 99,
});
export const leerPrincipal = (d: Crudo): Principal => ({
  rama: texto(d.rama),
  entradas: lista(d.entradas).map((e) => ({ f: texto(e.f), t: texto(e.t) })),
});

/** Una fecha sin hora se entiende como el mediodía de aquí, no como la medianoche de Londres. */
export function momento(f: string): number {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(f) ? `${f}T12:00:00` : f).getTime();
}
const DIA = 86_400_000;
const formato = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const soloDia = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });
export function fecha(f: string): string {
  const m = momento(f);
  if (Number.isNaN(m)) return f || 'sin fecha';
  return (f.length > 10 ? formato : soloDia).format(m);
}

/** Días enteros sin novedades de una tarjeta en curso, solo si pasan de dos. */
export function parada(t: Tarjeta, ahora: number): number | null {
  if (t.estado !== 'curso') return null;
  const fechas = [t.creado, ...t.novedades.map((n) => n.f)].map(momento).filter((m) => !Number.isNaN(m));
  if (!fechas.length) return null;
  const dias = (ahora - Math.max(...fechas)) / DIA;
  return dias > 2 ? Math.floor(dias) : null;
}

export const rutaAdjunto = (a: Adjunto): string => `/_blob/${a.id}`;

/** Media hora de margen para que el agente arranque y ponga la tarjeta en curso. */
const MARGEN = 30 * 60_000;
function margen(f: string, ahora: number, dura = MARGEN): number | null {
  const fin = momento(f) + dura;
  // Una fecha muy adelantada es un error, no un encargo.
  return fin > ahora && fin - ahora < 2 * dura ? fin : null;
}
/** Hasta cuándo no se puede volver a encargar, o null si ya se puede. */
export const encargadaHasta = (t: Tarjeta, ahora: number): number | null => margen(t.encargada, ahora);
/** Hasta cuándo se da por hecho que su fusión sigue en marcha, o null. */
export const fusionHasta = (t: Tarjeta, ahora: number): number | null => (t.estado === 'revisar' ? margen(t.fusion, ahora) : null);
/** Con quién firma la página. Cualquier otra firma es de un agente. */
export const DUENO = 'Dani';
export const VISITANTE = 'Visitante';
/** El agente avisado está arrancando: hasta diez minutos, o hasta que un agente escriba detrás del comentario. */
export function avisoArrancando(t: Tarjeta, ahora: number): boolean {
  if (margen(t.avisada, ahora, 10 * 60_000) === null) return false;
  const suya = (q: string): boolean => q === DUENO || q === VISITANTE;
  const comentario = t.novedades.map((n) => suya(n.q) && momento(n.f) <= momento(t.avisada)).lastIndexOf(true);
  return !t.novedades.slice(comentario + 1).some((n) => !suya(n.q));
}
/** Donde ya hay faena hecha, un comentario suele ser para que alguien siga. */
export const avisaDeSerie = (e: Estado): boolean => e === 'curso' || e === 'revisar';
/** Solo lo que espera revisión y está en una rama que no es la principal. */
export const seFusiona = (t: Tarjeta, p: Principal | null): boolean =>
  t.estado === 'revisar' && Boolean(p?.rama && t.rama) && t.rama !== p?.rama;
const reloj = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });
export const hora = (m: number): string => reloj.format(m);
export const seEncarga = (e: Estado): boolean => e === 'ideas' || e === 'hacer' || e === 'revisar';

export const plano = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export function coincide(t: Tarjeta, busca: string): boolean {
  const donde = plano([t.titulo, t.texto, t.rama, t.sesion, t.id, t.resumen, ...t.adjuntos.map((a) => a.nombre), ...t.novedades.map((n) => n.t)].join(' '));
  return plano(busca).split(/\s+/).every((p) => donde.includes(p));
}
export const nombreCorto = (titulo: string): string =>
  plano(titulo).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '') || 'tarjeta';
export const nombreEstado = (e: string): string => ESTADOS.find((x) => x.id === e)?.nombre ?? e;
