import { useState } from 'react';
import { FileText, ImageOff } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { type Adjunto, rutaAdjunto } from '@/lib/datos';

const NO_CARGA = 'No se ha podido cargar.';

function Pieza({ adjunto: a, ampliar }: { adjunto: Adjunto; ampliar: () => void }) {
  const [roto, setRoto] = useState(false);
  const nombre = a.nombre || (a.tipo === 'video' ? 'Vídeo' : 'Imagen');
  const marco = 'h-44 w-full rounded-lg border bg-muted';
  return (
    <figure className="grid content-start gap-1">
      {roto ? (
        <div className={`${marco} grid place-content-center justify-items-center gap-1 text-sm text-muted-foreground`}><ImageOff /> {NO_CARGA}</div>
      ) : a.tipo === 'video' ? (
        <video src={rutaAdjunto(a)} controls playsInline preload="metadata" aria-label={nombre} className={`${marco} object-contain`} onError={() => setRoto(true)} />
      ) : (
        <button type="button" aria-label={`Ampliar: ${nombre}`} onClick={ampliar} className="cursor-zoom-in rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
          <img src={rutaAdjunto(a)} alt={nombre} className={`${marco} object-cover`} onError={() => setRoto(true)} />
        </button>
      )}
      <figcaption className="text-sm break-words text-muted-foreground">{nombre}</figcaption>
    </figure>
  );
}

export function Adjuntos({ adjuntos }: { adjuntos: Adjunto[] }) {
  const [grande, setGrande] = useState<Adjunto | null>(null);
  const vistos = adjuntos.filter((a) => a.tipo !== 'archivo');
  const archivos = adjuntos.filter((a) => a.tipo === 'archivo');
  if (!adjuntos.length) return null;
  return (
    <section aria-label="Adjuntos" className="grid gap-3">
      {vistos.length > 0 && (
        <div className={vistos.length > 1 ? 'grid gap-3 sm:grid-cols-2' : 'grid'}>
          {vistos.map((a) => <Pieza key={a.id} adjunto={a} ampliar={() => setGrande(a)} />)}
        </div>
      )}
      {archivos.map((a) => (
        <a key={a.id} href={rutaAdjunto(a)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 font-bold break-words underline underline-offset-4">
          <FileText className="size-5 shrink-0" /> {a.nombre || 'Archivo'}
        </a>
      ))}
      <Dialog open={grande !== null} onOpenChange={(si) => !si && setGrande(null)}>
        <DialogContent className="max-h-[96dvh] max-w-[96vw] gap-2 bg-card p-3 pt-12 sm:max-w-[96vw] sm:w-fit">
          <DialogTitle className="sr-only">Imagen ampliada</DialogTitle>
          {grande && <img src={rutaAdjunto(grande)} alt={grande.nombre || 'Imagen'} className="mx-auto max-h-[78dvh] rounded-md object-contain" />}
          <DialogDescription className="text-center">{grande?.nombre}</DialogDescription>
        </DialogContent>
      </Dialog>
    </section>
  );
}
