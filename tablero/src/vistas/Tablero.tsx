import { useMemo, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { AlarmClock, Bot, CornerDownRight, GitBranch, GitFork, GitMerge, Paperclip, Search, UserRound, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Almacen } from '@/lib/almacen';
import { ESTADOS, type Estado, TIPOS, type Tarjeta, avisoArrancando, coincide, encargadaHasta, fusionHasta, nombreEstado, parada, rutaAdjunto } from '@/lib/datos';
import { cn } from 'cn';
import { Elegir } from './Elegir';

export const SIN_FILTROS = { busca: '', area: '', tipo: '' };
type Filtros = typeof SIN_FILTROS;

const COLOR = { idea: 'bg-mostaza text-[#1d3b33]', mejora: 'bg-[#2f6b57] text-[#fbf3dc]', bug: 'bg-[#b93521] text-white' };
export const Tipo = ({ tipo }: { tipo: Tarjeta['tipo'] }) => (
  <Badge className={cn('font-extrabold', COLOR[tipo])}>{TIPOS.find((t) => t.id === tipo)!.nombre}</Badge>
);

/** Lo que oye quien usa un lector de pantalla. */
const ANUNCIOS = {
  onDragStart: () => 'Tarjeta cogida.',
  onDragOver: ({ over }: { over: { id: string | number } | null }) => (over ? `Sobre ${nombreEstado(String(over.id))}.` : undefined),
  onDragEnd: ({ over }: { over: { id: string | number } | null }) => (over ? `Soltada en ${nombreEstado(String(over.id))}.` : 'Soltada donde estaba.'),
  onDragCancel: () => 'Movimiento cancelado.',
};

type Datos = { tarjeta: Tarjeta; area: string; madre: string; hijas: number; dias: number | null; encargada: boolean; fusion: boolean; aviso: boolean };

function Cuerpo({ tarjeta: t, area, madre, hijas, dias, encargada, fusion, aviso }: Datos) {
  const imagen = t.adjuntos.find((a) => a.tipo === 'imagen');
  const linea = 'flex items-start gap-1.5 [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0';
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Tipo tipo={t.tipo} />
        <span className="text-xs font-bold text-muted-foreground">{area || 'Sin área'}</span>
      </div>
      <h3 className="mt-1.5 leading-snug font-extrabold text-pretty break-words">{t.titulo}</h3>
      {dias !== null && (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold text-aviso">
          <AlarmClock className="size-4 shrink-0" /> {dias} días sin novedades
        </p>
      )}
      {fusion && (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold">
          <GitMerge className="size-4 shrink-0" /> Fusión en marcha
        </p>
      )}
      {aviso && !fusion && (
        <p className="mt-1.5 flex items-start gap-1.5 text-sm font-extrabold">
          <Bot className="mt-0.5 size-4 shrink-0" /> Comentario enviado, el agente está arrancando
        </p>
      )}
      {encargada && !fusion && !aviso && (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold">
          <Bot className="size-4 shrink-0" /> Encargada a un agente
        </p>
      )}
      {imagen && (
        <img
          src={rutaAdjunto(imagen)} alt="" loading="lazy" draggable={false}
          className="pointer-events-none mt-2 h-28 w-full rounded-md border bg-muted object-cover"
          onError={(e) => { e.currentTarget.hidden = true; }}
        />
      )}
      <div className="mt-2 grid gap-1 text-xs text-muted-foreground empty:hidden">
        {t.adjuntos.length > 0 && <span className={linea}><Paperclip />{t.adjuntos.length === 1 ? '1 adjunto' : `${t.adjuntos.length} adjuntos`}</span>}
        {t.sesion && <span className={linea}><UserRound /><span className="break-words">{t.sesion}</span></span>}
        {t.rama && <span className={linea}><GitBranch /><span className="break-all">{t.rama}</span></span>}
        {madre && <span className={linea}><CornerDownRight /><span className="break-words">Sale de «{madre}»</span></span>}
        {hijas > 0 && <span className={linea}><GitFork />{hijas === 1 ? 'Ha salido 1 tarjeta' : `Han salido ${hijas} tarjetas`}</span>}
      </div>
    </>
  );
}

function Tarjetita({ datos, abrir }: { datos: Datos; abrir: () => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: datos.tarjeta.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      role="button"
      tabIndex={0}
      data-tarjeta={datos.tarjeta.id}
      onClick={abrir}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } }}
      className={cn(
        'touch-manipulation rounded-lg border bg-card p-3 shadow-xs outline-none select-none [-webkit-touch-callout:none] hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring',
        isDragging && 'opacity-35',
      )}
    >
      <Cuerpo {...datos} />
    </div>
  );
}

function Columna({ id, nombre, children, total }: { id: Estado; nombre: string; children: React.ReactNode; total: number }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      aria-label={nombre}
      data-columna={id}
      className={cn(
        'flex w-[82vw] max-w-80 shrink-0 snap-center flex-col rounded-xl bg-secondary/60 outline-2 -outline-offset-2 outline-transparent sm:w-64 lg:w-auto lg:max-w-none lg:flex-1',
        isOver && 'bg-accent outline-ring',
      )}
    >
      <h2 className="flex items-baseline justify-between px-3 pt-3 pb-2 text-lg font-extrabold">
        {nombre} <span className="text-base font-bold text-muted-foreground tabular-nums">{total}</span>
      </h2>
      <div className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-2 pt-0.5 pb-3">{children}</div>
    </section>
  );
}

export function Tablero({ almacen, filtros, setFiltros, abrir }: {
  almacen: Almacen; filtros: Filtros; setFiltros: (f: Filtros) => void; abrir: (id: string) => void;
}) {
  const { tarjetas, areas, acciones, conexion, ahora } = almacen;
  const [cogida, setCogida] = useState<string | null>(null);
  const carril = useRef<HTMLDivElement>(null);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Con el dedo hay que mantener pulsado; así se puede desplazar la columna sin coger tarjetas.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );
  const todas = useMemo(() => {
    const porId = new Map(tarjetas.map((t) => [t.id, t]));
    const hijas = new Map<string, number>();
    for (const t of tarjetas) if (t.madre) hijas.set(t.madre, (hijas.get(t.madre) ?? 0) + 1);
    return tarjetas.map((t): Datos => ({
      tarjeta: t,
      area: areas.find((a) => a.id === t.area)?.nombre ?? t.area,
      madre: t.madre && (porId.get(t.madre)?.titulo ?? `${t.madre} (borrada)`),
      hijas: hijas.get(t.id) ?? 0,
      dias: parada(t, ahora),
      // Cuando ya ha vuelto para revisar, el aviso sobra.
      encargada: t.estado !== 'revisar' && t.estado !== 'hecho' && encargadaHasta(t, ahora) !== null,
      fusion: fusionHasta(t, ahora) !== null,
      aviso: avisoArrancando(t, ahora),
    }));
  }, [tarjetas, areas, ahora]);
  const { busca, area, tipo } = filtros;
  const vistas = todas.filter(
    ({ tarjeta: t }) => (!area || t.area === area) && (!tipo || t.tipo === tipo) && (!busca.trim() || coincide(t, busca.trim())),
  );
  const filtrando = Boolean(area || tipo || busca.trim());
  const sueltas = [...new Set(tarjetas.map((t) => t.area))].filter((a) => a && !areas.some((x) => x.id === a));
  const enMano = todas.find((d) => d.tarjeta.id === cogida);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-6">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="buscar" type="search" aria-label="Buscar tarjetas" placeholder="Buscar tarjetas" value={busca}
            onChange={(e) => setFiltros({ ...filtros, busca: e.target.value })}
            className="h-11 bg-card pl-9 text-base md:text-base"
          />
        </div>
        <Elegir
          id="filtro-area" etiqueta="Filtrar por área" valor={area} vacio="Todas las áreas" className="max-sm:flex-1"
          opciones={[...areas.map((a) => ({ id: a.id, nombre: a.nombre })), ...sueltas.map((a) => ({ id: a, nombre: a }))]}
          cambiar={(v) => setFiltros({ ...filtros, area: v })}
        />
        <Elegir
          id="filtro-tipo" etiqueta="Filtrar por tipo" valor={tipo} vacio="Todos los tipos" className="max-sm:flex-1" opciones={TIPOS}
          cambiar={(v) => setFiltros({ ...filtros, tipo: v })}
        />
        {filtrando && (
          <Button variant="ghost" className="h-11" onClick={() => setFiltros(SIN_FILTROS)}>
            <X /> Quitar filtros ({vistas.length} de {tarjetas.length})
          </Button>
        )}
      </div>
      <nav aria-label="Columnas" className="flex gap-1.5 overflow-x-auto px-4 pt-3 sm:hidden">
        {ESTADOS.map((e) => (
          <Button
            key={e.id} variant="secondary" className="h-11 shrink-0 px-3 font-bold"
            onClick={() => carril.current?.querySelector(`[data-columna=${e.id}]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })}
          >
            {e.nombre} {vistas.filter((d) => d.tarjeta.estado === e.id).length}
          </Button>
        ))}
      </nav>
      <DndContext
        sensors={sensores}
        // Por defecto corre tanto que en el móvil se pasa de columna.
        autoScroll={{ acceleration: 3, threshold: { x: 0.15, y: 0.15 } }}
        accessibility={{ announcements: ANUNCIOS }}
        collisionDetection={(a) => { const p = pointerWithin(a); return p.length ? p : rectIntersection(a); }}
        onDragStart={(e) => setCogida(String(e.active.id))}
        onDragCancel={() => setCogida(null)}
        onDragEnd={(e) => {
          setCogida(null);
          const t = tarjetas.find((x) => x.id === e.active.id);
          if (t && e.over) void acciones.mover(t, e.over.id as Estado);
        }}
      >
        <div
          ref={carril}
          className={cn('flex min-h-0 flex-1 gap-3 overflow-x-auto px-4 py-3 sm:px-6', !cogida && 'max-sm:snap-x max-sm:snap-mandatory')}
        >
          {ESTADOS.map((e) => {
            const suyas = vistas.filter((d) => d.tarjeta.estado === e.id);
            return (
              <Columna key={e.id} id={e.id} nombre={e.nombre} total={suyas.length}>
                {suyas.map((d) => <Tarjetita key={d.tarjeta.id} datos={d} abrir={() => abrir(d.tarjeta.id)} />)}
                {!suyas.length && (
                  <p className="px-1 py-2 text-sm text-muted-foreground">
                    {conexion !== 'lista' ? (conexion === 'abriendo' ? 'Cargando…' : '') : filtrando ? 'Ninguna coincide con los filtros.' : e.vacio}
                  </p>
                )}
              </Columna>
            );
          })}
        </div>
        <DragOverlay>
          {enMano && <div className="rotate-2 rounded-lg border border-ring bg-card p-3 shadow-xl"><Cuerpo {...enMano} /></div>}
        </DragOverlay>
      </DndContext>
    </>
  );
}
