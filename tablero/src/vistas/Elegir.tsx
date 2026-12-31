import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from 'cn';

const NADA = '__nada__'; // Radix no admite una opción con valor vacío.

export function Elegir({ id, etiqueta, valor, vacio, opciones, cambiar, className }: {
  id: string; etiqueta?: string; valor: string; vacio?: string; className?: string;
  opciones: readonly { id: string; nombre: string }[]; cambiar: (v: string) => void;
}) {
  return (
    <Select value={valor || NADA} onValueChange={(v) => cambiar(v === NADA ? '' : v)}>
      <SelectTrigger id={id} aria-label={etiqueta} className={cn('bg-card text-base data-[size=default]:h-11', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-w-[92vw]">
        {vacio && <SelectItem value={NADA} className="min-h-11 text-base">{vacio}</SelectItem>}
        {opciones.map((o) => <SelectItem key={o.id} value={o.id} className="min-h-11 text-base">{o.nombre}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
