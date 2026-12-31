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
