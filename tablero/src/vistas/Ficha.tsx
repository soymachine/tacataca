import { useState } from 'react';
import { AlarmClock, GitFork, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Almacen } from '@/lib/almacen';
import { ESTADOS, type Estado, type Tarjeta, fecha, momento, parada } from '@/lib/datos';
import { Adjuntos } from './Adjuntos';
import { Elegir } from './Elegir';
import { Pedir } from './Pedir';
import { Tipo } from './Tablero';

export function Ficha({ tarjeta: t, almacen, cerrar, abrir, editar, derivar }: {
  tarjeta: Tarjeta; almacen: Almacen; cerrar: () => void; abrir: (id: string) => void; editar: () => void; derivar: () => void;
}) {
  const { tarjetas, areas, acciones } = almacen;
  const [nota, setNota] = useState('');
  const madre = tarjetas.find((x) => x.id === t.madre);
  const hijas = tarjetas.filter((x) => x.madre === t.id);
  const dias = parada(t, almacen.ahora);
  const novedades = [...t.novedades].sort((a, b) => (momento(b.f) || 0) - (momento(a.f) || 0));
  const enlace = (x: Tarjeta) => (
    <button key={x.id} type="button" className="block py-1 text-left font-bold underline underline-offset-4" onClick={() => abrir(x.id)}>{x.titulo}</button>
  );
  const datos: [string, React.ReactNode][] = [
    ['Área', areas.find((a) => a.id === t.area)?.nombre ?? t.area],
    ['Sesión', t.sesion],
    ['Rama', t.rama && <span className="break-all">{t.rama}</span>],
    ['Enlace', t.enlace.startsWith('https://')
      ? <a className="font-bold break-all underline underline-offset-4" href={t.enlace} target="_blank" rel="noreferrer">{t.enlace.replace('https://', '')}</a>
      : t.enlace],
    ['Sale de', madre ? enlace(madre) : t.madre && `${t.madre} (borrada)`],
    ['Han salido', hijas.length > 0 && <div>{hijas.map(enlace)}</div>],
    ['Creada', fecha(t.creado)],
  ];
  return (
    <Dialog open onOpenChange={(si) => !si && cerrar()}>
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto bg-card sm:max-w-2xl">
        <DialogHeader className="text-left">
          <div className="flex"><Tipo tipo={t.tipo} /></div>
          <DialogTitle className="pr-6 text-2xl leading-tight font-extrabold text-pretty break-words">{t.titulo}</DialogTitle>
          {t.resumen && (
            <section aria-label="Resumen" className="rounded-lg bg-secondary/60 px-4 py-3">
              <h3 className="font-extrabold">Resumen</h3>
              <p className="break-words whitespace-pre-line">{t.resumen}</p>
            </section>
          )}
          <Adjuntos adjuntos={t.adjuntos} />
          <DialogDescription className={t.texto ? 'text-base break-words whitespace-pre-line text-foreground' : 'text-base'}>{t.texto || 'Sin descripción.'}</DialogDescription>
        </DialogHeader>
        {dias !== null && (
          <p className="flex items-center gap-2 font-extrabold text-aviso"><AlarmClock className="size-5 shrink-0" /> Lleva {dias} días en curso sin novedades.</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Elegir id="estado" etiqueta="Columna" valor={t.estado} opciones={ESTADOS} cambiar={(v) => void acciones.mover(t, v as Estado)} />
          <Button variant="outline" className="h-11" onClick={editar}><Pencil /> Editar</Button>
          <Button variant="outline" className="h-11" onClick={derivar}><GitFork /> Sacar otra de aquí</Button>
          <Button variant="ghost" className="h-11 text-aviso hover:text-aviso" onClick={() => { cerrar(); void acciones.borrar(t); }}><Trash2 /> Borrar</Button>
        </div>
        {(['fusionar', 'encargar'] as const).map((o) => (
          <Pedir key={`${o}:${t.id}`} orden={o} tarjeta={t} almacen={almacen} aMedias={Boolean(nota.trim())} />
        ))}
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5">
          {datos.filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="break-words">{v}</dd></div>
          ))}
        </dl>
        <section className="grid gap-3">
          <h3 className="text-lg font-extrabold">Novedades</h3>
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const texto = nota.trim();
              if (texto) void acciones.anotar(t, texto).then((ok) => ok && setNota(''));
            }}
          >
            <Label htmlFor="nota" className="sr-only">Apuntar una novedad</Label>
            <Textarea id="nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Apuntar una novedad" className="min-h-12 text-base md:text-base" />
            {nota.trim() && <Button type="submit" className="h-11 justify-self-start">Apuntar</Button>}
          </form>
          <ol className="grid gap-3">
            {novedades.map((n, i) => (
              <li key={`${n.f}-${i}`} className="border-t pt-2.5">
                <p className="text-sm text-muted-foreground"><b className="text-foreground">{n.q || 'Sin firma'}</b> · {fecha(n.f)}</p>
                <p className="break-words whitespace-pre-line">{n.t}</p>
              </li>
            ))}
          </ol>
        </section>
      </DialogContent>
    </Dialog>
  );
}
