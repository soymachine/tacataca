import type { Denture } from '../core/types';
import es from '../locales/es.json';

type Dictionary = typeof es;
type TextKey = { [K in keyof Dictionary]: Dictionary[K] extends string ? K : never }[keyof Dictionary];
type ListKey = Exclude<keyof Dictionary, TextKey>;

const dictionary: Dictionary = es;

export function t(key: TextKey, params: Record<string, string | number> = {}): string {
  return dictionary[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}

export function lines(key: ListKey): readonly string[] {
  return dictionary[key];
}

/** Cómo suena una frase con esa dentadura. Los cambios están en el archivo de idioma. */
export function pronounce(text: string, denture: Denture): string {
  if (denture === 'own' || denture === 'horse' || denture === 'gold') return text;
  const swaps = lines(`speech.${denture}`).map((rule) => rule.split('>') as [string, string]);
  const pattern = new RegExp(swaps.map(([from]) => from).join('|'), 'g');
  return text.replace(pattern, (found) => swaps.find(([from]) => from === found)?.[1] ?? found);
}

/** 10000 → «10.000 €». El formato de `es-ES` no pone punto por debajo de 10.000. */
export const euros = (n: number): string => t('euros', { n: String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.') });
