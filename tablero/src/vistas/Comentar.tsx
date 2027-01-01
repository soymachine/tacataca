import { useEffect, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Almacen } from '@/lib/almacen';
import { type Tarjeta, avisaDeSerie, avisoArrancando, fusionHasta } from '@/lib/datos';
import { enlaceTarea } from '@/lib/encargo';
import { Fuera } from './Pedir';

/** Apuntar un comentario y, si se quiere, abrir una sesión que lo lea y siga con la tarjeta. */
export function Comentar({ tarjeta: t, almacen, nota, setNota, cerrar }: {
  tarjeta: Tarjeta; almacen: Almacen; nota: string; setNota: (s: string) => void; cerrar: () => void;
}) {
  const { acciones, pedidos, puedeAvisar } = almacen;
  // null: no se ha tocado, así que manda la columna en la que está.
  const [marca, setMarca] = useState<boolean | null>(null);
  const [guardando, setGuardando] = useState(false);
  const abierta = useRef(true);
  useEffect(() => {
    abierta.current = true;
    return () => { abierta.current = false; };
  }, []);
  const ahora = Math.max(almacen.ahora, Date.now());
  const pedido = pedidos[`avisar:${t.id}`];
  const llamando = pedido?.fase === 'llamando';
  const fusion = fusionHasta(t, ahora) !== null || pedidos[`fusionar:${t.id}`]?.fase === 'llamando';
  const encargando = pedidos[`encargar:${t.id}`]?.fase === 'llamando';
  const libre = puedeAvisar && !fusion && !encargando;
  const avisa = libre && (marca ?? avisaDeSerie(t.estado));
  const caja = 'grid gap-2 rounded-lg border border-ring p-4';

  const avisar = async (): Promise<void> => {
    const sesion = await acciones.avisar(t);
    if (sesion) {
      toast(<span>Agente avisado: «{t.titulo}». <Fuera a={sesion}>Abrir su conversación</Fuera></span>, { duration: 10_000 });
      if (abierta.current) cerrar();
    } else if (!abierta.current) {
      toast.error(`El comentario de «${t.titulo}» está guardado, pero el aviso no ha ido bien. Abre la tarjeta para verlo.`);
    }
  };
  const guardar = async (): Promise<void> => {
    const texto = nota.trim();
    if (!texto || guardando || llamando) return;
    setGuardando(true);
    const ok = await acciones.anotar(t, texto);
    setGuardando(false);
    if (!ok) return;
    setNota('');
    if (avisa) await avisar();
  };

  return (
    <>
      <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <Label htmlFor="nota" className="sr-only">Apuntar una novedad</Label>
        <Textarea
          id="nota" value={nota} readOnly={guardando || llamando} onChange={(e) => setNota(e.target.value)}
          placeholder="Apuntar una novedad" className="min-h-12 text-base md:text-base"
        />
        {puedeAvisar && (
          <div>
            <Label htmlFor="avisar" className="min-h-11 cursor-pointer gap-3 text-base font-bold has-disabled:cursor-default has-disabled:opacity-60">
              <input
                id="avisar" type="checkbox" checked={avisa} disabled={!libre || guardando || llamando} aria-describedby="avisar-nota"
                onChange={(e) => setMarca(e.target.checked)} className="size-5 shrink-0 accent-primary"
              />
              Avisar a un agente al guardar
            </Label>
            <p id="avisar-nota" className="text-sm text-muted-foreground">
              {fusion ? 'Ahora no: su fusión está en marcha.'
                : encargando ? 'Ahora no: se está encargando.'
                : 'Abre una sesión nueva que lee el comentario y sigue con la tarjeta. Gasta uso.'}
            </p>
          </div>
        )}
        {nota.trim() && (
          <Button type="submit" className="h-11 justify-self-start" disabled={guardando || llamando}>{avisa ? 'Apuntar y avisar' : 'Apuntar'}</Button>
        )}
      </form>
      {llamando && <p role="alert" className={caja}>Comentario guardado. Avisando a un agente… No cierres el tablero.</p>}
      {pedido && !llamando && (
        <div role="alert" className={`${caja} text-aviso`}>
          <b>{pedido.fase === 'fallo' ? 'El comentario está guardado, pero el agente no ha arrancado' : 'El comentario está guardado'}</b>
          <span>{pedido.texto}</span>
          {pedido.fase === 'duda' && <Fuera a={enlaceTarea('avisar')}>Abrir la lista de encargos</Fuera>}
          {pedido.fase === 'sin-apuntar' && <Fuera a={pedido.enlace!}>Abrir su conversación</Fuera>}
          {pedido.fase === 'fallo' && libre && (
            <Button variant="outline" className="h-11 justify-self-start text-foreground" onClick={() => void avisar()}>Avisar otra vez</Button>
          )}
        </div>
      )}
      {!pedido && avisoArrancando(t, ahora) && (
        <p className={caja}>
          <span className="flex items-start gap-2 font-extrabold"><Bot className="mt-0.5 size-5 shrink-0" /> Comentario enviado, el agente está arrancando</span>
          {t.enlaceAviso.startsWith('https://') && <Fuera a={t.enlaceAviso}>Abrir su conversación</Fuera>}
        </p>
      )}
    </>
  );
}
