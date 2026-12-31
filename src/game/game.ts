import { Minimap } from '../ui/minimap';
import * as THREE from 'three';
import { GameAudio } from '../audio/audio';
import { applyCollision, createGame, hasWalker, isRushing, isTurbo, reachBathroom, step, tapWalker, type GameState } from '../core/player';
import { Rng } from '../core/rng';
import type { GameEvent, PlayerInput, Vec2 } from '../core/types';
import { areaAt, hallwayLevel, mondayLevel, surfaceAt, wayThrough, zoneAt, type Level } from '../data/level';
import { Hud, type Goals, type ScreenPoint, type Speaker } from '../ui/hud';
import { lines, pronounce, t } from '../ui/i18n';
import { loadTuning, TuningPanel } from '../ui/panel';
import type { Screens } from '../ui/screens';
import { activitySeconds, nearestStation, stepDay, TASKS_NEEDED, tasksDone, useStation, type Station } from '../core/day';
import { stepBorja } from '../core/borja';
import { stepQuirks } from '../core/quirks';
import { reply, REPLIES, stepVirtudes } from '../core/virtudes';
import { stepDenture } from '../core/denture';
import { grab, holdSeconds, nearestItem, stepNurse } from '../core/world';
import { Effects } from './effects';
import type { Eusebio } from './eusebio';
import { buildHallway } from './hallway';
import { Input } from './input';
import type { Cast } from './cast';
import { Residents } from './residents';
import { Physics } from './physics';

const STEP = 1 / 60;
const MAX_FRAME = 0.1;
/** Ángulo fijo de cámara: alta, en tres cuartos y por delante, para verle la cara. */
const CAMERA_DIR = new THREE.Vector3(0.48, 0.8, 0.95).normalize();
const CAMERA_RIGHT = new THREE.Vector3(0, 1, 0).cross(CAMERA_DIR).normalize();
const CAMERA_FAR = 13;
const CAMERA_NEAR = 8;
const LOOK_AHEAD = 2.4;
/** Dentro de una habitación no hace falta ver tan lejos. */
const ROOM_AHEAD = -0.8;
/** Al terminar, la escena se aparta para dejar sitio a la tarjeta de resultado. */
const RESULT_SHIFT = 1.7;
/** Segundos que tarda en llegar de la puerta al trono. */
const WALK_IN = 1;
/** Segundos en llegar al asiento de un recado, y en levantarse. */
const SIT_DOWN = 0.7;
/** La frase de fin del día sigue un rato junto al cartel de resultados. */
const DAY_END_SPEECH = 5;
/** Lo de la rodilla y la lluvia hay que poder leerlo andando. */
const QUIRK_SECONDS = 2.8;
/** Lo que tarda en caérsele la cabeza (s). */
const NOD_OFF = 0.9;
/** Primer plano de la boca: segundos al despertar y al cambiarse los dientes. */
const CLOSEUP = { wake: 4, swap: 1.5 };
const CLOSEUP_DISTANCE = 2.1;
const CLOSEUP_DIR = new THREE.Vector3(0.45, 0.04, 0.9).normalize();

const DUEL_DISTANCE = 8.4;
/** Cuánto baja el punto de mira para que las réplicas no los tapen. */
const DUEL_LOOK_Y = 0.35;
/** Cuánto se aparta la cámara de la línea entre los dos, para que él no la tape a ella. */
const DUEL_ASIDE = 0.75;
const DUEL_HEIGHT = 0.42;

interface Transform {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}

export class Game {
  /** El lunes completo; con ?pasillo, el prototipo de la fase 1. */
  private readonly level: Level = new URLSearchParams(location.search).has('pasillo') ? hallwayLevel : mondayLevel;
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  private readonly sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  private readonly hallway = buildHallway(this.level);
  private readonly effects = new Effects();
  private readonly residents: Residents;
  private readonly tuning = loadTuning();
  private readonly hud: Hud;
  private readonly map = new Minimap(this.level, () => this.toggleMap());
  private readonly panel: TuningPanel;
  private readonly input: Input;

  private readonly way = wayThrough(this.level);
  private audio: GameAudio | null = null;
  private seed: number;
  private state: GameState;
  private physics: Physics;
  /** Solo para frases; no toca el azar de la partida. */
  private chatter = new Rng(1);

  private accumulator = 0;
  private lastFrame = 0;
  private time = 0;
  private previous: Vec2;
  private readonly propsBefore: Transform[] = [];
  private readonly lastRagdoll = new Map<string, Transform>();
  private lastTap = -10;
  private lastRecover = -10;
  private lastKnee = -10;
  private lastGas = -10;
  /** Lo dormido que está, 0-1. */
  private asleep = 0;
  private lastBump = -10;
  /** Mientras dura, la partida espera. */
  private closeup = 0;
  /** La pulsación que lo abre no puede ser la que lo cierra. */
  private closeupFresh = false;
  private headingBefore = 0;
  /** Asiento del recado en curso y cuánto lleva sentado, 0-1. */
  private seat: Station['seat'] | null = null;
  private seatWeight = 0;
  /** Hacia dónde se adelanta la cámara: 1 = hacia el baño. */
  private lookSide = 1;
  /** Contestación de Eusebio que espera a que acabe de hablar el otro. */
  private later: { key: Parameters<typeof lines>[0]; at: number } | null = null;
  private endedAt = 0;
  private resultShown = false;
  private readonly focus = new THREE.Vector3();
  private cameraDistance = CAMERA_FAR;

  constructor(parent: HTMLElement, private readonly screens: Screens, private readonly eusebio: Eusebio, cast: Cast) {
    this.residents = new Residents(cast);
    const params = new URLSearchParams(location.search);
    this.seed = Number(params.get('seed') ?? NaN);
    if (!Number.isFinite(this.seed)) this.seed = Date.now() % 1_000_000;
    this.state = createGame(this.seed, this.tuning, this.level);
    this.physics = new Physics(this.level, STEP);
    this.previous = this.physics.position;

    this.setupScene(parent);
    this.hud = new Hud(parent, this.map);
    this.panel = new TuningPanel(parent, this.tuning);
    this.input = new Input({
      tap: (at) => this.tap(at),
      grab: () => this.act(),
      reply: (slot) => this.audio && !this.waiting && this.handle(reply(this.state, slot, this.tuning)),
      toggleMap: () => this.toggleMap(),
      closeMap: () => (this.map.open = false),
      restart: () => this.restart(),
      togglePanel: () => this.panel.toggle(),
      anyKey: () => this.begin(),
    });
    window.addEventListener('pointerdown', () => this.begin());
    this.restart(false);
    if (params.has('debug')) this.exposeDebug();
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  private setupScene(parent: HTMLElement): void {
    const { renderer, scene, sun } = this;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    parent.prepend(renderer.domElement);
    scene.background = new THREE.Color(0x20342e);
    scene.add(new THREE.HemisphereLight(0xfffaf0, 0x9fb8a6, 1.7), sun, sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 30 });
    scene.add(this.hallway.group, this.eusebio.view, this.residents.group, this.effects.group);
    const resize = (): void => {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(innerWidth, innerHeight);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();
  }

  private begin(): void {
    if (this.audio) {
      this.audio.wake();
      if (!this.closeupFresh) this.endCloseup();
      return;
    }
    this.audio = GameAudio.start(this.tuning.bpm);
    this.screens.hideTitle();
    this.hud.show();
    this.restart(false);
    this.startCloseup(CLOSEUP.wake, true);
  }

  /** La partida espera: primer plano o plano abierto. */
  private get waiting(): boolean {
    return this.closeup > 0 || this.map.open;
  }

  /** Abrirlo para la partida, así que no vale para librarse de un tropiezo o de una discusión. */
  private toggleMap(): void {
    const s = this.state;
    const busy = s.motion === 'stumble' || s.motion === 'duel' || s.phase !== 'playing';
    this.map.open = !this.map.open && this.audio !== null && this.closeup <= 0 && !busy;
  }

  /** Eusebio se vuelve hacia la cámara y enseña lo que lleva puesto. */
  private startCloseup(seconds: number, waking = false): void {
    if (this.closeup > 0) this.endCloseup();
    this.closeup = seconds;
    this.closeupFresh = true;
    this.headingBefore = this.state.heading;
    this.state.heading = Math.atan2(CLOSEUP_DIR.z, CLOSEUP_DIR.x);
    this.state.vel = { x: 0, z: 0 };
    this.hud.showCloseup(this.state.denture, waking);
  }

  private endCloseup(): void {
    if (this.closeup <= 0) return;
    this.closeup = 0;
    this.state.heading = this.headingBefore;
    this.accumulator = 0;
    this.hud.showCloseup(null);
  }

  private restart(nextSeed = true): void {
    this.closeup = 0;
    this.map.open = false;
    this.hud.showCloseup(null);
    if (nextSeed) this.seed++;
    this.state = createGame(this.seed, this.tuning, this.level);
    this.chatter = new Rng(this.seed ^ 0x5bd1e995);
    this.physics.dispose();
    this.physics = new Physics(this.level, STEP);
    this.previous = this.physics.position;
    this.propsBefore.length = 0;
    this.lastRagdoll.clear();
    this.lastTap = this.lastRecover = this.lastBump = this.lastKnee = this.lastGas = -10;
    this.asleep = 0;
    this.resultShown = false;
    this.accumulator = 0;
    this.effects.reset();
    for (const door of this.hallway.doors) door.rotation.y = 0;
    this.later = null;
    this.seat = null;
    this.seatWeight = 0;
    this.lookSide = 1;
    this.focus.set(this.level.start.x + LOOK_AHEAD, 0.6, this.focusZ(this.level.start.z));
    this.cameraDistance = CAMERA_FAR;
    this.screens.hideResult();
    this.hud.reset();
  }

  private beatNow(performanceTime: number): number {
    if (!this.audio) return 0;
    return this.audio.clock.beatAt(this.audio.clock.heardAt(performanceTime) - this.tuning.inputOffset);
  }

  private tap(performanceTime: number): void {
    if (!this.audio || this.waiting) return;
    const events = tapWalker(this.state, this.beatNow(performanceTime), this.tuning);
    if (events.length === 0) return;
    this.lastTap = this.time;
    if (hasWalker(this.state)) this.audio.play('golpe', { rate: isTurbo(this.state) ? 1.12 : 1 });
    this.handle(events);
  }

  /** E: primero lo que haya que coger; si no, el sitio donde sentarse. */
  private act(): void {
    if (!this.audio || this.waiting) return;
    const at = this.physics.position;
    const grabbed = grab(this.state, at, this.tuning);
    this.handle(grabbed.length > 0 ? grabbed : useStation(this.state, at, this.tuning));
  }

  private frame(now: number): void {
    const dt = Math.min(MAX_FRAME, (now - this.lastFrame) / 1000 || 0);
    this.lastFrame = now;
    this.time += dt;
    const beat = this.beatNow(performance.now());
    const input = this.input.read();
    if (this.closeup > 0 && (this.closeup -= dt) <= 0) {
      this.closeup = 1;
      this.endCloseup();
    }
    if (this.audio && !this.waiting) {
      this.hud.setSoundBlocked(this.audio.blocked && this.state.time > 1);
      this.audio.clock.setBpm(this.tuning.bpm);
      this.accumulator += dt;
      while (this.accumulator >= STEP) {
        this.accumulator -= STEP;
        this.simulate(input, beat);
      }
      this.audio.music.turbo = isTurbo(this.state);
    }
    if (this.later && this.time > this.later.at) {
      this.say(this.later.key);
      this.later = null;
    }
    this.draw(input, beat, this.accumulator / STEP, dt);
  }

  private simulate(input: PlayerInput, beat: number): void {
    const s = this.state;
    const at = this.physics.position;
    this.previous = at;
    this.physics.props.forEach(({ body }, i) => copyBody(body, (this.propsBefore[i] ??= newTransform())));
    this.handle(stepDenture(s, input, at, areaAt(this.level, at), this.tuning, STEP));
    this.handle(step(s, input, surfaceAt(this.level, at), beat, this.tuning, STEP));
    this.handle(stepDay(s, this.tuning));
    if (s.phase === 'playing') {
      const { velocity, hardness } = this.physics.move(s.vel, STEP);
      this.handle(stepQuirks(s, input, at, this.tuning, STEP));
      this.handle(stepNurse(s, at, this.tuning, STEP));
      this.physics.moveNurse(s.nurse);
      this.handle(stepVirtudes(s, at, this.tuning, STEP));
      this.handle(stepBorja(s, at, this.way, this.tuning, STEP));
      this.handle(applyCollision(s, velocity, hardness, this.tuning));
      if (!s.day && at.x >= this.level.bathroom.x - 0.1 && Math.abs(at.z) < this.level.bathroom.halfWidth) this.handle(reachBathroom(s));
    }
    this.physics.step();
  }

  private handle(events: GameEvent[]): void {
    const audio = this.audio;
    const s = this.state;
    const { x, z } = this.physics.position;
    for (const e of events) {
      switch (e.type) {
        case 'step':
          audio?.play('paso', { gain: isTurbo(s) ? 0.45 : isRushing(s, this.input.read()) ? 0.8 : 0.6, rate: e.foot ? 1.03 : 0.97 });
          if (s.denture === 'tiny' && e.foot && (isTurbo(s) || isRushing(s, this.input.read()))) audio?.play('silbido', { gain: 0.5 });
          break;
        case 'bump':
          audio?.play('choque', { gain: Math.min(1, 0.35 + e.strength * 0.25) });
          this.effects.dust(x + Math.cos(s.heading) * 0.5, z + Math.sin(s.heading) * 0.5, 5);
          if (e.strength > 0.5 && this.time - this.lastBump > 3) this.say('say.bump');
          this.lastBump = this.time;
          break;
        case 'carpetEdge':
          audio?.play('choque', { gain: 0.3, rate: 0.7 });
          this.say('say.carpet');
          break;
        case 'stumble':
          audio?.play('quejido2', { rate: 1.15 });
          break;
        case 'recovered':
          this.lastRecover = this.time;
          this.say('say.recovered');
          break;
        case 'fall':
          this.startFall(e.dir);
          break;
        case 'gettingUp':
          this.finishFall();
          break;
        case 'beatHit':
          this.effects.pulse('hit');
          this.effects.dust(x + Math.cos(s.heading) * 0.6, z + Math.sin(s.heading) * 0.6, isTurbo(s) ? 5 : 3);
          break;
        case 'beatMiss':
          this.effects.pulse('miss');
          audio?.play('fallo', { gain: e.lostTurbo ? 0.8 : 0.4 });
          break;
        case 'turbo':
          audio?.play('turbo', { gain: 0.6 });
          this.say('say.turbo');
          break;
        case 'noWalker':
          this.say(e.reason === 'cane' ? 'say.cane' : 'say.noWalker');
          break;
        case 'grab':
          if (e.item === 'denture') {
            audio?.play('castanuela', { gain: 0.8 });
            this.say(e.denture === 'own' ? 'say.grab.own' : e.denture === 'gold' ? 'say.grab.gold' : 'say.grab.denture');
            this.startCloseup(CLOSEUP.swap);
            break;
          }
          audio?.play('golpe', { gain: 0.5, rate: 1.3 });
          this.say(`say.grab.${e.item}`);
          break;
        case 'dentureLost':
          audio?.play('taponazo');
          this.say('say.dentureLost');
          break;
        case 'diaperUsed':
          audio?.play('charco', { gain: 0.5 });
          this.say('say.diaperUsed');
          break;
        case 'caught':
          audio?.play('fallo', { gain: 0.8, rate: 0.8 });
          this.hud.hush();
          this.talk('nurse', this.chatter.pick(lines('say.caught')), holdSeconds(s, this.tuning));
          break;
        case 'released':
          this.say('say.released');
          break;
        case 'insult': {
          const texts = lines(`duel.${e.insult}` as 'duel.0');
          this.hud.hush();
          audio?.play('fallo', { gain: 0.5, rate: 1.4 });
          this.talk('virtudes', texts[0] ?? '', this.tuning.duelSeconds);
          this.hud.showDuel((s.virtudes?.duel?.order ?? []).map((i) => texts[i + 1] ?? ''));
          break;
        }
        case 'reply': {
          const duel = s.virtudes?.duel;
          const text = duel && e.answer !== 'late' ? lines(`duel.${duel.insult}` as 'duel.0')[1 + REPLIES.indexOf(e.answer)] : undefined;
          this.hud.showDuel(null);
          if (text) {
            // Con la de caballo la intención es lo que cuenta.
            this.speak(s.denture === 'horse' ? this.chatter.pick(lines('say.horse')) : pronounce(text, s.denture), this.tuning.duelReactSeconds + 0.6);
          }
          audio?.play(e.answer === 'good' ? 'tarea' : e.answer === 'dull' ? 'golpe' : 'fallo', { gain: 0.6 });
          this.talk('virtudes', this.chatter.pick(lines(s.denture === 'horse' && text ? 'say.duel.horse' : `say.duel.${e.answer}`)), this.tuning.duelReactSeconds + 1);
          break;
        }
        case 'borjaComes':
          audio?.play('silbido', { gain: 0.5, rate: 0.8 });
          this.say('say.borjaComes');
          break;
        case 'borjaSearches':
          this.talk('borja', this.chatter.pick(lines('say.borja.searches')), 3.5);
          break;
        case 'borjaChases':
          this.talk('borja', this.chatter.pick(lines('say.borja.chases')));
          break;
        case 'borjaLeaves':
          this.talk('borja', this.chatter.pick(lines('say.borja.leaves')));
          break;
        case 'borjaCaught':
          audio?.play('tarea', { gain: 0.7 });
          this.talk('borja', this.chatter.pick(lines(e.scared ? 'say.borja.scared' : 'say.borja.caught')), 3);
          this.later = { key: 'say.borjaCaught', at: this.time + 1.8 };
          break;
        case 'goldStolen':
          audio?.play('taponazo');
          this.talk('borja', this.chatter.pick(lines('say.borja.stole')), 3);
          this.later = { key: 'say.goldStolen', at: this.time + 1.2 };
          break;
        case 'story': {
          const text = lines(`story.${e.story}` as 'story.0')[e.line] ?? '';
          this.speak(s.denture === 'horse' ? this.chatter.pick(lines('say.horse')) : pronounce(text, s.denture), this.tuning.storyLineSeconds);
          break;
        }
        case 'doze':
          if (e.witness) this.talk(e.witness, this.chatter.pick(lines(`say.doze.${e.witness}`)), 3.2);
          break;
        case 'snore':
          audio?.play('ronquido', { gain: 0.7 });
          // Sin mover la boca: ronca, no habla.
          this.hud.say(this.chatter.pick(lines('say.snore')), this.time, this.tuning.snoreSeconds * 0.8);
          break;
        case 'wake':
          this.lastRecover = this.time;
          audio?.play('quejido2', { gain: 0.6, rate: 1.2 });
          this.say('say.wake');
          break;
        case 'kneeCreak':
          this.lastKnee = this.time;
          audio?.play('crujido', { gain: 0.6, rate: 1.35 });
          this.say('say.kneeCreak', QUIRK_SECONDS);
          break;
        case 'rain':
          audio?.play('lluvia', { gain: 0.35 });
          this.say('say.rain', QUIRK_SECONDS);
          break;
        case 'gas':
          this.lastGas = this.time;
          audio?.play('pedo', { gain: 0.9, rate: 0.9 + this.chatter.next() * 0.25 });
          this.effects.gas(x - Math.cos(s.heading) * 0.5, z - Math.sin(s.heading) * 0.5);
          this.later = { key: 'say.gas', at: this.time + 0.9 };
          if (e.witness) this.talk(e.witness, this.chatter.pick(lines(`say.gas.${e.witness}`)), 3);
          break;
        case 'accident':
          audio?.play('charco');
          this.effects.accident(x, z);
          this.say('say.accident');
          break;
        case 'sit':
          this.seat = s.day?.activity?.seat ?? null;
          this.say(`say.sit.${e.station}`);
          if (e.station === 'breakfast') for (let i = 1; i < activitySeconds(s, 'breakfast', this.tuning) * 2; i++) audio?.play('castanuela', { gain: 0.35, rate: 0.7, delay: i * 0.5 });
          break;
        case 'stand':
          if (e.station === 'toilet') audio?.play('cisterna');
          if (e.station !== 'bed') this.say(`say.stand.${e.station}`);
          break;
        case 'taskDone':
          audio?.play('tarea', { gain: 0.7 });
          break;
        case 'taskFailed':
          audio?.play('fallo', { gain: 0.8 });
          this.say('say.task.failed');
          break;
        case 'bladderWarning':
          this.say('say.bladder');
          break;
        case 'end':
          this.endedAt = this.time;
          if (e.phase === 'planta3') audio?.play('quejido3', { rate: 0.9 });
          this.later = null;
          if (e.phase === 'won' && s.day) {
            audio?.play('turbo', { gain: 0.6, rate: 0.8 });
            this.say('say.dayEnd', DAY_END_SPEECH);
          } else if (e.phase === 'won') audio?.play('cisterna', { delay: 1.5 });
          if (e.phase === 'accident') {
            audio?.play('charco');
            audio?.play('quejido3', { delay: 0.5 });
            this.effects.accident(x, z);
          }
          break;
      }
    }
  }

  private say(key: Parameters<typeof lines>[0], seconds?: number): void {
    const { denture } = this.state;
    const text = this.chatter.pick(lines(denture === 'horse' ? 'say.horse' : key));
    this.speak(pronounce(text, denture), seconds);
  }

  /** Habla Eusebio: bocadillo y boca. */
  private speak(text: string, seconds = 1.8): void {
    this.hud.say(text, this.time, seconds);
    this.eusebio.voice.say(text, this.time, seconds);
  }

  private talk(who: Speaker, text: string, seconds = 2.4): void {
    this.hud.talk(who, text, this.time, seconds);
    this.residents.say(who, text, this.time, seconds);
  }

  private startFall(dir: Vec2): void {
    const s = this.state;
    this.physics.startRagdoll(this.eusebio.parts, s.vel, dir);
    // La muñeca rota suelta el andador para siempre: ahí se queda, tirado.
    if (this.eusebio.walker.visible && !this.physics.walker) this.physics.throwWalker(this.eusebio.walker, s.vel, dir);
    this.audio?.play('crujido', { delay: 0.32 });
    this.audio?.play('caida', { delay: 0.3 });
    this.audio?.play(this.chatter.pick(['quejido1', 'quejido3'] as const), { delay: 0.65 });
    this.say('say.fall');
    const { x, z } = this.physics.position;
    this.effects.dust(x + dir.x * 0.6, z + dir.z * 0.6, 10, 0.35);
  }

  private finishFall(): void {
    // Se guarda la última postura para fundirla con la de levantarse.
    for (const { name } of this.eusebio.parts) {
      const body = this.physics.ragdollBody(name);
      if (body) this.lastRagdoll.set(name, copyBody(body, newTransform()));
    }
    this.physics.endRagdoll();
    if (hasWalker(this.state) && this.physics.walker) {
      this.lastRagdoll.set('walker', copyBody(this.physics.walker, newTransform()));
      this.physics.dropWalker();
    }
  }

  private draw(input: PlayerInput, beat: number, alpha: number, dt: number): void {
    const s = this.state;
    const now = this.physics.position;
    let x = THREE.MathUtils.lerp(this.previous.x, now.x, alpha);
    let z = THREE.MathUtils.lerp(this.previous.z, now.z, alpha);
    const sinceEnd = this.time - this.endedAt;
    let seated = 0;
    if (s.day) {
      const sitting = s.motion === 'busy';
      if (this.closeup <= 0) this.seatWeight = THREE.MathUtils.clamp(this.seatWeight + ((sitting ? 1 : -1) * dt) / SIT_DOWN, 0, 1);
      if (this.seat && this.seatWeight > 0) {
        const w = THREE.MathUtils.smoothstep(this.seatWeight, 0, 1);
        x = THREE.MathUtils.lerp(x, this.seat.x, w);
        z = THREE.MathUtils.lerp(z, this.seat.z, w);
        seated = THREE.MathUtils.smoothstep(this.seatWeight, 0.5, 1);
        if (sitting) s.heading = this.seat.heading;
      }
      this.swingDoors(now.x, dt);
      this.updateRooms(now);
    } else if (s.phase === 'won') {
      // Cruza las puertas de saloon, se gira y se sienta en su trono.
      const u = THREE.MathUtils.smoothstep(sinceEnd, 0, WALK_IN);
      x = THREE.MathUtils.lerp(x, this.hallway.toilet.x, u);
      z = THREE.MathUtils.lerp(z, this.hallway.toilet.z, u);
      if (u < 1) s.gait += dt * 3.5;
      s.heading = (Math.PI / 2) * THREE.MathUtils.smoothstep(sinceEnd, WALK_IN * 0.7, WALK_IN + 0.15);
      seated = THREE.MathUtils.smoothstep(sinceEnd, WALK_IN, WALK_IN + 0.3);
      const swing = 1.9 * Math.exp(-1.4 * sinceEnd) * Math.sin(5 * sinceEnd);
      this.hallway.doors.forEach((door, i) => (door.rotation.y = i ? -swing : swing));
    }

    this.physics.props.forEach(({ body }, i) => {
      const view = this.hallway.props[i];
      if (!view) return;
      const cur = copyBody(body, newTransform());
      const before = this.propsBefore[i] ?? cur;
      view.position.lerpVectors(before.p, cur.p, alpha);
      view.quaternion.slerpQuaternions(before.q, cur.q, alpha);
    });

    // Se duerme poco a poco y se despierta de golpe.
    if (s.quirks?.asleep) this.asleep = Math.min(1, this.asleep + dt / NOD_OFF);
    else this.asleep = Math.max(0, this.asleep - dt * 6);
    const weight = s.motion === 'fallen' ? 1 : s.motion === 'gettingUp' ? 1 - THREE.MathUtils.smoothstep(s.motionTime / this.tuning.getUpSeconds, 0, 1) : 0;
    this.eusebio.update(x, z, {
      state: s,
      rushing: isRushing(s, input),
      speed: s.phase === 'won' ? (seated > 0 ? 0 : 1.5) : Math.hypot(s.vel.x, s.vel.z),
      beat: beat - Math.floor(beat),
      sinceTap: this.time - this.lastTap,
      sinceRecover: this.time - this.lastRecover,
      sinceKnee: this.time - this.lastKnee,
      sinceGas: this.time - this.lastGas,
      asleep: THREE.MathUtils.smoothstep(this.asleep, 0, 1),
      time: this.time,
      seated,
      showing: this.closeup > 0,
    }, weight, (name) => this.ragdollTransform(name));
    this.residents.update(s, this.tuning, this.time, { x, z });
    this.effects.update(dt, x, z, beat, s.phase === 'playing' && s.motion === 'upright' && hasWalker(s) && this.audio !== null && !this.waiting, isTurbo(s));

    this.moveCamera(x, z, dt);
    this.drawHud(x, now, sinceEnd);
    this.renderer.render(this.scene, this.camera);
    this.closeupFresh = false;
  }

  /** Las del baño se apartan al pasar y vuelven solas. */
  private swingDoors(x: number, dt: number): void {
    const gap = x - this.level.length;
    const near = Math.abs(gap) < 0.9 && Math.abs(this.physics.position.z) < this.level.bathroom.halfWidth;
    const wanted = near ? (this.state.vel.x >= 0 ? 1.3 : -1.3) : 0;
    this.hallway.doors.forEach((door, i) => (door.rotation.y += ((i ? -wanted : wanted) - door.rotation.y) * (1 - Math.exp(-dt * 7))));
  }

  private updateRooms(at: Vec2): void {
    const { rooms } = this.hallway;
    const { day } = this.state;
    if (!rooms || !day) return;
    const zone = zoneAt(this.level, at);
    for (const [id, sign] of rooms.signs) sign.visible = id !== zone;
    for (const [id, mark] of rooms.marks) mark.visible = day.activity === null && (id === 'bed' ? tasksDone(day) >= TASKS_NEEDED : day.tasks[id] === 'todo');
  }

  private lookAhead(at: Vec2): number {
    return zoneAt(this.level, at) === 'hallway' ? LOOK_AHEAD * this.lookSide : ROOM_AHEAD;
  }

  /** En el pasillo la cámara casi no cruza; dentro de una habitación sí le sigue. */
  private focusZ(z: number): number {
    const W = this.level.halfWidth;
    return z < -W ? -W * 0.35 + (z + W) * 0.9 : z * 0.35;
  }

  private ragdollTransform(name: string): Transform | null {
    const body = name === 'walker' ? this.physics.walker : this.physics.ragdollBody(name);
    if (body) return copyBody(body, newTransform());
    return this.state.motion === 'gettingUp' ? (this.lastRagdoll.get(name) ?? null) : null;
  }

  private moveCamera(x: number, z: number, dt: number): void {
    const s = this.state;
    if (this.closeup > 0) {
      const face = this.eusebio.headPosition(new THREE.Vector3());
      face.y -= 0.6;
      this.camera.position.copy(face).addScaledVector(CLOSEUP_DIR, CLOSEUP_DISTANCE);
      // Se desplaza a un lado para dejar sitio al rótulo.
      this.camera.lookAt(face.addScaledVector(new THREE.Vector3(CLOSEUP_DIR.z, 0, -CLOSEUP_DIR.x), -0.38));
      return;
    }
    const v = s.virtudes;
    if (v?.duel) {
      // Discusión: los dos en plano, frente a frente.
      s.heading = Math.atan2(v.z - z, v.x - x);
      const ease = 1 - Math.exp(-dt * 5);
      this.focus.lerp(new THREE.Vector3((x + v.x) / 2, DUEL_LOOK_Y, (z + v.z) / 2), ease);
      this.cameraDistance += (DUEL_DISTANCE - this.cameraDistance) * ease;
      this.camera.position.copy(this.focus).addScaledVector(duelView(v, { x, z }), this.cameraDistance);
      this.camera.lookAt(this.focus);
      return;
    }
    const close = s.motion === 'fallen' || s.phase !== 'playing';
    const ease = 1 - Math.exp(-dt * (close ? 4 : 3.2));
    const shift = s.phase === 'playing' ? 0 : RESULT_SHIFT;
    // Solo cambia de lado si de verdad da media vuelta.
    if (Math.abs(Math.cos(s.heading)) > 0.8 && s.motion === 'upright') this.lookSide = Math.sign(Math.cos(s.heading));
    this.focus.x += (x + (close ? 0 : this.lookAhead({ x, z })) - CAMERA_RIGHT.x * shift - this.focus.x) * ease;
    this.focus.z += ((shift ? z : this.focusZ(z)) - CAMERA_RIGHT.z * shift - this.focus.z) * ease;
    this.cameraDistance += ((close ? CAMERA_NEAR : CAMERA_FAR) - this.cameraDistance) * ease;
    this.camera.position.copy(this.focus).addScaledVector(CAMERA_DIR, this.cameraDistance);
    this.camera.lookAt(this.focus);
    const sunZ = this.level.rooms.length > 0 ? this.focus.z : 0;
    this.focus.y += (0.6 - this.focus.y) * ease;
    this.sun.target.position.set(this.focus.x, 0, sunZ);
    this.sun.position.set(this.focus.x + 4, 13, sunZ + 7);
  }

  private drawHud(x: number, at: Vec2, sinceEnd: number): void {
    const s = this.state;
    const own = s.items.find((i) => i.denture === 'own');
    this.hud.update(s, this.tuning, this.level.bathroom.x - x, this.time, own ? Math.hypot(own.x - at.x, own.z - at.z) : null, this.goals(at));
    this.map.update(s, at);
    this.hud.placeSpeech(this.project(this.eusebio.headPosition(new THREE.Vector3())));
    for (const who of ['nurse', 'virtudes', 'borja'] as const) this.hud.placeVoice(who, this.project(this.residents.head(who, new THREE.Vector3())));
    if (s.virtudes?.duel?.answer === null) this.hud.duelLeft(1 - s.motionTime / this.tuning.duelSeconds);
    const item = nearestItem(s, at, this.tuning);
    const near = item ? null : nearestStation(s, at, this.tuning);
    if (item) {
      this.hud.offerAction(item.type === 'denture' ? t(`grab.denture.${item.denture ?? 'own'}`) : t(`grab.${item.type}`), this.project(new THREE.Vector3(item.x, 0, item.z)));
    } else if (near) {
      const { id, x: sx, z: sz } = near.station;
      this.hud.offerAction(near.ready || id === 'toilet' ? t(`station.${id}`) : t(`station.wait.${id}`), this.project(new THREE.Vector3(sx, 0, sz)), near.ready);
    } else {
      this.hud.offerAction(null);
    }
    if (s.motion === 'stumble' && s.phase === 'playing') {
      this.hud.hush();
      const push = { x: -s.fallDir.x, z: -s.fallDir.z };
      const from = this.project(new THREE.Vector3(at.x, 0.6, at.z));
      const to = this.project(new THREE.Vector3(at.x + push.x, 0.6, at.z + push.z));
      const key = push.x > 0.5 ? 'D' : push.x < -0.5 ? 'A' : push.z > 0 ? 'S' : 'W';
      this.hud.showRescue(from, Math.atan2(to.y - from.y, to.x - from.x), key, 1 - s.motionTime / this.tuning.stumbleWindow);
    } else {
      this.hud.hideRescue();
    }
    const delay = s.phase === 'won' ? 2 : 1.7;
    if (s.phase !== 'playing' && !this.resultShown && sinceEnd > delay) {
      this.resultShown = true;
      this.screens.showResult(s);
    }
  }

  private goals(at: Vec2): Goals {
    const { items, day } = this.state;
    const label = (to: Vec2 | undefined): string => {
      if (!to) return '';
      const [dx, dz] = [to.x - at.x, to.z - at.z];
      const arrow = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '→' : '←') : dz < 0 ? '↑' : '↓';
      return `${arrow} ${t('metres', { n: Math.ceil(Math.hypot(dx, dz)) })}`;
    };
    const station = (id: Station['id']): Vec2 | undefined => day?.stations.find((p) => p.id === id);
    return {
      zone: zoneAt(this.level, at),
      where: { teeth: label(items.find((i) => i.denture === 'own')), breakfast: label(station('breakfast')), toilet: label(station('toilet')), bed: label(station('bed')) },
    };
  }

  private project(v: THREE.Vector3): ScreenPoint {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  /** Solo con ?debug: lo usan las pruebas de Playwright. */
  private exposeDebug(): void {
    const game = this;
    Object.assign(window, {
      __tacataca: {
        get state() { return game.state; },
        get position() { return game.physics.position; },
        get beat() { return game.beatNow(performance.now()); },
        /** Coloca a Eusebio en otro punto para probar una zona concreta. */
        moveTo: (x: number, z: number) => game.physics.teleport({ x, z }),
        get props() { return game.physics.props.map(({ body, type }) => ({ type, ...body.translation() })); },
        /** Pulso del reloj en el instante de audio actual, sin descontar latencia. */
        beatAt: (time: number) => game.audio?.clock.beatAt(time),
        tuning: this.tuning,
        level: this.level,
      },
    });
  }
}

/** Desde dónde se mira la discusión: a ella de cara y a él de espaldas, siempre desde el pasillo. */
function duelView(her: Vec2, him: Vec2): THREE.Vector3 {
  const line = Math.atan2(him.z - her.z, him.x - her.x);
  const angle = THREE.MathUtils.clamp(line + (him.x > her.x ? DUEL_ASIDE : -DUEL_ASIDE), Math.PI * 0.25, Math.PI * 0.75);
  return new THREE.Vector3(Math.cos(angle), DUEL_HEIGHT, Math.sin(angle)).normalize();
}

function newTransform(): Transform {
  return { p: new THREE.Vector3(), q: new THREE.Quaternion() };
}

function copyBody(body: { translation(): THREE.Vector3Like; rotation(): THREE.QuaternionLike }, into: Transform): Transform {
  into.p.copy(body.translation());
  into.q.copy(body.rotation() as THREE.Quaternion);
  return into;
}
