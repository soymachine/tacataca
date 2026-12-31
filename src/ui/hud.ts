import { hasWalker, isTurbo, type GameState } from '../core/player';
import type { Item } from '../core/world';
import type { BoneId, Denture } from '../core/types';
import type { Tuning } from '../core/tuning';
import { el, keycap } from './dom';
import { t } from './i18n';

export interface ScreenPoint {
  x: number;
  y: number;
}

export class Hud {
  private readonly bladderFill = el('i');
  private readonly diaper = el('div', 'diaper');
  private readonly teeth = el('div', 'teeth');
  private readonly teethAway = el('div', 'teeth-away');
  private readonly bladder = el('div', 'bladder', el('span', 'label', t('bladder')), el('div', 'tube', this.bladderFill), this.diaper, this.teeth, this.teethAway);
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
  private readonly speech = el('div', 'speech');
  private readonly nurseSpeech = el('div', 'speech nurse');
  private readonly offerText = el('span');
  private readonly offer = el('div', 'offer', keycap(t('keyGrab'), t('padGrab')), this.offerText);
  private readonly closeName = el('strong');
  private readonly closeText = el('span');
  private readonly closeTop = el('em', '', t('denture.wake'));
  private readonly closeup = el('div', 'closeup', this.closeTop, this.closeName, this.closeText, el('small', '', t('denture.skip')));
  private readonly turboBanner = el('div', 'turbo-banner', t('turbo'));
  private readonly root = el(
    'div', 'hud', this.bladder, this.distance, this.bones,
    el('div', 'dash', this.level, this.rhythm), this.rescue, this.speech, this.nurseSpeech, this.offer, this.closeup, this.turboBanner, this.muted,
    el('div', 'keys', el('span', 'for-keyboard', t('hintKeys')), el('span', 'for-gamepad', t('hintPad'))),
  );
  private speechUntil = 0;
  private nurseUntil = 0;
  private shownBones = '';

  constructor(parent: HTMLElement) {
    parent.append(this.root);
  }

  update(s: GameState, tuning: Tuning, metresLeft: number, time: number, metresToTeeth: number | null): void {
    this.bladderFill.style.width = `${s.bladder * 100}%`;
    this.bladder.classList.toggle('urgent', s.bladder > 0.8);
    this.distance.textContent = t('distance', { n: Math.max(0, Math.ceil(metresLeft)) });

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
    this.teethAway.textContent = metresToTeeth === null ? '' : t('denture.away', { n: Math.ceil(metresToTeeth) });
    if (time > this.nurseUntil) this.nurseSpeech.classList.remove('show');
    if (time > this.speechUntil) this.speech.classList.remove('show');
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

  say(text: string, time: number, seconds = 1.8): void {
    this.speech.textContent = text;
    this.speech.classList.remove('show');
    void this.speech.offsetWidth; // Reinicia la animación de entrada.
    this.speech.classList.add('show');
    this.speechUntil = time + seconds;
  }

  nurseSay(text: string, time: number, seconds: number): void {
    this.nurseSpeech.textContent = text;
    this.nurseSpeech.classList.add('show');
    this.nurseUntil = time + seconds;
  }

  placeNurseSpeech(at: ScreenPoint): void {
    this.nurseSpeech.style.left = `${at.x}px`;
    this.nurseSpeech.style.top = `${at.y}px`;
  }

  /** Rótulo del primer plano de la boca; null lo quita. */
  showCloseup(denture: Denture | null, waking = false): void {
    this.root.classList.toggle('close', denture !== null);
    if (denture === null) return;
    this.closeTop.hidden = !waking;
    this.closeName.textContent = t(`denture.${denture}`);
    this.closeText.textContent = t(`dentureEffect.${denture}`);
  }

  /** Cartel sobre lo que se puede coger; null lo esconde. */
  offerItem(item: Item | null, at?: ScreenPoint): void {
    this.offer.classList.toggle('show', item !== null);
    if (!item || !at) return;
    this.offerText.textContent = item.type === 'denture' ? t(`grab.denture.${item.denture ?? 'own'}`) : t(`grab.${item.type}`);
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
    this.speechUntil = this.nurseUntil = 0;
    this.hideRescue();
  }
}
