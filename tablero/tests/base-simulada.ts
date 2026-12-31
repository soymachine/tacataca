/** Base de datos de mentira con las reglas de la de verdad. Se inyecta en la página; no va en el tablero publicado. */
export type Semilla = Record<string, Record<string, unknown>>;

/** Qué contesta la tarea al encargar; un código es un rechazo del conector. */
export type Tarea = 'arranca' | 'sin-sesion' | 'no-apunta' | 'sin-conectores' | { code: string; message: string };

export function simular({ semilla, modo, tarea = 'arranca' }: { semilla: Semilla; modo: 'bien' | 'sin-base' | 'falla'; tarea?: Tarea }): void {
  const llamadas: unknown[] = [];
  let guardaMal = modo === 'falla';
  const clave = 'base-simulada';
  const guardado = localStorage.getItem(clave);
  const docs = new Map<string, Record<string, unknown>>(Object.entries(guardado ? JSON.parse(guardado) : semilla));
  const oyentes = new Set<() => void>();
  const espera = (): Promise<void> => new Promise((r) => setTimeout(r, 25));
  const congela = <T>(v: T): T => {
    if (v && typeof v === 'object') Object.values(Object.freeze(v)).forEach(congela);
    return v;
  };
  const meta = { fromCache: false, hasPendingWrites: false };
  const foto = (ruta: string) => {
    const d = docs.get(ruta);
    return { id: ruta.split('/').pop()!, exists: Boolean(d), data: () => (d ? congela(structuredClone(d)) : undefined), metadata: meta };
  };
  const cambia = (): void => {
    localStorage.setItem(clave, JSON.stringify(Object.fromEntries(docs)));
    oyentes.forEach((f) => f());
  };
  const escribe = async (f: () => void): Promise<void> => {
    await espera();
    if (guardaMal) throw { code: 'unavailable', message: 'simulado' };
    f();
    cambia();
  };
  const escucha = (f: () => void): (() => void) => {
    oyentes.add(f);
    setTimeout(f, 25);
    return () => oyentes.delete(f);
  };
  const db = {
    doc: (ruta: string) => ({
      get: async () => { await espera(); return foto(ruta); },
      set: (d: Record<string, unknown>) => escribe(() => docs.set(ruta, structuredClone(d))),
      update: (d: Record<string, unknown>) =>
        escribe(() => {
          if (!docs.has(ruta)) throw { code: 'invalid_argument', message: 'no existe' };
          docs.set(ruta, { ...docs.get(ruta), ...structuredClone(d) });
        }),
      delete: () => escribe(() => docs.delete(ruta)),
      onSnapshot: (f: (s: unknown) => void) => escucha(() => f(foto(ruta))),
    }),
    collection: (col: string) => ({
      onSnapshot: (f: (s: unknown) => void) =>
        escucha(() => f({ docs: [...docs.keys()].filter((r) => r.startsWith(`${col}/`)).map(foto), metadata: meta })),
    }),
  };
  const mcp = {
    callTool: async (...a: unknown[]) => {
      llamadas.push(a);
      await new Promise((r) => setTimeout(r, 400));
      if (typeof tarea === 'object') throw tarea;
      if (tarea === 'no-apunta') guardaMal = true;
      const cuerpo = tarea === 'sin-sesion' ? {} : { session_id: 'cse_01Prueba' };
      return { content: [{ type: 'text', text: JSON.stringify(cuerpo) }], payload: cuerpo };
    },
  };
  const capacidades: Record<string, unknown> = {
    db: modo === 'sin-base' ? null : db,
    user: { isOwner: async () => true },
    mcp: tarea === 'sin-conectores' ? null : mcp,
  };
  Object.assign(window, {
    claude: { use: async (n: string) => capacidades[n] ?? null },
    __llamadas: llamadas,
    /** Lo que haría otra sesión escribiendo por su cuenta. */
    __otra: (ruta: string, d: Record<string, unknown>) => { docs.set(ruta, { ...docs.get(ruta), ...d }); cambia(); },
    __leer: (ruta: string) => docs.get(ruta) ?? null,
    __rutas: () => [...docs.keys()],
  });
}
