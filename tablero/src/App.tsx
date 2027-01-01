import { useEffect, useRef, useState } from 'react';
import { Gamepad2, Plus, Undo2 } from 'lucide-react';
import { Toaster } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { type Conexion, useAlmacen } from '@/lib/almacen';
import type { Campos } from '@/lib/datos';
import { Ficha } from '@/vistas/Ficha';
import { Formulario } from '@/vistas/Formulario';
import { Proyecto } from '@/vistas/Proyecto';
import { SIN_FILTROS, Tablero } from '@/vistas/Tablero';

/** Lo que hay a medio escribir: tarjeta nueva o edición de una que existe. */
export type Borrador = { id: string | null; campos: Campos };
export type Recuerdo = { borrador: Borrador | null };

const AVISOS: Partial<Record<Conexion, string>> = {
  tarda: 'Los datos tardan en llegar. Lo que veas puede no estar al día.',
  'sin-base': 'Aquí no se puede llegar a los datos del tablero. Ábrelo en claude.ai con tu sesión iniciada.',
  cortada: 'Se ha cortado la conexión con los datos. Vuelve a abrir el tablero para seguir.',
};
const JUEGO = 'https://soymachine.github.io/tacataca/';
const enHash = (): string => decodeURIComponent(location.hash.slice(1));

export function App({ recuerdo }: { recuerdo: Recuerdo | null }) {
  const almacen = useAlmacen();
  const { conexion, tarjetas, areas, principal, deshacer, ultimo } = almacen;
  const [hash, setHash] = useState(enHash);
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [borrador, setBorrador] = useState<Borrador | null>(recuerdo?.borrador ?? null);
  const guarda = useRef(borrador);
  guarda.current = borrador;

  useEffect(() => {
    const cambia = (): void => setHash(enHash());
    addEventListener('hashchange', cambia);
    window.claude?.hot?.snapshot?.(() => ({ borrador: guarda.current }));
    return () => removeEventListener('hashchange', cambia);
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      e.preventDefault();
      void deshacer();
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [deshacer]);

  const ir = (a: string): void => { location.hash = a; };
  const vista = hash === 'proyecto' ? 'proyecto' : 'tablero';
  const abierta = hash.startsWith('t-') ? tarjetas.find((t) => t.id === hash.slice(2)) : undefined;
  const nueva = (campos: Partial<Campos> = {}): void =>
    setBorrador({
      id: null,
      campos: { titulo: '', texto: '', tipo: 'idea', estado: 'ideas', area: '', madre: '', rama: '', sesion: '', enlace: '', ...campos },
    });

  return (
    <Tabs value={vista} onValueChange={ir} className="flex h-full flex-col gap-0">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 bg-banda px-4 py-3 text-[#fbf3dc] sm:px-6">
        <h1 className="font-display text-2xl leading-none sm:text-3xl">Tacataca</h1>
        <TabsList className="order-last h-11 w-full bg-black/20 sm:order-none sm:w-auto">
          {[['tablero', 'Tablero'], ['proyecto', 'El proyecto']].map(([id, nombre]) => (
            <TabsTrigger
              key={id}
              value={id!}
              className="px-4 text-base font-bold text-[#fbf3dc] data-[state=active]:bg-[#fbf3dc] data-[state=active]:text-[#1d3b33] dark:text-[#fbf3dc] dark:data-[state=active]:bg-[#fbf3dc] dark:data-[state=active]:text-[#1d3b33]"
            >
              {nombre}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="ml-auto flex gap-2">
          <Button
            variant="ghost"
            className="h-11 text-base font-bold hover:bg-white/15 hover:text-[#fbf3dc] dark:hover:bg-white/15"
            disabled={!ultimo}
            title={ultimo ? `Deshacer: ${ultimo}` : 'No hay nada que deshacer'}
            onClick={() => void deshacer()}
          >
            <Undo2 /> <span className="max-sm:sr-only">Deshacer</span>
          </Button>
          <Button className="h-11 bg-mostaza text-base font-extrabold text-[#1d3b33] hover:bg-[#ffc94f]" disabled={conexion !== 'lista'} onClick={() => nueva()}>
            <Plus /> <span>Nueva<span className="max-sm:sr-only"> tarjeta</span></span>
          </Button>
          <Button asChild variant="outline" className="size-11 border-[#fbf3dc]/60 bg-transparent p-0 hover:bg-white/15 hover:text-[#fbf3dc] dark:border-[#fbf3dc]/60 dark:bg-transparent dark:hover:bg-white/15">
            <a href={JUEGO} target="_blank" rel="noreferrer" aria-label="Probar el juego" title="Probar el juego"><Gamepad2 className="size-5" /></a>
          </Button>
        </div>
      </header>
      {AVISOS[conexion] && (
        <p role="status" className="bg-mostaza px-4 py-2 font-bold text-[#1d3b33] sm:px-6">{AVISOS[conexion]}</p>
      )}
      <TabsContent value="tablero" className="flex min-h-0 flex-col">
        <Tablero almacen={almacen} filtros={filtros} setFiltros={setFiltros} abrir={(id) => ir(`t-${id}`)} />
      </TabsContent>
      <TabsContent value="proyecto" className="min-h-0 overflow-y-auto">
        <Proyecto
          areas={areas}
          tarjetas={tarjetas}
          principal={principal}
          cargando={conexion === 'abriendo'}
          verArea={(area) => { setFiltros({ ...SIN_FILTROS, area }); ir('tablero'); }}
        />
      </TabsContent>
      {abierta && !borrador && (
        <Ficha
          key={abierta.id}
          tarjeta={abierta}
          almacen={almacen}
          cerrar={() => ir('tablero')}
          abrir={(id) => ir(`t-${id}`)}
          editar={() => {
            const { id, titulo, texto, tipo, estado, area, madre, rama, sesion, enlace } = abierta;
            setBorrador({ id, campos: { titulo, texto, tipo, estado, area, madre, rama, sesion, enlace } });
          }}
          derivar={() => nueva({ madre: abierta.id, area: abierta.area })}
        />
      )}
      {borrador && conexion === 'lista' && <Formulario borrador={borrador} setBorrador={setBorrador} almacen={almacen} abrir={(id) => ir(`t-${id}`)} />}
      <Toaster
        position="bottom-center"
        toastOptions={{ classNames: { toast: '!bg-[#1d3b33] !text-[#fbf3dc] !border-[#fbf3dc]/30 !font-sans !text-[15px]', actionButton: '!bg-mostaza !text-[#1d3b33] !font-extrabold !h-9 !px-3 !text-sm' } }}
      />
    </Tabs>
  );
}
