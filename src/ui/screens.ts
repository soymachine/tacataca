import { TASKS, tasksDone } from '../core/day';
import type { GameState } from '../core/player';
import { el, keycap } from './dom';
import { euros, t } from './i18n';

export class Screens {
  private readonly title = el('div', 'screen title');
  private readonly result = el('div', 'screen result');

  constructor(parent: HTMLElement) {
    parent.append(this.title, this.result);
    this.title.append(el('h1', '', t('title')), el('p', 'tagline', t('tagline')), el('p', 'start', t('loading')));
    this.title.classList.add('show');
  }

  ready(): void {
    const row = (key: string, pad: string, text: string): HTMLElement => el('li', '', keycap(key, pad), el('span', '', text));
    this.title.replaceChildren(
      el('h1', '', t('title')),
      el('p', 'tagline', t('tagline')),
      el('ul', 'how', row(t('keyMove'), t('padMove'), t('howMove')), row(t('keyRush'), t('padRush'), t('howRush')), row(t('keyTap'), t('padTap'), t('howTap')), row(t('keyGrab'), t('padGrab'), t('howGrab')), row(t('keySave'), t('keySave'), t('howSave'))),
      el('p', 'start', t('start')),
      el('p', 'version', t('version', { n: __VERSION__ })),
    );
  }

  fail(): void {
    this.title.replaceChildren(el('h1', '', t('title')), el('p', 'start', t('loadError')));
  }

  hideTitle(): void {
    this.title.classList.remove('show');
  }

  showResult(s: GameState): void {
    if (s.phase === 'playing') return;
    const stat = (label: string, value: string): HTMLElement => el('li', '', el('span', '', label), el('strong', '', value));
    this.result.dataset.phase = s.phase;
    const d = s.day;
    const ending = d && s.phase === 'won' ? (tasksDone(d) === TASKS.length ? 'day.perfect' : 'day.won') : s.phase;
    this.result.replaceChildren(
      el('div', 'card',
        el('h2', '', t(`${ending}.title`)),
        el('p', '', t(`${ending}.text`)),
        el('ul', 'stats',
          ...(d ? [stat(t('result.tasks'), `${tasksDone(d)}/${TASKS.length}`), stat(t('result.dignity'), `${Math.round(d.dignity * 100)} %`)] : []),
          ...(d?.accidents ? [stat(t('result.accidents'), String(d.accidents))] : []),
          stat(t('result.time'), `${s.time.toFixed(1)} s`),
          stat(t('result.bones'), String(s.stats.falls)),
          ...(d ? [stat(t('result.inheritance'), euros(d.inheritance)), stat(t('result.duels'), `${s.stats.duelsWon}/${s.stats.duels}`), ...(s.stats.borjaCaught ? [stat(t('result.borja'), String(s.stats.borjaCaught))] : [])] : [stat(t('result.saves'), String(s.stats.saves))]),
          stat(t('result.denture'), t(`denture.${s.denture}`)),
          ...(s.stats.scoldings ? [stat(t('result.scoldings'), String(s.stats.scoldings))] : []),
          ...(d ? [] : [stat(t('result.streak'), String(s.stats.bestStreak))])),
        el('p', 'again', keycap(t('keyRestart'), t('padRestart')), t(d ? 'result.againDay' : 'result.again'))),
    );
    this.result.classList.add('show');
  }

  hideResult(): void {
    this.result.classList.remove('show');
  }
}
