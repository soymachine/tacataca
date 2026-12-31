import type { Tuning } from '../core/tuning';
import { defaultTuning, tuningKeys, tuningSpecs } from '../data/tuning';
import { el } from './dom';
import { t } from './i18n';

const STORAGE_KEY = 'tacataca.tuning';

/** Ajustes guardados. En un iframe sin almacenamiento se juega con los de fábrica. */
export function loadTuning(): Tuning {
  const tuning = defaultTuning();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    for (const key of tuningKeys) {
      const value = saved[key];
      if (typeof value === 'number' && Number.isFinite(value)) tuning[key] = value;
    }
  } catch {
    // Sin almacenamiento o con datos rotos: valores de fábrica.
  }
  return tuning;
}

function saveTuning(tuning: Tuning): void {
  const changed = Object.fromEntries(tuningKeys.filter((k) => tuning[k] !== tuningSpecs[k].value).map((k) => [k, tuning[k]]));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changed));
  } catch {
    // Los cambios siguen valiendo para esta sesión.
  }
}

export class TuningPanel {
  private readonly root = el('aside', 'panel');
  private readonly refreshers: (() => void)[] = [];

  constructor(parent: HTMLElement, private readonly tuning: Tuning) {
    const reset = el('button', '', t('panel.reset'));
    reset.addEventListener('click', () => {
      Object.assign(tuning, defaultTuning());
      this.changed();
      reset.blur();
    });
    const copy = el('button', '', t('panel.copy'));
    copy.addEventListener('click', () => {
      copy.blur();
      void navigator.clipboard.writeText(JSON.stringify(tuning, null, 2)).then(
        () => (copy.textContent = t('panel.copied')),
        () => (copy.textContent = t('panel.copyFailed')),
      );
      window.setTimeout(() => (copy.textContent = t('panel.copy')), 1500);
    });
    this.root.append(el('h2', '', t('panel.title')), el('p', '', t('panel.hint')), el('div', 'buttons', reset, copy));

    let group = '';
    for (const key of tuningKeys) {
      const spec = tuningSpecs[key];
      if (spec.group !== group) {
        group = spec.group;
        this.root.append(el('h3', '', t(`group.${group}` as Parameters<typeof t>[0])));
      }
      this.root.append(this.slider(key));
    }
    this.refresh();
    parent.append(this.root);
  }

  toggle(): void {
    this.root.classList.toggle('show');
  }

  private slider(key: keyof Tuning): HTMLElement {
    const spec = tuningSpecs[key];
    const range = el('input');
    range.type = 'range';
    range.id = `tune-${key}`;
    Object.assign(range, { min: String(spec.min), max: String(spec.max), step: String(spec.step) });
    // Sin foco de teclado: las flechas y el espacio son del juego.
    range.tabIndex = -1;
    range.addEventListener('pointerup', () => range.blur());
    range.addEventListener('input', () => {
      this.tuning[key] = Number(range.value);
      this.changed();
    });
    const output = el('output');
    const label = el('label', 'tune', el('span', '', t(`tune.${key}`)), output, range);
    this.refreshers.push(() => {
      const value = this.tuning[key];
      range.value = String(value);
      output.textContent = String(value);
      label.classList.toggle('changed', value !== spec.value);
    });
    return label;
  }

  private changed(): void {
    saveTuning(this.tuning);
    this.refresh();
  }

  private refresh(): void {
    for (const f of this.refreshers) f();
  }
}
