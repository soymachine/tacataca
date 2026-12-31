import { useState } from 'react';
import { Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Almacen } from '@/lib/almacen';
import { type Tarjeta, encargadaHasta, hora, seEncarga } from '@/lib/datos';
import { ENLACE_TAREA } from '@/lib/encargo';

const Fuera = ({ a, children }: { a: string; children: string }) => (
  <a className="font-bold underline underline-offset-4" href={a} target="_blank" rel="noreferrer">{children}</a>
);

/** Encargar la tarjeta a un agente: pide confirmación y cuenta cómo ha ido. */
export function Encargar({ tarjeta: t, almacen, aMedias }: { tarjeta: Tarjeta; almacen: Almacen; aMedias: boolean }) {
  const { mcp, encargos, acciones, ahora } = almacen;
  const [pregunta, setPregunta] = useState(false);
  const encargo = encargos[t.id];
  const hasta = encargadaHasta(t, Math.max(ahora, Date.now()));
  const caja = 'grid gap-2 rounded-lg border border-ring p-4';

  if (encargo?.fase === 'llamando') return <p role="alert" className={caja}>Encargando… No cierres el tablero.</p>;
  if (encargo?.fase === 'sin-apuntar') {
    return <p role="alert" className={`${caja} text-aviso`}>{encargo.texto} <Fuera a={encargo.enlace!}>Abrir su conversación</Fuera></p>;
  }
  if (hasta !== null) {
    return (
      <p className={caja}>
        <span className="flex items-center gap-2 font-extrabold"><Bot className="size-5 shrink-0" /> Encargada a un agente</span>
        <span>{t.estado === 'hacer' ? 'Puede tardar unos minutos en ponerla en curso. ' : ''}Se podrá volver a encargar a las {hora(hasta)}.</span>
        {t.enlace.startsWith('https://') && <Fuera a={t.enlace}>Abrir su conversación</Fuera>}
      </p>
    );
  }
  if (!seEncarga(t.estado)) return null;
  const motivo =
    mcp === null ? 'Aquí no se puede encargar. Abre el tablero en claude.ai.'
    : mcp === undefined ? 'Comprobando si se puede encargar…'
    : aMedias ? 'Tienes una novedad sin apuntar. Apúntala o bórrala antes de encargar.'
    : '';
  return (
    <div className="grid gap-2">
      {encargo && (
        <p role="alert" className={`${caja} text-aviso`}>
          <b>{encargo.fase === 'duda' ? 'No está claro' : 'No se ha encargado'}</b>
          <span>{encargo.texto}</span>
          {encargo.fase === 'duda' && <Fuera a={ENLACE_TAREA}>Abrir la tarea</Fuera>}
        </p>
      )}
      {pregunta && !motivo ? (
        <div role="group" aria-label="Confirmar el encargo" className={caja}>
          <p className="font-extrabold">¿Encargar esta tarjeta a un agente?</p>
          <p>Abre una sesión nueva que trabaja sola y gasta uso de tu cuenta. Dejará su trabajo en una rama aparte, para que lo revises.</p>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11 font-extrabold" onClick={() => { setPregunta(false); void acciones.encargar(t); }}>Sí, encargar</Button>
            <Button variant="ghost" className="h-11" onClick={() => setPregunta(false)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <Button className="h-11 justify-self-start font-extrabold" disabled={Boolean(motivo)} onClick={() => setPregunta(true)}><Bot /> Encargar a un agente</Button>
      )}
      {motivo && <p className="text-sm text-muted-foreground">{motivo}</p>}
    </div>
  );
}
