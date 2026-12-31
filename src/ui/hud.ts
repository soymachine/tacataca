import { hasWalker, isTurbo, type GameState } from '../core/player';
import { TASKS, TASKS_NEEDED, tasksDone, type TaskId } from '../core/day';
import type { BoneId, Denture } from '../core/types';
import type { Tuning } from '../core/tuning';
import { el, keycap } from './dom';
import type { Minimap } from './minimap';
import { euros, lines, t } from './i18n';

export interface ScreenPoint {
  x: number;
  y: number;
}

export type Speaker = 'nurse' | 'virtudes' | 'borja';

function voice(name: string): { node: HTMLElement; until: number } {
  return { node: el('div', `speech ${name}`), until: 0 };
}

/** Dónde está cada recado, ya escrito («→ 12 m»), y en qué zona se está. */
export interface Goals {
  zone: 'bedroom' | 'tv' | 'dining' | 'hallway' | 'bathroom';
  where: Partial<Record<TaskId | 'bed', string>>;
}

export class Hud {
  private readonly bladderFill = el('i');
  private readonly diaper = el('div', 'diaper');
  private readonly teeth = el('div', 'teeth');
  private readonly teethAway = el('div', 'teeth-away');
  private readonly dignityFill = el('i');
  private readonly dignity = el('div', 'dignity', el('span', 'label', t('dignity')), el('div', 'tube', this.dignityFill));
  private readonly tasks = el('ul', 'tasks');
  private readonly inheritance = el('div', 'inheritance');
  private readonly bladder = el('div', 'bladder', el('span', 'label', t('bladder')), el('div', 'tube', this.bladderFill), this.dignity, this.inheritance, this.tasks, this.diaper, this.teeth, this.teethAway);
  private readonly distance = el('div', 'distance');
  private readonly bones = el('ul', 'bones');
  private readonly bubble = el('i', 'bubble');
  private readonly level = el('div', 'level', el('div', 'vial', this.bubble, el('b'), el('b')), el('span', 'label', t('balance')));
  private readonly pips = el('div', 'pips');
  private readonly rhythm = el('div', 'rhythm', this.pips, el('span', 'label', t('streak')));
  private readonly arrow = el('div', 'arrow');
  private readonly rescueKeys = keycap('', t('padStick'));
  private readonly rescueKey = this.rescueKeys.firstElementChild as HTMLElement;
  private readonly muted = el('div', 'muted', t('soundBlocked'));
  private readonly rescue = el('div', 'rescue', this.arrow, el('div', 'rescue-label', this.rescueKeys, el('span', '', t('push'))));
  private readonly speech = el('div', 'speech mine');
  /** Bocadillos de los demás, cada uno de su color. */
  private readonly voices = { nurse: voice('nurse'), virtudes: voice('virtudes'), borja: voice('borja') };
  private readonly duelTime = el('i');
  private readonly duelOptions = el('ol');
  private readonly duel = el('div', 'duel', el('span', 'label', t('duel.time')), this.duelOptions, el('div', 'duel-time', this.duelTime));
  private readonly alert = el('div', 'alert', t('borja.alert'));
  private readonly offerText = el('span');
  private readonly offer = el('div', 'offer', keycap(t('keyGrab'), t('padGrab')), this.offerText);
  private readonly closeName = el('strong');
  private readonly closeText = el('span');
  private readonly closeTop = el('em', '', t('denture.wake'));
  private readonly closeTasks = el('div', 'close-tasks', el('strong', '', t('day.monday')), el('ol', '', ...TASKS.map((id) => el('li', '', t(`task.${id}`)))));
  private readonly closeup = el('div', 'closeup', this.closeTop, this.closeName, this.closeText, this.closeTasks, el('small', '', t('denture.skip')));
  private readonly turboBanner = el('div', 'turbo-banner', t('turbo'));
  private readonly root = el(
    'div', 'hud', this.bladder, this.distance,
    el('div', 'dash', this.level, this.rhythm), this.rescue, this.speech, ...Object.values(this.voices).map((v) => v.node), this.duel, this.alert, this.offer, this.closeup, this.turboBanner, this.muted,
    el('div', 'keys', el('span', 'for-keyboard', t('hintKeys')), el('span', 'for-gamepad', t('hintPad')), el('span', 'version', t('version', { n: __VERSION__.split(' ')[0] ?? '' }))),
  );
  private speechUntil = 0;
  private shownBones = '';
  private shownTasks = '';

  constructor(parent: HTMLElement, map: Minimap) {
    // El plano grande, por encima de todo; el pequeño, bajo los bocadillos.
    this.root.prepend(el('div', 'corner', map.small, this.bones));
    this.root.append(map.big);
    parent.append(this.root);
  }

  update(s: GameState, tuning: Tuning, metresLeft: number, time: number, metresToTeeth: number | null, goals: Goals): void {
    this.bladderFill.style.width = `${s.bladder * 100}%`;
    this.bladder.classList.toggle('urgent', s.bladder > 0.8);
    this.root.classList.toggle('day', s.day !== null);
    if (s.day) this.updateDay(s, tuning, goals);
    else this.distance.textContent = t('distance', { n: Math.max(0, Math.ceil(metresLeft)) });

    // Nivel de burbuja: cuanto menos equilibrio, más se va hacia los lados.
    const off = 1 - s.balance;
    const sway = s.motion === 'upright' ? Math.sin(time * (2 + off * 4)) : 1;
    this.bubble.style.left = `${50 + sway * off * 42}%`;
    this.level.dataset.state = off > 0.7 ? 'bad' : off > 0.4 ? 'warn' : 'ok';

    const wanted = tuning.beatsToTurbo;
    while (this.pips.children.length < wanted) this.pips.append(el('i'));
    while (this.pips.children.length > wanted) this.pips.lastChild?.remove();
    [...this.pips.children].forEach((pip, i) => pip.classList.toggle('on', i < s.rhythm.streak));
    this.rhythm.classList.toggle('turbo', isTurbo(s));
    this.rhythm.classList.toggle('off', !hasWalker(s));
    this.turboBanner.classList.toggle('show', isTurbo(s));
    this.root.classList.toggle('ended', s.phase !== 'playing');

    const bones = s.bones.join();
    if (bones !== this.shownBones) {
      this.shownBones = bones;
      this.bones.replaceChildren(...s.bones.map((b: BoneId) => el('li', '', el('strong', '', t(`bone.${b}`)), el('span', '', t(`effect.${b}`)))));
    }
    this.diaper.textContent = s.diaper === 'none' ? '' : t(`diaper.${s.diaper}`);
    this.diaper.dataset.state = s.diaper;
    this.teeth.textContent = t(`denture.${s.denture}`);
    this.teeth.dataset.loose = String(s.dentureLoose > 0.4);
    this.teethAway.textContent = metresToTeeth === null || s.day ? '' : t('denture.away', { n: Math.ceil(metresToTeeth) });
    for (const v of Object.values(this.voices)) if (time > v.until) v.node.classList.remove('show');
    if (time > this.speechUntil) this.speech.classList.remove('show');
  }

  private updateDay(s: GameState, tuning: Tuning, goals: Goals): void {
    const d = s.day;
    if (!d) return;
    this.distance.textContent = t(`zone.${goals.zone}`);
    this.dignityFill.style.width = `${d.dignity * 100}%`;
    this.inheritance.textContent = `${t('inheritance')}: ${euros(d.inheritance)}`;
    const robbing = s.borja?.mode === 'searching';
    this.inheritance.classList.toggle('robbing', robbing);
    this.alert.classList.toggle('show', robbing && goals.zone !== 'bedroom');
    this.dignity.classList.toggle('low', d.dignity < 0.3);
    const rows = TASKS.map((id) => {
      const state = d.tasks[id];
      let note = state === 'done' ? '' : state === 'failed' ? t('task.closed') : (goals.where[id] ?? '');
      if (id === 'breakfast' && state === 'todo') {
        const left = Math.ceil(tuning.breakfastCloses - s.time);
        note = d.activity?.id === 'breakfast' ? t('task.eating') : `${note} · ${t('task.closes', { n: Math.max(0, left) })}`;
      }
      return { state, text: t(`task.${id}`), note };
    });
    if (tasksDone(d) >= TASKS_NEEDED) rows.push({ state: 'todo', text: t('task.bed'), note: goals.where.bed ?? '' });
    const key = JSON.stringify(rows);
    if (key === this.shownTasks) return;
    this.shownTasks = key;
    this.tasks.replaceChildren(...rows.map(({ state, text, note }) => {
      return el('li', state, el('strong', '', text), el('span', '', note));
    }));
  }

  /** Flecha hacia donde hay que empujar, con el tiempo que queda (0-1). */
  showRescue(at: ScreenPoint, angle: number, key: string, left: number): void {
    this.rescue.classList.add('show');
    this.rescue.style.transform = `translate(${at.x}px, ${at.y}px)`;
    this.arrow.style.transform = `rotate(${angle}rad) translateX(${70 + left * 30}px)`;
    this.rescue.style.setProperty('--left', String(left));
    this.rescueKey.textContent = key;
  }

  hideRescue(): void {
    this.rescue.classList.remove('show');
  }

  say(text: string, time: number, seconds: number): void {
    this.speech.textContent = text;
    this.speech.classList.remove('show');
    void this.speech.offsetWidth; // Reinicia la animación de entrada.
    this.speech.classList.add('show');
    this.speechUntil = time + seconds;
  }

  talk(who: Speaker, text: string, time: number, seconds: number): void {
    const v = this.voices[who];
    v.node.textContent = text;
    v.node.classList.remove('show');
    void v.node.offsetWidth;
    v.node.classList.add('show');
    v.until = time + seconds;
  }

  placeVoice(who: Speaker, at: ScreenPoint): void {
    const { node } = this.voices[who];
    // Que no se salga por los lados ni por arriba.
    const half = node.offsetWidth / 2 + 8;
    node.style.left = `${Math.min(innerWidth - half, Math.max(half, at.x))}px`;
    node.style.top = `${Math.max(node.offsetHeight + 20, at.y)}px`;
  }

  /** Las tres réplicas, ya en el orden en que salen; `null` cierra. */
  showDuel(replies: string[] | null): void {
    this.root.classList.toggle('duelling', replies !== null);
    if (!replies) return;
    const [keys, buttons] = [lines('keyReplies'), lines('padReplies')];
    this.duelOptions.replaceChildren(...replies.map((text, i) => el('li', '', keycap(keys[i] ?? '', buttons[i] ?? ''), el('span', '', text))));
  }

  /** Tiempo que queda para contestar, 0-1. */
  duelLeft(left: number): void {
    this.duelTime.style.width = `${left * 100}%`;
  }

  /** Rótulo del primer plano de la boca; null lo quita. */
  showCloseup(denture: Denture | null, waking = false): void {
    this.root.classList.toggle('close', denture !== null);
    if (denture === null) return;
    this.closeTop.hidden = !waking;
    this.closeTasks.hidden = !waking || !this.root.classList.contains('day');
    this.closeName.textContent = t(`denture.${denture}`);
    this.closeText.textContent = t(`dentureEffect.${denture}`);
  }

  /** Cartel sobre lo que se puede hacer con E; null lo esconde. */
  offerAction(text: string | null, at?: ScreenPoint, ready = true): void {
    this.offer.classList.toggle('show', text !== null);
    this.offer.classList.toggle('waiting', !ready);
    if (text === null || !at) return;
    this.offerText.textContent = text;
    this.offer.style.left = `${at.x}px`;
    this.offer.style.top = `${at.y}px`;
  }

  /** En pleno tropiezo la flecha manda: fuera bocadillos. */
  hush(): void {
    this.speechUntil = 0;
  }

  placeSpeech(at: ScreenPoint): void {
    this.speech.style.left = `${at.x}px`;
    this.speech.style.top = `${at.y}px`;
  }

  /** Algunos navegadores no dejan sonar hasta que hay tecla o clic; el mando no cuenta. */
  setSoundBlocked(blocked: boolean): void {
    this.muted.classList.toggle('show', blocked);
  }

  show(): void {
    this.root.classList.add('on');
  }

  reset(): void {
    this.speechUntil = 0;
    for (const v of Object.values(this.voices)) v.until = 0;
    this.showDuel(null);
    this.hideRescue();
  }
}
