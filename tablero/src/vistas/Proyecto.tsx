import { Button } from '@/components/ui/button';
import { type Area, type Principal, type Tarjeta, fecha } from '@/lib/datos';

const Frases = ({ titulo, frases, vacio }: { titulo: string; frases: string[]; vacio: string }) => (
  <div>
    <h3 className="font-extrabold">{titulo}</h3>
    {frases.length ? (
      <ul className="mt-1 grid list-disc gap-1 pl-5 marker:text-muted-foreground">{frases.map((f, i) => <li key={i}>{f}</li>)}</ul>
    ) : <p className="mt-1 text-muted-foreground">{vacio}</p>}
  </div>
);

export function Proyecto({ areas, tarjetas, principal, cargando, verArea }: {
  areas: Area[]; tarjetas: Tarjeta[]; principal: Principal | null; cargando: boolean; verArea: (id: string) => void;
}) {
  if (cargando) return <p className="p-6">Cargando…</p>;
  return (
    <div className="mx-auto grid max-w-[1320px] gap-x-10 gap-y-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="order-last lg:order-none">
        <h2 className="font-display text-2xl">Por áreas</h2>
        {!areas.length && <p className="mt-3 text-muted-foreground">Todavía no hay áreas apuntadas.</p>}
        {areas.map((a) => {
          const vivas = tarjetas.filter((t) => t.area === a.id && t.estado !== 'hecho').length;
          return (
            <article key={a.id} data-area={a.id} className="mt-4 rounded-xl border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-extrabold">{a.nombre}</h3>
                <Button variant="outline" className="h-11" onClick={() => verArea(a.id)}>
                  {vivas === 0 ? 'Ver sus tarjetas' : vivas === 1 ? '1 tarjeta abierta' : `${vivas} tarjetas abiertas`}
                </Button>
              </div>
              <div className="mt-3 grid gap-4 md:grid-cols-2 md:gap-8">
                <Frases titulo="Lo que hay" frases={a.hay} vacio="Nada todavía." />
                <Frases titulo="Lo que falta" frases={a.falta} vacio="Nada apuntado." />
              </div>
            </article>
          );
        })}
      </section>
      <section>
        <h2 className="font-display text-2xl">Lo último que entró</h2>
        {principal ? (
          <>
            <p className="mt-1 text-sm break-all text-muted-foreground">Rama principal: {principal.rama}</p>
            <ol className="mt-3">
              {principal.entradas.map((e, i) => (
                <li key={i} className="border-t py-2.5"><p className="text-sm text-muted-foreground">{fecha(e.f)}</p><p>{e.t}</p></li>
              ))}
            </ol>
          </>
        ) : <p className="mt-3 text-muted-foreground">Todavía no hay entradas apuntadas.</p>}
      </section>
    </div>
  );
}
