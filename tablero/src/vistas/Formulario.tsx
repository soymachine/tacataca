import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Borrador } from '@/App';
import { type Almacen, Choque } from '@/lib/almacen';
import { type Campos, ESTADOS, type Tarjeta, TIPOS } from '@/lib/datos';
import { Elegir } from './Elegir';

export function Formulario({ borrador, setBorrador, almacen, abrir }: {
  borrador: Borrador; setBorrador: (b: Borrador | null) => void; almacen: Almacen; abrir: (id: string) => void;
}) {
  const { tarjetas, areas, acciones } = almacen;
  const { id, campos } = borrador;
  // Lo que había al abrir: solo se guarda lo que de verdad ha cambiado.
  const base = useRef<Tarjeta | undefined>(tarjetas.find((t) => t.id === id));
  const [ocupado, setOcupado] = useState(false);
  const pon = (c: Partial<Campos>): void => setBorrador({ id, campos: { ...campos, ...c } });

  const guardar = async (): Promise<void> => {
    const limpios = Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v.trim()])) as Campos;
    if (!limpios.titulo || ocupado) return;
    setOcupado(true);
    try {
      if (id === null) {
        const nueva = await acciones.crear(limpios);
        if (nueva) setBorrador(null);
      } else {
        const claves = (Object.keys(limpios) as (keyof Campos)[]).filter((k) => limpios[k] !== base.current?.[k]);
        const cambios = Object.fromEntries(claves.map((k) => [k, limpios[k]])) as Partial<Campos>;
        if (!claves.length || (await acciones.cambiar(id, cambios, `Guardada «${limpios.titulo}»`, undefined, base.current))) {
          setBorrador(null);
          abrir(id);
        }
      }
    } catch (e) {
      if (e instanceof Choque) base.current = e.ahora;
      else throw e;
    } finally {
      setOcupado(false);
    }
  };
  const linea = (k: 'rama' | 'sesion' | 'enlace', nombre: string, pista: string) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`f-${k}`}>{nombre}</Label>
      <Input id={`f-${k}`} value={campos[k]} placeholder={pista} onChange={(e) => pon({ [k]: e.target.value })} className="h-11 text-base md:text-base" />
    </div>
  );
  return (
    <Dialog open onOpenChange={(si) => !si && setBorrador(null)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto bg-card sm:max-w-2xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl font-extrabold">{id === null ? 'Nueva tarjeta' : 'Editar tarjeta'}</DialogTitle>
          <DialogDescription className="sr-only">Datos de la tarjeta</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
          <div className="grid gap-1.5">
            <Label htmlFor="f-titulo">Título</Label>
            <Input id="f-titulo" required value={campos.titulo} onChange={(e) => pon({ titulo: e.target.value })} className="h-11 text-base md:text-base" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="f-texto">Descripción</Label>
            <Textarea id="f-texto" value={campos.texto} onChange={(e) => pon({ texto: e.target.value })} className="min-h-28 text-base md:text-base" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5"><Label htmlFor="f-tipo">Tipo</Label>
              <Elegir id="f-tipo" className="w-full" valor={campos.tipo} opciones={TIPOS} cambiar={(v) => pon({ tipo: v as Campos['tipo'] })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="f-estado">Columna</Label>
              <Elegir id="f-estado" className="w-full" valor={campos.estado} opciones={ESTADOS} cambiar={(v) => pon({ estado: v as Campos['estado'] })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="f-area">Área</Label>
              <Elegir id="f-area" className="w-full" valor={campos.area} vacio="Sin área" opciones={areas} cambiar={(v) => pon({ area: v })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="f-madre">Sale de</Label>
              <Elegir id="f-madre" className="w-full" valor={campos.madre} vacio="De ninguna" cambiar={(v) => pon({ madre: v })}
                opciones={tarjetas.filter((t) => t.id !== id).map((t) => ({ id: t.id, nombre: t.titulo }))} /></div>
            {linea('sesion', 'Sesión', 'Quién la lleva')}
            {linea('rama', 'Rama', 'Sin rama')}
          </div>
          {linea('enlace', 'Enlace', 'https://')}
          <div className="flex gap-2">
            <Button type="submit" className="h-11 text-base font-extrabold" disabled={ocupado || !campos.titulo.trim()}>{id === null ? 'Crear tarjeta' : 'Guardar cambios'}</Button>
            <Button type="button" variant="ghost" className="h-11 text-base" onClick={() => setBorrador(null)}>Cancelar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
