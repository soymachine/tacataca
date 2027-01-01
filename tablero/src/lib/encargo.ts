/** Lo que llama a un agente: dispara una tarea programada de la cuenta de Dani, que abre una sesión nueva. Avisar usa la misma tarea que encargar. */
const TAREAS = {
  encargar: { id: 'trig_01U6TE46pHbEQ3fBg8XKywYV', mensaje: 'Tarjeta' },
  avisar: { id: 'trig_01U6TE46pHbEQ3fBg8XKywYV', mensaje: 'Comentario' },
  fusionar: { id: 'trig_01WzrreixGvr9TZq2cHNjEsZ', mensaje: 'Fusionar' },
} as const;
export type Orden = keyof typeof TAREAS;
export const enlaceTarea = (o: Orden): string => `https://claude.ai/code/routines/${TAREAS[o].id}`;
export const CONECTOR = 'Claude Code Remote';

/** Lo que se sabe al volver de la llamada. «duda» no es «fallo»: el agente puede haber arrancado. */
export type Resultado = { fase: 'arranca'; sesion: string } | { fase: 'fallo' | 'duda'; texto: string };

const DUDA = 'No se sabe si el agente ha arrancado. Míralo en la tarea antes de repetirlo.';
/** Con estos códigos la llamada no llegó a la tarea: seguro que no hay sesión nueva. */
const NO_LLEGO: Partial<Record<string, string>> = {
  needs_reauth: `Hay que volver a conectar «${CONECTOR}» en los ajustes de conectores de claude.ai.`,
  server_not_connected: `«${CONECTOR}» no está conectado en tu cuenta. Míralo en los ajustes de conectores de claude.ai.`,
  server_not_found: `No se encuentra el conector «${CONECTOR}».`,
  selection_required: `Tienes más de un conector «${CONECTOR}» y hay que elegir uno.`,
  not_in_manifest: `No has dado permiso a esta página para usar «${CONECTOR}».`,
  blocked_by_policy: 'Esa herramienta no está disponible para esta página.',
  approval_required: 'Faltaba tu permiso y no se ha dado.',
  consent_required: 'Faltaba tu permiso y no se ha dado.',
  rate_limited: 'Demasiadas llamadas seguidas. Espera un poco.',
  user_changed: 'Ha cambiado la cuenta. Vuelve a abrir el tablero.',
  bad_request: 'La página ha hecho mal la llamada.',
  transform_error: 'La página ha hecho mal la llamada.',
  self_only: 'Esa herramienta no está disponible para esta página.',
  not_granted: 'Esta vista no puede usar conectores. Abre el tablero en claude.ai.',
  capability_disabled: 'Esta vista no puede usar conectores. Abre el tablero en claude.ai.',
  capability_removed: 'Esta vista no puede usar conectores. Abre el tablero en claude.ai.',
  held_export: 'Esta vista no puede usar conectores. Abre el tablero en claude.ai.',
};

/** Busca `session_id` esté donde esté: en la respuesta o en un texto con JSON dentro. */
function buscarSesion(v: unknown, hondo = 0): string | null {
  if (hondo > 6) return null;
  if (typeof v === 'string') {
    if (!/^\s*[[{]/.test(v)) return null;
    try { return buscarSesion(JSON.parse(v), hondo + 1); } catch { return null; }
  }
  if (typeof v !== 'object' || v === null) return null;
  const suya = (v as Record<string, unknown>).session_id;
  if (typeof suya === 'string' && /^(cse|session)_\w+$/.test(suya)) return suya.replace(/^cse_/, 'session_');
  for (const x of Object.values(v)) {
    const s = buscarSesion(x, hondo + 1);
    if (s) return s;
  }
  return null;
}

/** Una sola llamada. Nunca se reintenta: repetirla abriría otra sesión. */
export async function disparar(mcp: Conectores, orden: Orden, id: string): Promise<Resultado> {
  if (!/^[\p{L}\p{N}_.-]+$/u.test(id)) return { fase: 'fallo', texto: 'El nombre corto de la tarjeta tiene caracteres raros.' };
  try {
    const r = await mcp.callTool(CONECTOR, 'fire_trigger', { trigger_id: TAREAS[orden].id, text: `${TAREAS[orden].mensaje}: tarjetas/${id}` }, { cache: false });
    const sesion = buscarSesion(r);
    return sesion ? { fase: 'arranca', sesion: `https://claude.ai/code/${sesion}` } : { fase: 'duda', texto: DUDA };
  } catch (e) {
    const { code = '', message = '' } = (e ?? {}) as Partial<DbError>;
    const texto = NO_LLEGO[code];
    if (texto) return { fase: 'fallo', texto };
    if (code === 'tool_error' && !/time.?out|deadline|unavailable|internal/i.test(message)) {
      return { fase: 'fallo', texto: `La tarea ha respondido con un error: ${message.slice(0, 300) || 'sin más detalles'}` };
    }
    return { fase: 'duda', texto: DUDA };
  }
}
