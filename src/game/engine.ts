import type {
  AbilityDef,
  BattleHudState,
  CharacterDef,
  GameMode,
  NetFighterSnapshot,
  NetFrameSnapshot,
  NetInputPacket,
  OnlineRole,
  StageDef,
  StatusType,
  TrialProgress,
} from '../types/game';
import { drawFighter } from './fighterArt';
import { preloadBattleAssets } from './assets';
import { sound } from './sound';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GROUND_Y,
  drawStageBackground,
  type StageDynamicState,
} from './stageRenderer';

export type ControlAction =
  | 'left'
  | 'right'
  | 'jump'
  | 'block'
  | 'attack'
  | 'skill1'
  | 'skill2'
  | 'ult';

interface InputState extends NetInputPacket {}

interface StatusInstance {
  type: StatusType;
  remaining: number;
  value: number;
  tickAccum: number;
}

interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  life: number;
  maxLife: number;
}

interface FighterEntity {
  playerNum: 1 | 2;
  char: CharacterDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  energy: number;
  onGround: boolean;
  jumpsLeft: number;
  blocking: boolean;
  action: 'idle' | 'run' | 'jump' | 'attack' | 'skill' | 'ult' | 'hit' | 'ko';
  actionTimer: number;
  attackCooldown: number;
  skill1Cd: number;
  skill2Cd: number;
  comboCount: number;
  comboResetTimer: number;
  hitFlash: number;
  invulnTimer: number;
  animTime: number;
  roundsWon: number;
  statuses: Map<StatusType, StatusInstance>;
  meleeHitDealt: boolean;
  dashDamagePending: {
    ability: AbilityDef;
    hitDone: boolean;
  } | null;
  aiDecisionTimer: number;
  aiStrafeDir: -1 | 0 | 1;
  dummyHealTimer: number;
}

interface Projectile {
  id: number;
  owner: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  color: string;
  secondaryColor: string;
  ability: AbilityDef;
  life: number;
  maxLife: number;
  boomerang?: boolean;
  returning?: boolean;
  hitForward?: boolean;
  hitReturn?: boolean;
  snare?: boolean;
  isMeteor?: boolean;
}

interface BeamEffect {
  owner: 1 | 2;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
}

interface RingEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

interface ComicPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

interface PendingMeteor {
  owner: 1 | 2;
  x: number;
  delay: number;
  ability: AbilityDef;
}

const GRAVITY = 1580;
const JUMP_FORCE = -670;
const BOUNCE_FORCE = -880;
const ROUND_TIME = 99;
const MAX_ROUNDS_TO_WIN = 2;

function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    jump: false,
    block: false,
    attack: false,
    skill1: false,
    skill2: false,
    ult: false,
  };
}

export interface EngineCallbacks {
  onHudUpdate: (hud: BattleHudState) => void;
  onHostSnapshot?: (snapshot: NetFrameSnapshot) => void;
  onGuestInput?: (input: NetInputPacket) => void;
}

export class FightingEngine {
  private ctx: CanvasRenderingContext2D;
  private p1Char: CharacterDef;
  private p2Char: CharacterDef;
  private stage: StageDef;
  private mode: GameMode;
  private onlineRole: OnlineRole;
  private callbacks: EngineCallbacks;

  private p1!: FighterEntity;
  private p2!: FighterEntity;

  private keyInput1: InputState = createEmptyInput();
  private keyInput2: InputState = createEmptyInput();
  private touchInput1: InputState = createEmptyInput();
  private touchInput2: InputState = createEmptyInput();
  private remoteGuestInput: InputState = createEmptyInput();
  private guestPendingPulses: Array<'jump' | 'attack' | 'skill1' | 'skill2' | 'ult'> = [];
  private hostPendingRemotePulses: Array<'jump' | 'attack' | 'skill1' | 'skill2' | 'ult'> = [];
  private prevJump1 = false;
  private prevJump2 = false;

  private projectiles: Projectile[] = [];
  private beams: BeamEffect[] = [];
  private rings: RingEffect[] = [];
  private particles: Particle[] = [];
  private popups: ComicPopup[] = [];
  private afterimages: Afterimage[] = [];
  private pendingMeteors: PendingMeteor[] = [];
  private pendingSfxForGuest: string[] = [];
  private nextProjId = 1;

  private rafId: number | null = null;
  private lastTs = 0;
  private paused = false;
  private hudAccum = 0;
  private netSendAccum = 0;
  private lastGuestInputSig = '';
  private guestMirrorSnapshot: NetFrameSnapshot | null = null;

  // Round & cinematic state
  private round = 1;
  private roundTimer = ROUND_TIME;
  private roundPhase: 'intro' | 'fight' | 'ko' | 'match_over' = 'intro';
  private phaseTimer = 1.65;
  private matchWinner: 1 | 2 | null = null;
  private bannerText: string | null = 'ROUND 1';
  private bannerSubtext: string | null = 'GET READY!';
  private hitstopTimer = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private ultCutInTimer = 0;
  private ultCutIn: BattleHudState['ultCutIn'] = null;

  // Trial / Tutorial progress
  private trialProgress: TrialProgress = {
    moved: false,
    jumped: false,
    blocked: false,
    attackHits: 0,
    usedSkill1: false,
    usedSkill2: false,
    usedUlt: false,
    completed: false,
  };

  // Stage dynamic state
  private stageDyn: StageDynamicState = {
    time: 0,
    arcCore: null,
    sentinelLaser: { phase: 'idle', timer: 10 },
  };
  private arcCoreRespawnTimer = 10;
  private stageAlert: string | null = null;
  private stageAlertTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    p1Char: CharacterDef,
    p2Char: CharacterDef,
    stage: StageDef,
    mode: GameMode,
    onlineRole: OnlineRole,
    callbacks: EngineCallbacks
  ) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;
    this.p1Char = p1Char;
    this.p2Char = p2Char;
    this.stage = stage;
    this.mode = mode;
    this.onlineRole = onlineRole;
    this.callbacks = callbacks;

    preloadBattleAssets(p1Char.id, p2Char.id, stage.id);
    this.initMatch();
    this.bindKeyboard();
  }

  private createFighter(playerNum: 1 | 2, char: CharacterDef, roundsWon: number): FighterEntity {
    return {
      playerNum,
      char,
      x: playerNum === 1 ? 300 : ARENA_WIDTH - 300,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: playerNum === 1 ? 1 : -1,
      hp: char.stats.hp,
      maxHp: char.stats.hp,
      energy: this.mode === 'trial' && playerNum === 1 ? 40 : 20,
      onGround: true,
      jumpsLeft: 2,
      blocking: false,
      action: 'idle',
      actionTimer: 0,
      attackCooldown: 0,
      skill1Cd: 0,
      skill2Cd: 0,
      comboCount: 0,
      comboResetTimer: 0,
      hitFlash: 0,
      invulnTimer: 0,
      animTime: 0,
      roundsWon,
      statuses: new Map(),
      meleeHitDealt: false,
      dashDamagePending: null,
      aiDecisionTimer: 0.25,
      aiStrafeDir: 0,
      dummyHealTimer: 0,
    };
  }

  public initMatch() {
    this.round = 1;
    this.matchWinner = null;
    this.trialProgress = {
      moved: false,
      jumped: false,
      blocked: false,
      attackHits: 0,
      usedSkill1: false,
      usedSkill2: false,
      usedUlt: false,
      completed: false,
    };
    this.p1 = this.createFighter(1, this.p1Char, 0);
    this.p2 = this.createFighter(2, this.p2Char, 0);
    this.startRound(1);
  }

  private startRound(roundNum: number) {
    this.round = roundNum;
    this.roundTimer = ROUND_TIME;
    this.roundPhase = this.mode === 'trial' ? 'fight' : 'intro';
    this.phaseTimer = this.mode === 'trial' ? 0 : 1.55;
    this.bannerText =
      this.mode === 'trial' ? null : roundNum === 3 ? 'FINAL ROUND' : `ROUND ${roundNum}`;
    this.bannerSubtext =
      this.mode === 'trial' ? null : `${this.stage.code} — ${this.stage.name.toUpperCase()}`;

    const r1 = this.p1?.roundsWon ?? 0;
    const r2 = this.p2?.roundsWon ?? 0;
    this.p1 = this.createFighter(1, this.p1Char, r1);
    this.p2 = this.createFighter(2, this.p2Char, r2);

    this.projectiles = [];
    this.beams = [];
    this.rings = [];
    this.particles = [];
    this.popups = [];
    this.afterimages = [];
    this.pendingMeteors = [];
    this.stageDyn.arcCore = null;
    this.arcCoreRespawnTimer = 10;
    this.stageDyn.sentinelLaser = { phase: 'idle', timer: 11 };
    this.stageAlert =
      this.mode === 'trial' ? 'MODE LATIHAN: IKUTI MISI DI ATAS UNTUK BELAJAR KONTROL!' : null;
    this.stageAlertTimer = this.mode === 'trial' ? 4.5 : 0;
    this.ultCutIn = null;
    this.ultCutInTimer = 0;

    if (this.onlineRole !== 'guest') {
      this.playSfx('bell');
    }
    this.emitHud();
  }

  public fillTrialUltimate() {
    if (this.mode !== 'trial') return;
    this.p1.energy = 100;
    this.p1.skill1Cd = 0;
    this.p1.skill2Cd = 0;
    this.playSfx('pickup');
    this.addPopup(this.p1.x, this.p1.y - 120, 'ULTIMATE READY!', '#FACC15', 1.1);
    this.emitHud();
  }

  public applyRemoteGuestInput(input: NetInputPacket) {
    this.remoteGuestInput = {
      left: input.left,
      right: input.right,
      jump: input.jump,
      block: input.block,
      attack: input.attack,
      skill1: input.skill1,
      skill2: input.skill2,
      ult: input.ult,
    };
    if (input.pulses && input.pulses.length > 0) {
      for (const act of input.pulses) {
        if (!this.hostPendingRemotePulses.includes(act)) {
          this.hostPendingRemotePulses.push(act);
        }
      }
    }
  }

  public applyHostSnapshot(snapshot: NetFrameSnapshot) {
    if (this.onlineRole !== 'guest') return;
    this.guestMirrorSnapshot = snapshot;
    if (snapshot.shake > 0) {
      this.addShake(snapshot.shake, 0.16);
    }
    for (const sfx of snapshot.sfxQueue) {
      sound.play(sfx as Parameters<typeof sound.play>[0]);
    }
    this.callbacks.onHudUpdate(snapshot.hud);
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      // Schedule next frame FIRST so a single frame error can NEVER freeze the game loop!
      this.rafId = requestAnimationFrame(loop);
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      try {
        if (this.onlineRole === 'guest') {
          this.updateGuestNetworkLoop(dt);
          this.renderGuestMirror();
        } else {
          if (!this.paused) {
            this.update(dt);
          }
          this.render();
        }
      } catch {
        // Recover cleanly on next frame
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  public setVirtualInput(player: 1 | 2, action: ControlAction, pressed: boolean) {
    sound.unlock();
    const target = player === 1 ? this.touchInput1 : this.touchInput2;
    target[action] = pressed;
    if (
      pressed &&
      this.onlineRole === 'guest' &&
      player === 2 &&
      (action === 'jump' ||
        action === 'attack' ||
        action === 'skill1' ||
        action === 'skill2' ||
        action === 'ult')
    ) {
      if (!this.guestPendingPulses.includes(action)) {
        this.guestPendingPulses.push(action);
      }
    }
  }

  private bindKeyboard() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    sound.unlock();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.mapKey(e.code, true);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.mapKey(e.code, false);
  };

  private mapKey(code: string, down: boolean) {
    // In online mode, Guest can use EITHER WASD+F/G/H/R OR Arrows+J/K/L/U comfortably on PC!
    if (this.onlineRole === 'guest') {
      if (code === 'KeyA' || code === 'ArrowLeft') this.keyInput2.left = down;
      if (code === 'KeyD' || code === 'ArrowRight') this.keyInput2.right = down;
      if (code === 'KeyW' || code === 'ArrowUp') this.keyInput2.jump = down;
      if (code === 'KeyS' || code === 'ArrowDown') this.keyInput2.block = down;
      if (code === 'KeyF' || code === 'KeyJ' || code === 'Numpad1') this.keyInput2.attack = down;
      if (code === 'KeyG' || code === 'KeyK' || code === 'Numpad2') this.keyInput2.skill1 = down;
      if (code === 'KeyH' || code === 'KeyL' || code === 'Numpad3') this.keyInput2.skill2 = down;
      if (code === 'KeyR' || code === 'KeyU' || code === 'Numpad0') this.keyInput2.ult = down;
      return;
    }

    // Player 1
    if (code === 'KeyA') this.keyInput1.left = down;
    if (code === 'KeyD') this.keyInput1.right = down;
    if (code === 'KeyW') this.keyInput1.jump = down;
    if (code === 'KeyS') this.keyInput1.block = down;
    if (code === 'KeyF') this.keyInput1.attack = down;
    if (code === 'KeyG') this.keyInput1.skill1 = down;
    if (code === 'KeyH') this.keyInput1.skill2 = down;
    if (code === 'KeyR') this.keyInput1.ult = down;

    // In 1P modes (AI / Trial / Online Host), allow Arrows too for P1 convenience
    if (this.mode !== '2p') {
      if (code === 'ArrowLeft') this.keyInput1.left = down;
      if (code === 'ArrowRight') this.keyInput1.right = down;
      if (code === 'ArrowUp') this.keyInput1.jump = down;
      if (code === 'ArrowDown') this.keyInput1.block = down;
      return;
    }

    // Local 2P Player 2
    if (code === 'ArrowLeft') this.keyInput2.left = down;
    if (code === 'ArrowRight') this.keyInput2.right = down;
    if (code === 'ArrowUp') this.keyInput2.jump = down;
    if (code === 'ArrowDown') this.keyInput2.block = down;
    if (code === 'KeyJ' || code === 'Numpad1') this.keyInput2.attack = down;
    if (code === 'KeyK' || code === 'Numpad2') this.keyInput2.skill1 = down;
    if (code === 'KeyL' || code === 'Numpad3') this.keyInput2.skill2 = down;
    if (code === 'KeyU' || code === 'Numpad0') this.keyInput2.ult = down;
  }

  private mergeInput(kb: InputState, touch: InputState): InputState {
    return {
      left: kb.left || touch.left,
      right: kb.right || touch.right,
      jump: kb.jump || touch.jump,
      block: kb.block || touch.block,
      attack: kb.attack || touch.attack,
      skill1: kb.skill1 || touch.skill1,
      skill2: kb.skill2 || touch.skill2,
      ult: kb.ult || touch.ult,
    };
  }

  private updateGuestNetworkLoop(dt: number) {
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    this.netSendAccum += dt;
    const merged = this.mergeInput(this.keyInput2, this.touchInput2);
    const sig = `${merged.left?1:0}${merged.right?1:0}${merged.jump?1:0}${merged.block?1:0}${merged.attack?1:0}${merged.skill1?1:0}${merged.skill2?1:0}${merged.ult?1:0}`;
    if (sig !== this.lastGuestInputSig || this.guestPendingPulses.length > 0 || this.netSendAccum >= 0.16) {
      this.lastGuestInputSig = sig;
      this.netSendAccum = 0;
      const pulses = this.guestPendingPulses.splice(0);
      this.callbacks.onGuestInput?.(pulses.length > 0 ? { ...merged, pulses } : merged);
    }
  }

  private playSfx(kind: Parameters<typeof sound.play>[0]) {
    sound.play(kind);
    if (this.onlineRole === 'host') {
      this.pendingSfxForGuest.push(kind);
    }
  }

  private update(dt: number) {
    this.stageDyn.time += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.ultCutInTimer > 0) {
      this.ultCutInTimer -= dt;
      if (this.ultCutInTimer <= 0) this.ultCutIn = null;
      this.emitHud();
      this.maybeSendHostSnapshot(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.maybeSendHostSnapshot(dt);
      return;
    }

    if (this.stageAlertTimer > 0) {
      this.stageAlertTimer -= dt;
      if (this.stageAlertTimer <= 0) this.stageAlert = null;
    }

    if (this.roundPhase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0.45 && this.bannerText !== 'FIGHT!') {
        this.bannerText = 'FIGHT!';
        this.bannerSubtext = null;
        this.playSfx('ult');
      }
      if (this.phaseTimer <= 0) {
        this.roundPhase = 'fight';
        this.bannerText = null;
        this.bannerSubtext = null;
      }
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      this.tickHudAndNetwork(dt);
      return;
    }

    if (this.roundPhase === 'ko') {
      this.phaseTimer -= dt;
      this.updateParticlesAndPopups(dt);
      this.updateFighterPhysicsOnly(this.p1, dt);
      this.updateFighterPhysicsOnly(this.p2, dt);
      if (this.phaseTimer <= 0) {
        if (this.p1.roundsWon >= MAX_ROUNDS_TO_WIN) {
          this.roundPhase = 'match_over';
          this.matchWinner = 1;
          this.bannerText = `${this.p1.char.name.toUpperCase()} WINS!`;
          this.bannerSubtext = 'PLAYER 1 VICTORIOUS';
          this.emitHud();
        } else if (this.p2.roundsWon >= MAX_ROUNDS_TO_WIN) {
          this.roundPhase = 'match_over';
          this.matchWinner = 2;
          this.bannerText = `${this.p2.char.name.toUpperCase()} WINS!`;
          this.bannerSubtext = this.mode === 'ai' ? 'AI VICTORIOUS' : 'PLAYER 2 VICTORIOUS';
          this.emitHud();
        } else {
          this.startRound(this.round + 1);
        }
      }
      this.tickHudAndNetwork(dt);
      return;
    }

    if (this.roundPhase === 'match_over') {
      this.updateParticlesAndPopups(dt);
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      this.maybeSendHostSnapshot(dt);
      return;
    }

    // Active Fight Phase
    if (this.mode !== 'trial') {
      this.roundTimer = Math.max(0, this.roundTimer - dt);
      if (this.roundTimer <= 0) {
        const winner: 1 | 2 =
          this.p1.hp / this.p1.maxHp >= this.p2.hp / this.p2.maxHp ? 1 : 2;
        this.triggerRoundEnd(winner, 'TIME UP!');
        return;
      }
    }

    const in1 = this.mergeInput(this.keyInput1, this.touchInput1);
    let in2: InputState;
    if (this.mode === 'trial') {
      in2 = createEmptyInput();
    } else if (this.mode === 'ai') {
      in2 = this.computeAiInput(this.p2, this.p1, dt);
    } else if (this.mode === 'online' && this.onlineRole === 'host') {
      in2 = { ...this.remoteGuestInput };
      if (this.hostPendingRemotePulses.length > 0) {
        const pulses = this.hostPendingRemotePulses.splice(0);
        for (const p of pulses) {
          in2[p] = true;
        }
      }
    } else {
      in2 = this.mergeInput(this.keyInput2, this.touchInput2);
    }

    // Track Trial movement/jump/block steps
    if (this.mode === 'trial') {
      if (in1.left || in1.right) this.trialProgress.moved = true;
      if (in1.jump) this.trialProgress.jumped = true;
      if (in1.block) this.trialProgress.blocked = true;
      // Auto-heal training dummy so player never runs out of target
      if (this.p2.hp < this.p2.maxHp) {
        this.p2.dummyHealTimer += dt;
        if (this.p2.dummyHealTimer >= 2.2 || this.p2.hp < this.p2.maxHp * 0.25) {
          this.p2.hp = this.p2.maxHp;
          this.p2.dummyHealTimer = 0;
          this.addPopup(this.p2.x, this.p2.y - 120, 'DUMMY RESET', '#4ADE80', 0.9);
        }
      }
      // Once skills done, auto-charge P1 Ult so they can test Ultimate right away!
      if (
        this.trialProgress.usedSkill1 &&
        this.trialProgress.usedSkill2 &&
        !this.trialProgress.usedUlt &&
        this.p1.energy < 100
      ) {
        this.p1.energy = 100;
        this.stageAlert = 'ULTIMATE PENUH! TEKAN TOMBOL ULT (R) UNTUK MENCOBA!';
        this.stageAlertTimer = 3.5;
      }
      this.checkTrialCompletion();
    }

    this.updateFighter(this.p1, this.p2, in1, this.prevJump1, dt);
    this.updateFighter(this.p2, this.p1, in2, this.prevJump2, dt);
    this.prevJump1 = in1.jump;
    this.prevJump2 = in2.jump;

    if (this.p1.action !== 'skill' && this.p1.action !== 'ult') {
      if (Math.abs(this.p2.x - this.p1.x) > 12 && !in1.left && !in1.right) {
        this.p1.facing = this.p2.x >= this.p1.x ? 1 : -1;
      }
    }
    if (this.p2.action !== 'skill' && this.p2.action !== 'ult') {
      if (Math.abs(this.p1.x - this.p2.x) > 12 && !in2.left && !in2.right) {
        this.p2.facing = this.p1.x >= this.p2.x ? 1 : -1;
      }
    }

    this.updateStageGimmicks(dt);
    this.updatePendingMeteors(dt);
    this.updateProjectiles(dt);
    this.updateParticlesAndPopups(dt);

    // Check KO (disabled in trial mode)
    if (this.mode !== 'trial') {
      if (this.p1.hp <= 0) {
        this.p1.hp = 0;
        this.p1.action = 'ko';
        this.triggerRoundEnd(2, 'K.O.!');
      } else if (this.p2.hp <= 0) {
        this.p2.hp = 0;
        this.p2.action = 'ko';
        this.triggerRoundEnd(1, 'K.O.!');
      }
    } else {
      if (this.p2.hp <= 1) this.p2.hp = this.p2.maxHp;
      if (this.p1.hp <= 1) this.p1.hp = this.p1.maxHp;
    }

    this.tickHudAndNetwork(dt);
  }

  private checkTrialCompletion() {
    const tp = this.trialProgress;
    if (
      !tp.completed &&
      tp.moved &&
      tp.jumped &&
      tp.blocked &&
      tp.attackHits >= 3 &&
      tp.usedSkill1 &&
      tp.usedSkill2 &&
      tp.usedUlt
    ) {
      tp.completed = true;
      this.stageAlert = 'LATIHAN SELESAI! KAMU SUDAH SIAP BERTARUNG 1V1!';
      this.stageAlertTimer = 6;
      this.playSfx('bell');
    }
  }

  private tickHudAndNetwork(dt: number) {
    this.hudAccum += dt;
    if (this.hudAccum >= 0.05) {
      this.hudAccum = 0;
      this.emitHud();
    }
    this.maybeSendHostSnapshot(dt);
  }

  private maybeSendHostSnapshot(dt: number) {
    if (this.onlineRole !== 'host' || !this.callbacks.onHostSnapshot) return;
    this.netSendAccum += dt;
    if (this.netSendAccum < 0.048) return; // ~21Hz smooth & 4G-friendly state stream
    this.netSendAccum = 0;

    const snap: NetFrameSnapshot = {
      t: this.stageDyn.time,
      p1: this.packFighter(this.p1),
      p2: this.packFighter(this.p2),
      projectiles: this.projectiles.map((p) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
        r: p.radius,
        c: p.color,
        sc: p.secondaryColor,
        spin: Boolean(p.boomerang),
      })),
      beams: this.beams.map((b) => ({
        x1: Math.round(b.x1),
        y1: Math.round(b.y1),
        x2: Math.round(b.x2),
        y2: Math.round(b.y2),
        w: b.width,
        c: b.color,
        sc: b.secondaryColor,
        a: Number(Math.max(0, b.life / b.maxLife).toFixed(2)),
      })),
      rings: this.rings.map((r) => ({
        x: Math.round(r.x),
        y: Math.round(r.y),
        r: Math.round(r.radius),
        c: r.color,
        sc: r.secondaryColor,
        a: Number(Math.max(0, r.life / r.maxLife).toFixed(2)),
      })),
      popups: this.popups.map((p) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
        text: p.text,
        c: p.color,
        s: p.scale,
        a: Number(Math.min(1, (p.life / p.maxLife) * 1.4).toFixed(2)),
      })),
      stageDyn: {
        time: this.stageDyn.time,
        arcCore: this.stageDyn.arcCore ? { ...this.stageDyn.arcCore } : null,
        sentinelLaser: { ...this.stageDyn.sentinelLaser },
      },
      hud: this.buildHudState(),
      sfxQueue: this.pendingSfxForGuest.splice(0),
      shake: this.shakeTime > 0 ? Math.round(this.shakeIntensity) : 0,
    };

    this.callbacks.onHostSnapshot(snap);
  }

  private packFighter(f: FighterEntity): NetFighterSnapshot {
    return {
      x: Math.round(f.x),
      y: Math.round(f.y),
      vx: Math.round(f.vx),
      vy: Math.round(f.vy),
      facing: f.facing,
      onGround: f.onGround,
      blocking: f.blocking,
      action: f.action,
      actionTimer: Number(f.actionTimer.toFixed(2)),
      animTime: Number(f.animTime.toFixed(2)),
      hitFlash: Number(f.hitFlash.toFixed(2)),
      hp: Math.ceil(f.hp),
      maxHp: f.maxHp,
      energy: Math.floor(f.energy),
      skill1Cd: Number(f.skill1Cd.toFixed(1)),
      skill2Cd: Number(f.skill2Cd.toFixed(1)),
      comboCount: f.comboCount,
      roundsWon: f.roundsWon,
      statuses: Array.from(f.statuses.keys()),
    };
  }

  private triggerRoundEnd(winner: 1 | 2, headline: string) {
    if (this.roundPhase !== 'fight') return;
    this.roundPhase = 'ko';
    this.phaseTimer = 2.4;
    if (winner === 1) this.p1.roundsWon += 1;
    else this.p2.roundsWon += 1;

    this.bannerText = headline;
    const winChar = winner === 1 ? this.p1.char.name : this.p2.char.name;
    this.bannerSubtext = `P${winner} ${winChar.toUpperCase()} TAKES THE ROUND!`;
    this.playSfx('ko');
    this.addShake(16, 0.45);
    this.emitHud();
  }

  private updateFighterPhysicsOnly(f: FighterEntity, dt: number) {
    f.animTime += dt;
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= 0.88;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.onGround = true;
    }
    f.x = Math.max(44, Math.min(ARENA_WIDTH - 44, f.x));
  }

  private updateFighter(
    f: FighterEntity,
    opp: FighterEntity,
    input: InputState,
    prevJump: boolean,
    dt: number
  ) {
    f.animTime += dt;
    f.attackCooldown = Math.max(0, f.attackCooldown - dt);
    f.skill1Cd = Math.max(0, f.skill1Cd - dt);
    f.skill2Cd = Math.max(0, f.skill2Cd - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);

    f.energy = Math.min(100, f.energy + dt * (this.mode === 'trial' ? 6 : 2.8));

    if (f.char.passive.effect === 'regen' && f.hp > 0 && f.hp < f.maxHp) {
      f.hp = Math.min(f.maxHp, f.hp + dt * 11);
    }

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboCount = 0;
    }

    for (const [type, inst] of f.statuses.entries()) {
      inst.remaining -= dt;
      if (type === 'burn') {
        inst.tickAccum += dt;
        if (inst.tickAccum >= 0.45) {
          inst.tickAccum = 0;
          f.hp = Math.max(1, f.hp - inst.value);
          this.spawnParticles(f.x, f.y - 50, '#F97316', 4);
        }
      } else if (type === 'regen') {
        inst.tickAccum += dt;
        if (inst.tickAccum >= 0.35) {
          inst.tickAccum = 0;
          f.hp = Math.min(f.maxHp, f.hp + inst.value);
          this.spawnParticles(f.x, f.y - 55, '#4ADE80', 4);
        }
      }
      if (inst.remaining <= 0) f.statuses.delete(type);
    }

    const stunned = f.statuses.has('stun');
    const slowed = f.statuses.has('slow');
    const speedMult = slowed ? 0.56 : 1;

    if (f.actionTimer > 0) {
      f.actionTimer -= dt;
      if (f.dashDamagePending) {
        this.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          color: f.dashDamagePending.ability.color,
          life: 0.22,
          maxLife: 0.22,
        });
        if (!f.dashDamagePending.hitDone) {
          const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
          if (dist < 104) {
            f.dashDamagePending.hitDone = true;
            this.applyHit(f, opp, f.dashDamagePending.ability);
          }
        }
      }
      if (f.actionTimer <= 0) {
        f.action = f.onGround ? 'idle' : 'jump';
        f.dashDamagePending = null;
        f.meleeHitDealt = false;
      }
    }

    const canAct = !stunned && f.action !== 'hit' && f.action !== 'ko';
    const busyCasting = f.action === 'attack' || f.action === 'skill' || f.action === 'ult';

    f.blocking = canAct && !busyCasting && input.block;

    if (canAct && !f.blocking && !busyCasting) {
      const moveSpeed = f.char.stats.speed * speedMult;
      if (input.left && !input.right) {
        f.vx = -moveSpeed;
        f.facing = -1;
        if (f.onGround) f.action = 'run';
      } else if (input.right && !input.left) {
        f.vx = moveSpeed;
        f.facing = 1;
        if (f.onGround) f.action = 'run';
      } else {
        f.vx *= 0.72;
        if (Math.abs(f.vx) < 10) f.vx = 0;
        if (f.onGround) f.action = 'idle';
      }

      const jumpPressedNow = input.jump && !prevJump;
      if (jumpPressedNow && f.jumpsLeft > 0) {
        f.vy = JUMP_FORCE;
        f.onGround = false;
        f.jumpsLeft -= 1;
        f.action = 'jump';
        this.playSfx('jump');
        this.spawnParticles(f.x, f.y, f.char.visuals.glow, 7);
      }

      if (charCanHover(f, input)) {
        f.vy = Math.max(f.vy - 1850 * dt, -260);
        if (Math.random() < 0.35) {
          this.spawnParticles(f.x, f.y - 6, f.char.visuals.glow, 1);
        }
      }
    } else if (f.blocking) {
      f.vx *= 0.7;
    } else if (f.action === 'hit' || stunned) {
      f.vx *= 0.92;
    }

    if (canAct && !busyCasting && !f.blocking) {
      if (input.ult && f.energy >= 100) {
        this.castUltimate(f, opp);
      } else if (input.skill2 && f.skill2Cd <= 0) {
        this.castAbility(f, opp, f.char.skill2, 2);
      } else if (input.skill1 && f.skill1Cd <= 0) {
        this.castAbility(f, opp, f.char.skill1, 1);
      } else if (input.attack && f.attackCooldown <= 0) {
        this.performBasicAttack(f, opp);
      }
    }

    const prevY = f.y;
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    f.onGround = false;
    if (f.vy >= 0 && !input.block) {
      for (const plat of this.stage.platforms) {
        if (
          f.x >= plat.x - 16 &&
          f.x <= plat.x + plat.w + 16 &&
          prevY <= plat.y + 8 &&
          f.y >= plat.y
        ) {
          f.y = plat.y;
          if (plat.bouncy) {
            f.vy = BOUNCE_FORCE;
            f.jumpsLeft = 1;
            this.playSfx('jump');
            this.spawnParticles(f.x, plat.y, '#FACC15', 14);
            this.addPopup(f.x, plat.y - 25, 'BOOST!', '#FACC15', 0.9);
          } else {
            f.vy = 0;
            f.onGround = true;
            f.jumpsLeft = 2;
          }
          break;
        }
      }
    }

    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.onGround = true;
      f.jumpsLeft = 2;
    }

    if (f.x < 44) {
      f.x = 44;
      if (f.action === 'hit') f.vx = Math.abs(f.vx) * 0.4;
    } else if (f.x > ARENA_WIDTH - 44) {
      f.x = ARENA_WIDTH - 44;
      if (f.action === 'hit') f.vx = -Math.abs(f.vx) * 0.4;
    }
    if (f.y < 85) {
      f.y = 85;
      if (f.vy < 0) f.vy = 0;
    }
  }

  private performBasicAttack(f: FighterEntity, opp: FighterEntity) {
    f.action = 'attack';
    f.actionTimer = 0.24;
    f.attackCooldown = 0.3;
    f.vx = f.facing * 140;
    this.playSfx(f.char.meleeStyle.sfx);

    this.rings.push({
      x: f.x + f.facing * (f.char.meleeStyle.range * 0.55),
      y: f.y - 58,
      radius: 12,
      maxRadius: f.char.meleeStyle.range * 0.6,
      color: f.char.meleeStyle.color,
      secondaryColor: '#FFFFFF',
      life: 0.16,
      maxLife: 0.16,
    });

    const dx = (opp.x - f.x) * f.facing;
    const dy = Math.abs(opp.y - f.y);
    if (dx >= -20 && dx <= f.char.meleeStyle.range + 30 && dy <= 100) {
      if (this.mode === 'trial' && f.playerNum === 1) {
        this.trialProgress.attackHits += 1;
      }
      const nextCombo = f.comboCount + 1;
      const isCrit = f.char.passive.effect === 'crit_combo' && nextCombo % 3 === 0;
      const dmg = Math.round(
        f.char.meleeStyle.damage * (isCrit ? 1.35 : 1 + Math.min(nextCombo, 5) * 0.05)
      );

      this.applyRawDamage(
        f,
        opp,
        dmg,
        isCrit ? 340 : 190,
        f.char.meleeStyle.color,
        isCrit ? `CRIT! ${f.char.meleeStyle.onomatopoeia}` : f.char.meleeStyle.onomatopoeia,
        isCrit ? 0.05 : 0.025
      );
    }
  }

  private castUltimate(f: FighterEntity, opp: FighterEntity) {
    f.energy = 0;
    if (this.mode === 'trial' && f.playerNum === 1) {
      this.trialProgress.usedUlt = true;
    }
    this.ultCutInTimer = 0.58;
    this.ultCutIn = {
      player: f.playerNum,
      characterId: f.char.id,
      characterName: f.char.name,
      ultName: f.char.ultimate.name,
      color: f.char.ultimate.color,
    };
    this.playSfx('ult');
    this.addShake(14, 0.35);
    this.castAbility(f, opp, f.char.ultimate, 'ult');
  }

  private castAbility(
    f: FighterEntity,
    opp: FighterEntity,
    ab: AbilityDef,
    slot: 1 | 2 | 'ult'
  ) {
    if (Math.abs(opp.x - f.x) > 10) {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    if (slot === 1) {
      f.skill1Cd = this.mode === 'trial' ? Math.min(1.8, ab.cooldown) : ab.cooldown;
      if (this.mode === 'trial' && f.playerNum === 1) this.trialProgress.usedSkill1 = true;
    }
    if (slot === 2) {
      f.skill2Cd = this.mode === 'trial' ? Math.min(2.2, ab.cooldown) : ab.cooldown;
      if (this.mode === 'trial' && f.playerNum === 1) this.trialProgress.usedSkill2 = true;
    }

    f.action = slot === 'ult' ? 'ult' : 'skill';
    f.actionTimer = slot === 'ult' ? 0.42 : 0.32;
    this.playSfx(ab.sfx);

    if (ab.selfStatus) {
      f.statuses.set(ab.selfStatus.type, {
        type: ab.selfStatus.type,
        remaining: ab.selfStatus.duration,
        value: ab.selfStatus.value ?? 0,
        tickAccum: 0,
      });
    }

    const originX = f.x + f.facing * 28;
    const originY = f.y - 60;

    switch (ab.kind) {
      case 'projectile':
      case 'multi_projectile': {
        const count = ab.projectileCount ?? 1;
        const speed = ab.projectileSpeed ?? 720;
        const radius = ab.projectileRadius ?? 14;
        for (let i = 0; i < count; i++) {
          const spreadAngle = count === 1 ? 0 : (i - (count - 1) / 2) * 0.11;
          this.projectiles.push({
            id: this.nextProjId++,
            owner: f.playerNum,
            x: originX + f.facing * i * 10,
            y: originY + (i - (count - 1) / 2) * 8,
            vx: Math.cos(spreadAngle) * speed * f.facing,
            vy: Math.sin(spreadAngle) * speed,
            radius,
            damage: ab.damage,
            knockback: ab.knockback,
            color: ab.color,
            secondaryColor: ab.secondaryColor ?? '#FFFFFF',
            ability: ab,
            life: 0,
            maxLife: ab.range / speed + 0.15,
          });
        }
        this.spawnParticles(originX, originY, ab.color, 10);
        break;
      }

      case 'boomerang': {
        const speed = ab.projectileSpeed ?? 680;
        this.projectiles.push({
          id: this.nextProjId++,
          owner: f.playerNum,
          x: originX,
          y: originY,
          vx: speed * f.facing,
          vy: 0,
          radius: ab.projectileRadius ?? 17,
          damage: ab.damage,
          knockback: ab.knockback,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          ability: ab,
          life: 0,
          maxLife: 1.7,
          boomerang: true,
          returning: false,
        });
        break;
      }

      case 'snare_pull': {
        const speed = 940;
        this.projectiles.push({
          id: this.nextProjId++,
          owner: f.playerNum,
          x: originX,
          y: originY,
          vx: speed * f.facing,
          vy: 0,
          radius: 15,
          damage: ab.damage,
          knockback: ab.knockback,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          ability: ab,
          life: 0,
          maxLife: ab.range / speed + 0.1,
          snare: true,
        });
        break;
      }

      case 'beam': {
        const endX = Math.max(20, Math.min(ARENA_WIDTH - 20, originX + f.facing * ab.range));
        const beamH = slot === 'ult' ? 58 : 34;
        this.beams.push({
          owner: f.playerNum,
          x1: originX,
          y1: originY,
          x2: endX,
          y2: originY,
          width: beamH,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          life: 0.34,
          maxLife: 0.34,
        });
        this.addShake(slot === 'ult' ? 14 : 7, 0.25);

        const minX = Math.min(originX, endX);
        const maxX = Math.max(originX, endX);
        if (
          opp.x >= minX - 24 &&
          opp.x <= maxX + 24 &&
          Math.abs(opp.y - 54 - originY) <= beamH + 46
        ) {
          this.applyHit(f, opp, ab);
        }
        break;
      }

      case 'dash_strike': {
        const dashVel = slot === 'ult' ? 1050 : 840;
        f.vx = f.facing * dashVel;
        f.vy = -80;
        f.invulnTimer = 0.24;
        f.actionTimer = 0.34;
        f.dashDamagePending = { ability: ab, hitDone: false };
        this.spawnParticles(f.x, f.y - 50, ab.color, 18);
        break;
      }

      case 'teleport_strike': {
        this.spawnParticles(f.x, f.y - 55, ab.color, 20);
        this.rings.push({
          x: f.x,
          y: f.y - 55,
          radius: 10,
          maxRadius: 68,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          life: 0.26,
          maxLife: 0.26,
        });

        const behindX = Math.max(64, Math.min(ARENA_WIDTH - 64, opp.x - opp.facing * 72));
        f.x = behindX;
        f.y = opp.y;
        f.vx = 0;
        f.vy = 0;
        f.facing = opp.x >= f.x ? 1 : -1;
        f.invulnTimer = 0.28;

        this.spawnParticles(f.x, f.y - 55, ab.color, 22);
        this.rings.push({
          x: f.x,
          y: f.y - 55,
          radius: 12,
          maxRadius: 92,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          life: 0.28,
          maxLife: 0.28,
        });

        if (Math.hypot(opp.x - f.x, opp.y - f.y) <= ab.range) {
          this.applyHit(f, opp, ab);
        }
        break;
      }

      case 'aoe_slam':
      case 'shield_counter':
      case 'orbital_nova': {
        const radius = ab.range;
        this.rings.push({
          x: f.x,
          y: f.y - 50,
          radius: 18,
          maxRadius: radius,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          life: slot === 'ult' ? 0.5 : 0.34,
          maxLife: slot === 'ult' ? 0.5 : 0.34,
        });
        this.spawnParticles(f.x, f.y - 50, ab.color, slot === 'ult' ? 38 : 22);
        this.addShake(slot === 'ult' ? 16 : 9, 0.32);

        const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
        if (dist <= radius + 34) {
          this.applyHit(f, opp, ab);
        }
        break;
      }

      case 'heal_buff': {
        const instantHeal = Math.round(f.maxHp * 0.12);
        f.hp = Math.min(f.maxHp, f.hp + instantHeal);
        this.spawnParticles(f.x, f.y - 55, '#4ADE80', 22);
        this.rings.push({
          x: f.x,
          y: f.y - 55,
          radius: 12,
          maxRadius: 112,
          color: ab.color,
          secondaryColor: '#4ADE80',
          life: 0.4,
          maxLife: 0.4,
        });
        this.addPopup(f.x, f.y - 120, `${ab.onomatopoeia} +${instantHeal}`, '#4ADE80', 1.05);
        break;
      }

      case 'meteor_rain': {
        const count = 7;
        for (let i = 0; i < count; i++) {
          const targetX = Math.max(
            70,
            Math.min(ARENA_WIDTH - 70, opp.x + (i - 3) * 85 + (Math.random() - 0.5) * 40)
          );
          this.pendingMeteors.push({
            owner: f.playerNum,
            x: targetX,
            delay: i * 0.14,
            ability: {
              ...ab,
              damage: Math.round(ab.damage / 3.2),
            },
          });
        }
        this.addPopup(f.x, f.y - 125, ab.onomatopoeia, ab.color, 1.3);
        break;
      }
    }
  }

  private applyHit(attacker: FighterEntity, defender: FighterEntity, ab: AbilityDef) {
    this.applyRawDamage(
      attacker,
      defender,
      ab.damage,
      ab.knockback,
      ab.color,
      ab.onomatopoeia,
      ab.cooldown === 0 ? 0.08 : 0.045,
      ab.status
    );
  }

  private applyRawDamage(
    attacker: FighterEntity,
    defender: FighterEntity,
    baseDamage: number,
    knockback: number,
    color: string,
    onomatopoeia: string,
    hitstop: number,
    status?: AbilityDef['status']
  ) {
    if (defender.invulnTimer > 0 || defender.action === 'ko') return;

    if (
      defender.statuses.has('phase') ||
      (defender.char.passive.effect === 'phase_dodge' && Math.random() < 0.18)
    ) {
      this.addPopup(defender.x, defender.y - 115, 'PHASED!', '#E2E8F0', 0.95);
      this.playSfx('teleport');
      return;
    }

    let dmg = baseDamage;
    if (
      attacker.char.passive.effect === 'rage_low_hp' &&
      attacker.hp / attacker.maxHp < 0.42
    ) {
      dmg *= 1.35;
    }
    if (attacker.statuses.has('rage')) dmg *= 1.25;
    if (attacker.char.passive.effect === 'flight_boost' && !attacker.onGround) dmg *= 1.15;

    const defScale = 1 - (defender.char.stats.defense - 5) * 0.025;
    dmg *= defScale;

    const shielded = defender.statuses.has('shield');
    if (shielded) {
      dmg *= 0.25;
    } else if (defender.blocking) {
      const blockReduction = defender.char.passive.effect === 'shield_master' ? 0.12 : 0.25;
      dmg *= blockReduction;
      this.playSfx('block');
      this.spawnParticles(defender.x, defender.y - 58, '#60A5FA', 8);
      this.addPopup(defender.x, defender.y - 110, 'BLOCKED!', '#60A5FA', 0.85);
      defender.vx = (defender.x >= attacker.x ? 1 : -1) * Math.abs(knockback) * 0.35;
      defender.hp = Math.max(1, defender.hp - Math.round(dmg));
      defender.energy = Math.min(100, defender.energy + 6);
      return;
    }

    const finalDmg = Math.max(6, Math.round(dmg));
    defender.hp = Math.max(0, defender.hp - finalDmg);
    defender.dummyHealTimer = 0;
    defender.hitFlash = 0.16;
    defender.action = 'hit';
    defender.actionTimer = 0.22;

    const dir = defender.x >= attacker.x ? 1 : -1;
    if (knockback < 0) {
      defender.vx = -dir * Math.abs(knockback) * 1.4;
      defender.vy = -170;
    } else {
      defender.vx = dir * knockback;
      defender.vy = -Math.min(440, 150 + knockback * 0.35);
    }
    defender.onGround = false;

    if (status) {
      defender.statuses.set(status.type, {
        type: status.type,
        remaining: status.duration,
        value: status.value ?? 0,
        tickAccum: 0,
      });
    }

    attacker.comboCount += 1;
    attacker.comboResetTimer = 2.4;
    const atkEnergyMult = attacker.char.passive.effect === 'energy_gain' ? 1.25 : 1;
    attacker.energy = Math.min(100, attacker.energy + (7 + finalDmg * 0.08) * atkEnergyMult);

    const defEnergyMult = defender.char.passive.effect === 'kinetic_charge' ? 2.0 : 1;
    defender.energy = Math.min(100, defender.energy + (6 + finalDmg * 0.07) * defEnergyMult);

    this.playSfx('hit');
    this.hitstopTimer = hitstop;
    this.addShake(Math.min(14, 3 + finalDmg * 0.04), 0.18);
    this.spawnParticles(
      defender.x,
      defender.y - 58,
      color,
      Math.min(26, 8 + Math.floor(finalDmg / 14))
    );
    this.addPopup(
      defender.x + (Math.random() - 0.5) * 30,
      defender.y - 115,
      `${onomatopoeia} -${finalDmg}`,
      color,
      finalDmg >= 110 ? 1.25 : 0.98
    );
  }

  private updatePendingMeteors(dt: number) {
    for (let i = this.pendingMeteors.length - 1; i >= 0; i--) {
      const m = this.pendingMeteors[i];
      m.delay -= dt;
      if (m.delay <= 0) {
        this.projectiles.push({
          id: this.nextProjId++,
          owner: m.owner,
          x: m.x,
          y: -30,
          vx: 0,
          vy: 960,
          radius: 22,
          damage: m.ability.damage,
          knockback: 380,
          color: m.ability.color,
          secondaryColor: m.ability.secondaryColor ?? '#FFFFFF',
          ability: m.ability,
          life: 0,
          maxLife: 1.4,
          isMeteor: true,
        });
        this.pendingMeteors.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;

      const owner = p.owner === 1 ? this.p1 : this.p2;
      const target = p.owner === 1 ? this.p2 : this.p1;

      if (p.boomerang && !p.returning && p.life >= 0.48) p.returning = true;
      if (p.boomerang && p.returning) {
        const dx = owner.x - p.x;
        const dy = owner.y - 58 - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = p.ability.projectileSpeed ?? 680;
        p.vx = (dx / dist) * speed;
        p.vy = (dy / dist) * speed;
        if (dist < 36) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (Math.random() < 0.55) {
        this.particles.push({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          size: Math.max(3, p.radius * 0.45),
          color: p.color,
          life: 0.2,
          maxLife: 0.2,
        });
      }

      if (p.isMeteor && p.y >= GROUND_Y - 10) {
        this.rings.push({
          x: p.x,
          y: GROUND_Y - 12,
          radius: 10,
          maxRadius: 95,
          color: p.color,
          secondaryColor: p.secondaryColor,
          life: 0.28,
          maxLife: 0.28,
        });
        this.spawnParticles(p.x, GROUND_Y - 10, p.color, 14);
        this.playSfx('slam');
        if (Math.hypot(target.x - p.x, target.y - GROUND_Y) <= 98) {
          this.applyHit(owner, target, p.ability);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      const dist = Math.hypot(target.x - p.x, target.y - 56 - p.y);
      if (dist <= p.radius + 36) {
        if (p.boomerang) {
          if (!p.returning && !p.hitForward) {
            p.hitForward = true;
            this.applyHit(owner, target, p.ability);
          } else if (p.returning && !p.hitReturn) {
            p.hitReturn = true;
            this.applyHit(owner, target, p.ability);
          }
        } else {
          this.applyHit(owner, target, p.ability);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (
        p.life >= p.maxLife ||
        p.x < -60 ||
        p.x > ARENA_WIDTH + 60 ||
        p.y > ARENA_HEIGHT + 60
      ) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateStageGimmicks(dt: number) {
    if (this.stage.id === 'earth-616') {
      if (!this.stageDyn.arcCore?.active) {
        this.arcCoreRespawnTimer -= dt;
        if (this.arcCoreRespawnTimer <= 0) {
          this.stageDyn.arcCore = { active: true, x: ARENA_WIDTH / 2, y: 315 };
          this.stageAlert = 'STARK ARC CORE SPAWNED — CENTER PLATFORM!';
          this.stageAlertTimer = 3.0;
          this.playSfx('pickup');
        }
      } else {
        const core = this.stageDyn.arcCore;
        for (const f of [this.p1, this.p2]) {
          if (Math.hypot(f.x - core.x, f.y - 50 - core.y) < 56) {
            f.energy = Math.min(100, f.energy + 30);
            f.hp = Math.min(f.maxHp, f.hp + 70);
            this.stageDyn.arcCore = null;
            this.arcCoreRespawnTimer = 14;
            this.playSfx('pickup');
            this.spawnParticles(core.x, core.y, '#38BDF8', 22);
            this.addPopup(f.x, f.y - 120, 'ARC CORE! +30% ULT', '#38BDF8', 1.1);
            break;
          }
        }
      }
    }

    if (this.stage.id === 'earth-10005' && this.mode !== 'trial') {
      const sl = this.stageDyn.sentinelLaser;
      sl.timer -= dt;
      if (sl.phase === 'idle' && sl.timer <= 0) {
        sl.phase = 'warning';
        sl.timer = 1.9;
        this.stageAlert = 'WARNING: SENTINEL LASER SWEEP — LOMPAT KE PLATFORM!';
        this.stageAlertTimer = 2.2;
        this.playSfx('zap');
      } else if (sl.phase === 'warning' && sl.timer <= 0) {
        sl.phase = 'firing';
        sl.timer = 0.85;
        this.playSfx('beam');
        this.addShake(10, 0.5);
      } else if (sl.phase === 'firing') {
        for (const f of [this.p1, this.p2]) {
          if (f.y >= GROUND_Y - 40 && f.invulnTimer <= 0 && !f.statuses.has('phase')) {
            f.hp = Math.max(1, f.hp - 65);
            f.vy = -420;
            f.invulnTimer = 0.8;
            f.hitFlash = 0.2;
            this.addPopup(f.x, f.y - 105, 'SENTINEL HIT! -65', '#EF4444', 1.0);
            this.spawnParticles(f.x, f.y - 30, '#EF4444', 12);
          }
        }
        if (sl.timer <= 0) {
          sl.phase = 'idle';
          sl.timer = 13;
        }
      }
    }
  }

  private updateParticlesAndPopups(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      r.radius = r.maxRadius * (1 - r.life / r.maxLife);
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  private computeAiInput(ai: FighterEntity, player: FighterEntity, dt: number): InputState {
    const out = createEmptyInput();
    ai.aiDecisionTimer -= dt;
    const dx = player.x - ai.x;
    const dist = Math.abs(dx);

    if (
      this.stage.id === 'earth-10005' &&
      this.stageDyn.sentinelLaser.phase !== 'idle' &&
      ai.y > GROUND_Y - 80
    ) {
      out.jump = true;
    }

    const incomingProj = this.projectiles.find(
      (p) => p.owner === 1 && Math.abs(p.x - ai.x) < 170 && Math.abs(p.y - (ai.y - 55)) < 75
    );
    if (incomingProj && Math.random() < 0.45) {
      out.block = true;
      return out;
    }

    if (this.stageDyn.arcCore?.active && Math.abs(this.stageDyn.arcCore.x - ai.x) < 280) {
      const cdx = this.stageDyn.arcCore.x - ai.x;
      if (cdx < -18) out.left = true;
      else if (cdx > 18) out.right = true;
      if (ai.y > this.stageDyn.arcCore.y + 40 && Math.random() < 0.08) out.jump = true;
    } else {
      if (dist > 110) {
        if (dx < 0) out.left = true;
        else out.right = true;
      } else if (ai.aiDecisionTimer <= 0) {
        ai.aiDecisionTimer = 0.35 + Math.random() * 0.4;
        const r = Math.random();
        ai.aiStrafeDir = r < 0.35 ? -1 : r < 0.7 ? 1 : 0;
      }

      if (dist <= 110 && ai.aiStrafeDir !== 0) {
        if (ai.aiStrafeDir < 0) out.left = true;
        else out.right = true;
      }
      if (player.y < ai.y - 90 && Math.random() < 0.05) out.jump = true;
    }

    if (ai.energy >= 100 && dist < 440 && Math.random() < 0.08) {
      out.ult = true;
    } else if (
      ai.skill2Cd <= 0 &&
      dist < Math.max(240, ai.char.skill2.range * 0.75) &&
      Math.random() < 0.05
    ) {
      out.skill2 = true;
    } else if (
      ai.skill1Cd <= 0 &&
      dist < Math.max(260, ai.char.skill1.range * 0.8) &&
      Math.random() < 0.065
    ) {
      out.skill1 = true;
    } else if (dist <= ai.char.meleeStyle.range + 22 && Math.random() < 0.14) {
      out.attack = true;
    }

    return out;
  }

  private spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 320;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 6,
        color,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
        gravity: 480,
      });
    }
  }

  private addPopup(x: number, y: number, text: string, color: string, scale = 1) {
    this.popups.push({
      x,
      y,
      vy: -55,
      text,
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private addShake(intensity: number, duration: number) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private buildHudState(): BattleHudState {
    return {
      p1: this.snapshotFighter(this.p1),
      p2: this.snapshotFighter(this.p2),
      timer: Math.ceil(this.roundTimer),
      round: this.round,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      ultCutIn: this.ultCutIn,
      matchWinner: this.matchWinner,
      stageAlert: this.stageAlert,
      trial: this.mode === 'trial' ? { ...this.trialProgress } : undefined,
    };
  }

  private emitHud() {
    this.callbacks.onHudUpdate(this.buildHudState());
  }

  private snapshotFighter(f: FighterEntity) {
    return {
      hp: Math.ceil(f.hp),
      maxHp: f.maxHp,
      energy: Math.floor(f.energy),
      skill1Cd: Number(f.skill1Cd.toFixed(1)),
      skill1MaxCd: f.char.skill1.cooldown,
      skill2Cd: Number(f.skill2Cd.toFixed(1)),
      skill2MaxCd: f.char.skill2.cooldown,
      combo: f.comboCount,
      blocking: f.blocking,
      statuses: Array.from(f.statuses.keys()),
      roundsWon: f.roundsWon,
    };
  }

  private renderGuestMirror() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const snap = this.guestMirrorSnapshot;
    if (!snap) {
      drawStageBackground(ctx, this.stage, this.stageDyn);
      drawFighter(ctx, this.p1Char, {
        ...this.p1,
        statuses: new Set(),
      });
      drawFighter(ctx, this.p2Char, {
        ...this.p2,
        statuses: new Set(),
      });
      return;
    }

    ctx.save();
    if (this.shakeTime > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.25);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawStageBackground(ctx, this.stage, snap.stageDyn);

    for (const r of snap.rings) {
      ctx.save();
      ctx.globalAlpha = r.a;
      ctx.strokeStyle = r.c;
      ctx.lineWidth = 6 * r.a + 2;
      ctx.shadowColor = r.c;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawFighter(ctx, this.p1Char, {
      ...snap.p1,
      playerNum: 1,
      statuses: new Set(snap.p1.statuses),
    });
    drawFighter(ctx, this.p2Char, {
      ...snap.p2,
      playerNum: 2,
      statuses: new Set(snap.p2.statuses),
    });

    for (const b of snap.beams) {
      ctx.save();
      ctx.globalAlpha = b.a;
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.c;
      ctx.shadowColor = b.c;
      ctx.shadowBlur = 22;
      ctx.lineWidth = b.w;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = b.sc;
      ctx.lineWidth = b.w * 0.42;
      ctx.stroke();
      ctx.restore();
    }

    for (const p of snap.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(snap.t * (p.spin ? 18 : 6));
      ctx.fillStyle = p.c;
      ctx.shadowColor = p.c;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.sc;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pop of snap.popups) {
      ctx.save();
      ctx.globalAlpha = pop.a;
      ctx.translate(pop.x, pop.y);
      ctx.rotate(-0.08);
      ctx.font = `italic 800 ${Math.round(22 * pop.s)}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#020617';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.c;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  private render() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();

    if (this.shakeTime > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.35);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Stage background
    drawStageBackground(ctx, this.stage, this.stageDyn);

    // 2. Motion-blur dash afterimages
    for (const img of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (img.life / img.maxLife) * 0.35;
      ctx.fillStyle = img.color;
      ctx.beginPath();
      ctx.ellipse(img.x, img.y - 60, 26, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Shockwave rings
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 6 * alpha + 2;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = r.secondaryColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. HD Fighters
    for (const f of [this.p1, this.p2]) {
      drawFighter(ctx, f.char, {
        x: f.x,
        y: f.y,
        vx: f.vx,
        vy: f.vy,
        facing: f.facing,
        onGround: f.onGround,
        blocking: f.blocking,
        action: f.action,
        actionTimer: f.actionTimer,
        animTime: f.animTime,
        playerNum: f.playerNum,
        statuses: new Set(f.statuses.keys()),
        hitFlash: f.hitFlash,
      });
    }

    // 5. Beams
    for (const b of this.beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 22;
      ctx.lineWidth = b.width;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = b.secondaryColor;
      ctx.lineWidth = b.width * 0.42;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(this.stageDyn.time * (p.boomerang ? 18 : 6));
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.secondaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Comic Onomatopoeia Popups
    for (const pop of this.popups) {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pop.x, pop.y);
      ctx.rotate(-0.08);
      ctx.font = `italic bold ${Math.round(24 * pop.scale)}px "Bangers", "Anton", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#020617';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}

function charCanHover(f: FighterEntity, input: InputState): boolean {
  return f.char.canFly && !f.onGround && input.jump && f.vy > -120;
}
