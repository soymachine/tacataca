import { useState } from 'react';
import { Bot, GitMerge } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Almacen } from '@/lib/almacen';
import { type Tarjeta, avisoArrancando, encargadaHasta, fusionHasta, hora, seEncarga, seFusiona } from '@/lib/datos';
import { type Orden, enlaceTarea } from '@/lib/encargo';

export const Fuera = ({ a, children }: { a: string; children: string }) => (
  <a className="font-bold underline underline-offset-4" href={a} target="_blank" rel="noreferrer">{children}</a>
);

const TEXTOS = {
  encargar: {
    icono: Bot, boton: 'Encargar a un agente', pregunta: '¿Encargar esta tarjeta a un agente?', si: 'Sí, encargar', confirmar: 'Confirmar el encargo',
    detalle: 'Abre una sesión nueva que trabaja sola y gasta uso de tu cuenta. Dejará su trabajo en una rama aparte, para que lo revises.',
    llamando: 'Encargando… No cierres el tablero.', hecho: 'Encargada a un agente', fallo: 'No se ha encargado',
  },
  fusionar: {
    icono: GitMerge, boton: 'Dar por buena y fusionar', pregunta: '¿Dar por buena esta tarjeta y fusionarla?', si: 'Sí, fusionar', confirmar: 'Confirmar la fusión',
    detalle: 'Un agente pasa las pruebas y la lleva a la rama principal, y el juego se publica con el cambio. Gasta uso de tu cuenta. Si algo falla, no fusiona y te lo cuenta aquí.',
    llamando: 'Pidiendo la fusión… No cierres el tablero.', hecho: 'Fusión en marcha', fallo: 'No se ha pedido la fusión',
  },
} as const;

/** Encargar una tarjeta o fusionarla: pide confirmación y cuenta cómo ha ido. */
export function Pedir({ orden, tarjeta: t, almacen, aMedias }: { orden: Exclude<Orden, 'avisar'>; tarjeta: Tarjeta; almacen: Almacen; aMedias: boolean }) {
  const { mcp, pedidos, acciones, principal, fusionando } = almacen;
  const [pregunta, setPregunta] = useState(false);
  const x = TEXTOS[orden];
  const pedido = pedidos[`${orden}:${t.id}`];
  const ahora = Math.max(almacen.ahora, Date.now());
  const fusion = fusionHasta(t, ahora);
  const hasta = orden === 'fusionar' ? fusion : encargadaHasta(t, ahora);
  const enlace = orden === 'fusionar' ? t.enlaceFusion : t.enlace;
  const caja = 'grid gap-2 rounded-lg border border-ring p-4';

  if (orden === 'encargar' && (fusion !== null || pedidos[`fusionar:${t.id}`]?.fase === 'llamando')) return null;
  if (pedido?.fase === 'llamando') return <p role="alert" className={caja}>{x.llamando}</p>;
  if (pedido?.fase === 'sin-apuntar') {
    return <p role="alert" className={`${caja} text-aviso`}>{pedido.texto} <Fuera a={pedido.enlace!}>Abrir su conversación</Fuera></p>;
  }
  // Lo encargado que ya ha vuelto para revisar se puede fusionar, pero no encargar otra vez hasta que pase el margen.
  if (hasta !== null) {
    return (
      <p className={caja}>
        <span className="flex items-center gap-2 font-extrabold"><x.icono className="size-5 shrink-0" /> {x.hecho}</span>
        <span>
          {orden === 'fusionar' ? 'Tarda unos minutos. Si todo va bien, la tarjeta pasará sola a «Hecho». ' : t.estado === 'hacer' ? 'Puede tardar unos minutos en ponerla en curso. ' : ''}
          {orden === 'fusionar' ? `Si no, podrás repetirlo a las ${hora(hasta)}.` : `Se podrá volver a encargar a las ${hora(hasta)}.`}
        </span>
        {enlace.startsWith('https://') && <Fuera a={enlace}>Abrir su conversación</Fuera>}
      </p>
    );
  }
  if (orden === 'fusionar' ? !seFusiona(t, principal) : !seEncarga(t.estado)) return null;
  const motivo =
    mcp === null ? 'Aquí no se puede. Abre el tablero en claude.ai.'
    : mcp === undefined ? 'Comprobando si se puede…'
    : avisoArrancando(t, ahora) || pedidos[`avisar:${t.id}`]?.fase === 'llamando' ? 'Hay un agente arrancando con tu comentario. Espera a que conteste.'
    : aMedias ? 'Tienes una novedad sin apuntar. Apúntala o bórrala antes.'
    : orden === 'fusionar' && fusionando && fusionando.id !== t.id ? `Espera: se está fusionando «${fusionando.titulo}».`
    : '';
  return (
    <div className="grid gap-2">
      {pedido && (
        <p role="alert" className={`${caja} text-aviso`}>
          <b>{pedido.fase === 'duda' ? 'No está claro' : x.fallo}</b>
          <span>{pedido.texto}</span>
          {pedido.fase === 'duda' && <Fuera a={enlaceTarea(orden)}>Abrir la tarea</Fuera>}
        </p>
      )}
      {pregunta && !motivo ? (
        <div role="group" aria-label={x.confirmar} className={caja}>
          <p className="font-extrabold">{x.pregunta}</p>
          <p>{x.detalle}</p>
          {orden === 'fusionar' && <p>Rama: <b className="break-all">{t.rama}</b></p>}
          <div className="flex flex-wrap gap-2">
            <Button className="h-11 font-extrabold" onClick={() => { setPregunta(false); void acciones.pedir(t, orden); }}>{x.si}</Button>
            <Button variant="ghost" className="h-11" onClick={() => setPregunta(false)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <Button
          variant={orden === 'encargar' && seFusiona(t, principal) ? 'outline' : 'default'}
          className="h-11 justify-self-start font-extrabold" disabled={Boolean(motivo)} onClick={() => setPregunta(true)}
        >
          <x.icono /> {x.boton}
        </Button>
      )}
      {motivo && <p className="text-sm text-muted-foreground">{motivo}</p>}
    </div>
  );
}
