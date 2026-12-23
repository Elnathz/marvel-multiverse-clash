import type {
  AbilityDef,
  BattleHudState,
  CharacterDef,
  GameMode,
  StageDef,
  StatusType,
} from '../types/game';
import { drawFighter } from './fighterArt';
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

interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  attack: boolean;
  skill1: boolean;
  skill2: boolean;
  ult: boolean;
}

interface StatusInstance {
  type: StatusType;
  remaining: number;
  value: number;
  tickAccum: number;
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
  energy: number; // 0..100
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
  targetY?: number;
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

export class FightingEngine {
  private ctx: CanvasRenderingContext2D;
  private p1Char: CharacterDef;
  private p2Char: CharacterDef;
  private stage: StageDef;
  private mode: GameMode;
  private onHudUpdate: (hud: BattleHudState) => void;

  private p1!: FighterEntity;
  private p2!: FighterEntity;

  private keyInput1: InputState = createEmptyInput();
  private keyInput2: InputState = createEmptyInput();
  private touchInput1: InputState = createEmptyInput();
  private touchInput2: InputState = createEmptyInput();
  private prevJump1 = false;
  private prevJump2 = false;

  private projectiles: Projectile[] = [];
  private beams: BeamEffect[] = [];
  private rings: RingEffect[] = [];
  private particles: Particle[] = [];
  private popups: ComicPopup[] = [];
  private pendingMeteors: PendingMeteor[] = [];
  private nextProjId = 1;

  private rafId: number | null = null;
  private lastTs = 0;
  private paused = false;
  private hudAccum = 0;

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
    onHudUpdate: (hud: BattleHudState) => void
  ) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;
    this.p1Char = p1Char;
    this.p2Char = p2Char;
    this.stage = stage;
    this.mode = mode;
    this.onHudUpdate = onHudUpdate;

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
      energy: 20, // start with slight energy so early exchanges build quickly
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
    };
  }

  public initMatch() {
    this.round = 1;
    this.matchWinner = null;
    this.p1 = this.createFighter(1, this.p1Char, 0);
    this.p2 = this.createFighter(2, this.p2Char, 0);
    this.startRound(1);
  }

  private startRound(roundNum: number) {
    this.round = roundNum;
    this.roundTimer = ROUND_TIME;
    this.roundPhase = 'intro';
    this.phaseTimer = 1.6;
    this.bannerText = roundNum === 3 ? 'FINAL ROUND' : `ROUND ${roundNum}`;
    this.bannerSubtext = `${this.stage.code} — ${this.stage.name.toUpperCase()}`;

    const r1 = this.p1?.roundsWon ?? 0;
    const r2 = this.p2?.roundsWon ?? 0;
    this.p1 = this.createFighter(1, this.p1Char, r1);
    this.p2 = this.createFighter(2, this.p2Char, r2);

    this.projectiles = [];
    this.beams = [];
    this.rings = [];
    this.particles = [];
    this.popups = [];
    this.pendingMeteors = [];
    this.stageDyn.arcCore = null;
    this.arcCoreRespawnTimer = 10;
    this.stageDyn.sentinelLaser = { phase: 'idle', timer: 11 };
    this.stageAlert = null;
    this.ultCutIn = null;
    this.ultCutInTimer = 0;

    sound.play('bell');
    this.emitHud();
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(rawDt, 0.05);

      if (!this.paused) {
        this.update(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(loop);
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
  }

  public clearAllInputs() {
    this.keyInput1 = createEmptyInput();
    this.keyInput2 = createEmptyInput();
    this.touchInput1 = createEmptyInput();
    this.touchInput2 = createEmptyInput();
  }

  private bindKeyboard() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    sound.unlock();
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }
    this.mapKey(e.code, true);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.mapKey(e.code, false);
  };

  private mapKey(code: string, down: boolean) {
    // Player 1
    if (code === 'KeyA') this.keyInput1.left = down;
    if (code === 'KeyD') this.keyInput1.right = down;
    if (code === 'KeyW') this.keyInput1.jump = down;
    if (code === 'KeyS') this.keyInput1.block = down;
    if (code === 'KeyF') this.keyInput1.attack = down;
    if (code === 'KeyG') this.keyInput1.skill1 = down;
    if (code === 'KeyH') this.keyInput1.skill2 = down;
    if (code === 'KeyR') this.keyInput1.ult = down;

    // Player 2 (Arrows + J/K/L/U OR Numpad 1/2/3/0)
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

  private update(dt: number) {
    this.stageDyn.time += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // Ultimate cinematic cut-in freeze
    if (this.ultCutInTimer > 0) {
      this.ultCutInTimer -= dt;
      if (this.ultCutInTimer <= 0) {
        this.ultCutIn = null;
      }
      this.emitHud();
      return;
    }

    // Hitstop micro-freeze on heavy hits
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.stageAlertTimer > 0) {
      this.stageAlertTimer -= dt;
      if (this.stageAlertTimer <= 0) this.stageAlert = null;
    }

    // Round phase flow
    if (this.roundPhase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0.45 && this.bannerText !== 'FIGHT!') {
        this.bannerText = 'FIGHT!';
        this.bannerSubtext = null;
        sound.play('ult');
      }
      if (this.phaseTimer <= 0) {
        this.roundPhase = 'fight';
        this.bannerText = null;
        this.bannerSubtext = null;
      }
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      this.hudAccum += dt;
      if (this.hudAccum >= 0.05) {
        this.hudAccum = 0;
        this.emitHud();
      }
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
      this.hudAccum += dt;
      if (this.hudAccum >= 0.05) {
        this.hudAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.roundPhase === 'match_over') {
      this.updateParticlesAndPopups(dt);
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      return;
    }

    // Active Fight Phase
    this.roundTimer = Math.max(0, this.roundTimer - dt);
    if (this.roundTimer <= 0) {
      const winner: 1 | 2 =
        this.p1.hp / this.p1.maxHp >= this.p2.hp / this.p2.maxHp ? 1 : 2;
      this.triggerRoundEnd(winner, 'TIME UP!');
      return;
    }

    const in1 = this.mergeInput(this.keyInput1, this.touchInput1);
    const in2 =
      this.mode === 'ai'
        ? this.computeAiInput(this.p2, this.p1, dt)
        : this.mergeInput(this.keyInput2, this.touchInput2);

    this.updateFighter(this.p1, this.p2, in1, this.prevJump1, dt);
    this.updateFighter(this.p2, this.p1, in2, this.prevJump2, dt);
    this.prevJump1 = in1.jump;
    this.prevJump2 = in2.jump;

    // Auto-face each other when idle/moving on ground if not mid-dash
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

    // Check KO
    if (this.p1.hp <= 0) {
      this.p1.hp = 0;
      this.p1.action = 'ko';
      this.triggerRoundEnd(2, 'K.O.!');
    } else if (this.p2.hp <= 0) {
      this.p2.hp = 0;
      this.p2.action = 'ko';
      this.triggerRoundEnd(1, 'K.O.!');
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.05) {
      this.hudAccum = 0;
      this.emitHud();
    }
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
    sound.play('ko');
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

    // Passive energy trickle
    f.energy = Math.min(100, f.energy + dt * 2.8);

    // Passive HP Regen (Wolverine, Groot, Nebula)
    if (f.char.passive.effect === 'regen' && f.hp > 0 && f.hp < f.maxHp) {
      f.hp = Math.min(f.maxHp, f.hp + dt * 11);
    }

    // Combo decay
    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboCount = 0;
    }

    // Status effects tick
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
      if (inst.remaining <= 0) {
        f.statuses.delete(type);
      }
    }

    const stunned = f.statuses.has('stun');
    const slowed = f.statuses.has('slow');
    const speedMult = slowed ? 0.56 : 1;

    // Action timer handling
    if (f.actionTimer > 0) {
      f.actionTimer -= dt;
      if (f.dashDamagePending && !f.dashDamagePending.hitDone) {
        const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
        if (dist < 96) {
          f.dashDamagePending.hitDone = true;
          this.applyHit(f, opp, f.dashDamagePending.ability);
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

    // Movement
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

      // Jump / Double Jump
      const jumpPressedNow = input.jump && !prevJump;
      if (jumpPressedNow && f.jumpsLeft > 0) {
        f.vy = JUMP_FORCE;
        f.onGround = false;
        f.jumpsLeft -= 1;
        f.action = 'jump';
        sound.play('jump');
        this.spawnParticles(f.x, f.y, f.char.visuals.glow, 7);
      }

      // Flight hover for flyers when holding Jump in midair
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

    // Combat actions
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

    // Physics integration
    const prevY = f.y;
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Platform collisions (landing from above unless holding block to drop)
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
            sound.play('jump');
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

    // Ground collision
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.onGround = true;
      f.jumpsLeft = 2;
    }

    // Arena boundary clamp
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
    sound.play(f.char.meleeStyle.sfx);

    // Visual slash arc ring
    this.rings.push({
      x: f.x + f.facing * (f.char.meleeStyle.range * 0.55),
      y: f.y - 52,
      radius: 12,
      maxRadius: f.char.meleeStyle.range * 0.55,
      color: f.char.meleeStyle.color,
      secondaryColor: '#FFFFFF',
      life: 0.16,
      maxLife: 0.16,
    });

    const dx = (opp.x - f.x) * f.facing;
    const dy = Math.abs(opp.y - f.y);
    if (dx >= -20 && dx <= f.char.meleeStyle.range + 26 && dy <= 95) {
      const nextCombo = f.comboCount + 1;
      const isCrit =
        f.char.passive.effect === 'crit_combo' && nextCombo % 3 === 0;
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
    this.ultCutInTimer = 0.58;
    this.ultCutIn = {
      player: f.playerNum,
      characterId: f.char.id,
      characterName: f.char.name,
      ultName: f.char.ultimate.name,
      color: f.char.ultimate.color,
    };
    sound.play('ult');
    this.addShake(14, 0.35);
    this.castAbility(f, opp, f.char.ultimate, 'ult');
  }

  private castAbility(
    f: FighterEntity,
    opp: FighterEntity,
    ab: AbilityDef,
    slot: 1 | 2 | 'ult'
  ) {
    // Face opponent on cast
    if (Math.abs(opp.x - f.x) > 10) {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    if (slot === 1) f.skill1Cd = ab.cooldown;
    if (slot === 2) f.skill2Cd = ab.cooldown;

    f.action = slot === 'ult' ? 'ult' : 'skill';
    f.actionTimer = slot === 'ult' ? 0.42 : 0.32;
    sound.play(ab.sfx);

    if (ab.selfStatus) {
      f.statuses.set(ab.selfStatus.type, {
        type: ab.selfStatus.type,
        remaining: ab.selfStatus.duration,
        value: ab.selfStatus.value ?? 0,
        tickAccum: 0,
      });
    }

    const originX = f.x + f.facing * 26;
    const originY = f.y - 54;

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

        // Check beam collision against opponent
        const minX = Math.min(originX, endX);
        const maxX = Math.max(originX, endX);
        if (
          opp.x >= minX - 24 &&
          opp.x <= maxX + 24 &&
          Math.abs(opp.y - 50 - originY) <= beamH + 42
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
        this.spawnParticles(f.x, f.y - 45, ab.color, 18);
        break;
      }

      case 'teleport_strike': {
        this.spawnParticles(f.x, f.y - 50, ab.color, 20);
        this.rings.push({
          x: f.x,
          y: f.y - 50,
          radius: 10,
          maxRadius: 65,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          life: 0.26,
          maxLife: 0.26,
        });

        const behindX = Math.max(
          64,
          Math.min(ARENA_WIDTH - 64, opp.x - opp.facing * 72)
        );
        f.x = behindX;
        f.y = opp.y;
        f.vx = 0;
        f.vy = 0;
        f.facing = opp.x >= f.x ? 1 : -1;
        f.invulnTimer = 0.28;

        this.spawnParticles(f.x, f.y - 50, ab.color, 22);
        this.rings.push({
          x: f.x,
          y: f.y - 50,
          radius: 12,
          maxRadius: 90,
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
          y: f.y - 45,
          radius: 18,
          maxRadius: radius,
          color: ab.color,
          secondaryColor: ab.secondaryColor ?? '#FFFFFF',
          life: slot === 'ult' ? 0.5 : 0.34,
          maxLife: slot === 'ult' ? 0.5 : 0.34,
        });
        this.spawnParticles(f.x, f.y - 45, ab.color, slot === 'ult' ? 38 : 22);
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
        this.spawnParticles(f.x, f.y - 50, '#4ADE80', 22);
        this.rings.push({
          x: f.x,
          y: f.y - 50,
          radius: 12,
          maxRadius: 110,
          color: ab.color,
          secondaryColor: '#4ADE80',
          life: 0.4,
          maxLife: 0.4,
        });
        this.addPopup(f.x, f.y - 110, `${ab.onomatopoeia} +${instantHeal}`, '#4ADE80', 1.05);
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
        this.addPopup(f.x, f.y - 115, ab.onomatopoeia, ab.color, 1.3);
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

    // Phase status / Phase Dodge passive
    if (
      defender.statuses.has('phase') ||
      (defender.char.passive.effect === 'phase_dodge' && Math.random() < 0.18)
    ) {
      this.addPopup(defender.x, defender.y - 105, 'PHASED!', '#E2E8F0', 0.95);
      sound.play('teleport');
      return;
    }

    // Attacker passive & rage modifiers
    let dmg = baseDamage;
    if (
      attacker.char.passive.effect === 'rage_low_hp' &&
      attacker.hp / attacker.maxHp < 0.42
    ) {
      dmg *= 1.35;
    }
    if (attacker.statuses.has('rage')) {
      dmg *= 1.25;
    }
    if (attacker.char.passive.effect === 'flight_boost' && !attacker.onGround) {
      dmg *= 1.15;
    }

    // Defender defense rating reduction (small, fair scaling)
    const defScale = 1 - (defender.char.stats.defense - 5) * 0.025;
    dmg *= defScale;

    // Shield status or active Blocking
    const shielded = defender.statuses.has('shield');
    if (shielded) {
      dmg *= 0.25;
    } else if (defender.blocking) {
      const blockReduction =
        defender.char.passive.effect === 'shield_master' ? 0.12 : 0.25;
      dmg *= blockReduction;
      sound.play('block');
      this.spawnParticles(defender.x, defender.y - 52, '#60A5FA', 8);
      this.addPopup(defender.x, defender.y - 100, 'BLOCKED!', '#60A5FA', 0.85);
      defender.vx = (defender.x >= attacker.x ? 1 : -1) * Math.abs(knockback) * 0.35;
      defender.hp = Math.max(1, defender.hp - Math.round(dmg));
      defender.energy = Math.min(100, defender.energy + 6);
      return;
    }

    const finalDmg = Math.max(6, Math.round(dmg));
    defender.hp = Math.max(0, defender.hp - finalDmg);
    defender.hitFlash = 0.16;
    defender.action = 'hit';
    defender.actionTimer = 0.22;

    // Knockback (negative knockback = pull toward attacker!)
    const dir = defender.x >= attacker.x ? 1 : -1;
    if (knockback < 0) {
      defender.vx = -dir * Math.abs(knockback) * 1.4;
      defender.vy = -170;
    } else {
      defender.vx = dir * knockback;
      defender.vy = -Math.min(440, 150 + knockback * 0.35);
    }
    defender.onGround = false;

    // Status application
    if (status) {
      defender.statuses.set(status.type, {
        type: status.type,
        remaining: status.duration,
        value: status.value ?? 0,
        tickAccum: 0,
      });
    }

    // Combo & Energy gain
    attacker.comboCount += 1;
    attacker.comboResetTimer = 2.4;
    const atkEnergyMult = attacker.char.passive.effect === 'energy_gain' ? 1.25 : 1;
    attacker.energy = Math.min(100, attacker.energy + (7 + finalDmg * 0.08) * atkEnergyMult);

    const defEnergyMult = defender.char.passive.effect === 'kinetic_charge' ? 2.0 : 1;
    defender.energy = Math.min(100, defender.energy + (6 + finalDmg * 0.07) * defEnergyMult);

    // Juice: SFX, particles, hitstop, shake, comic popup
    sound.play('hit');
    this.hitstopTimer = hitstop;
    this.addShake(Math.min(14, 3 + finalDmg * 0.04), 0.18);
    this.spawnParticles(defender.x, defender.y - 52, color, Math.min(24, 8 + Math.floor(finalDmg / 15)));
    this.addPopup(
      defender.x + (Math.random() - 0.5) * 30,
      defender.y - 102,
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

      // Boomerang return behavior
      if (p.boomerang && !p.returning && p.life >= 0.48) {
        p.returning = true;
      }
      if (p.boomerang && p.returning) {
        const dx = owner.x - p.x;
        const dy = owner.y - 54 - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = p.ability.projectileSpeed ?? 680;
        p.vx = (dx / dist) * speed;
        p.vy = (dy / dist) * speed;
        if (dist < 34) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Trail particle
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

      // Meteor ground impact splash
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
        sound.play('slam');
        if (Math.hypot(target.x - p.x, target.y - GROUND_Y) <= 95) {
          this.applyHit(owner, target, p.ability);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Hit target check
      const dist = Math.hypot(target.x - p.x, target.y - 50 - p.y);
      if (dist <= p.radius + 32) {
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

      // Expire out of bounds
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
    // Earth-616: Stark Arc Core periodic drop
    if (this.stage.id === 'earth-616') {
      if (!this.stageDyn.arcCore?.active) {
        this.arcCoreRespawnTimer -= dt;
        if (this.arcCoreRespawnTimer <= 0) {
          this.stageDyn.arcCore = { active: true, x: ARENA_WIDTH / 2, y: 315 };
          this.stageAlert = 'STARK ARC CORE SPAWNED — CENTER PLATFORM!';
          this.stageAlertTimer = 3.0;
          sound.play('pickup');
        }
      } else {
        const core = this.stageDyn.arcCore;
        for (const f of [this.p1, this.p2]) {
          if (Math.hypot(f.x - core.x, f.y - 45 - core.y) < 52) {
            f.energy = Math.min(100, f.energy + 30);
            f.hp = Math.min(f.maxHp, f.hp + 70);
            this.stageDyn.arcCore = null;
            this.arcCoreRespawnTimer = 14;
            sound.play('pickup');
            this.spawnParticles(core.x, core.y, '#38BDF8', 22);
            this.addPopup(f.x, f.y - 110, 'ARC CORE! +30% ULT', '#38BDF8', 1.1);
            break;
          }
        }
      }
    }

    // Earth-10005: Sentinel Laser Sweep hazard
    if (this.stage.id === 'earth-10005') {
      const sl = this.stageDyn.sentinelLaser;
      sl.timer -= dt;
      if (sl.phase === 'idle' && sl.timer <= 0) {
        sl.phase = 'warning';
        sl.timer = 1.9;
        this.stageAlert = 'WARNING: SENTINEL LASER SWEEP — JUMP TO PLATFORMS!';
        this.stageAlertTimer = 2.2;
        sound.play('zap');
      } else if (sl.phase === 'warning' && sl.timer <= 0) {
        sl.phase = 'firing';
        sl.timer = 0.85;
        sound.play('beam');
        this.addShake(10, 0.5);
      } else if (sl.phase === 'firing') {
        for (const f of [this.p1, this.p2]) {
          if (f.y >= GROUND_Y - 40 && f.invulnTimer <= 0 && !f.statuses.has('phase')) {
            f.hp = Math.max(1, f.hp - 65);
            f.vy = -420;
            f.invulnTimer = 0.8;
            f.hitFlash = 0.2;
            this.addPopup(f.x, f.y - 95, 'SENTINEL HIT! -65', '#EF4444', 1.0);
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

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const progress = 1 - r.life / r.maxLife;
      r.radius = r.maxRadius * progress;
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

    // Jump away from Sentinel ground laser warning
    if (
      this.stage.id === 'earth-10005' &&
      this.stageDyn.sentinelLaser.phase !== 'idle' &&
      ai.y > GROUND_Y - 80
    ) {
      out.jump = true;
    }

    // Check incoming enemy projectile for reactive block/jump
    const incomingProj = this.projectiles.find(
      (p) =>
        p.owner === 1 &&
        Math.abs(p.x - ai.x) < 170 &&
        Math.abs(p.y - (ai.y - 50)) < 75
    );
    if (incomingProj && Math.random() < 0.45) {
      out.block = true;
      return out;
    }

    // Chase Arc Core on Earth-616 if close
    if (this.stageDyn.arcCore?.active && Math.abs(this.stageDyn.arcCore.x - ai.x) < 280) {
      const cdx = this.stageDyn.arcCore.x - ai.x;
      if (cdx < -18) out.left = true;
      else if (cdx > 18) out.right = true;
      if (ai.y > this.stageDyn.arcCore.y + 40 && Math.random() < 0.08) out.jump = true;
    } else {
      // Combat spacing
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

      if (player.y < ai.y - 90 && Math.random() < 0.05) {
        out.jump = true;
      }
    }

    // Offense triggers
    if (ai.energy >= 100 && dist < 440 && Math.random() < 0.08) {
      out.ult = true;
    } else if (ai.skill2Cd <= 0 && dist < Math.max(240, ai.char.skill2.range * 0.75) && Math.random() < 0.05) {
      out.skill2 = true;
    } else if (ai.skill1Cd <= 0 && dist < Math.max(260, ai.char.skill1.range * 0.8) && Math.random() < 0.065) {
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

  private emitHud() {
    this.onHudUpdate({
      p1: this.snapshotFighter(this.p1),
      p2: this.snapshotFighter(this.p2),
      timer: Math.ceil(this.roundTimer),
      round: this.round,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      ultCutIn: this.ultCutIn,
      matchWinner: this.matchWinner,
      stageAlert: this.stageAlert,
    });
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

  private render() {
    const ctx = this.ctx;
    ctx.save();

    // Camera screen shake
    if (this.shakeTime > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.35);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Stage background, platforms, floor, gimmicks
    drawStageBackground(ctx, this.stage, this.stageDyn);

    // 2. Shockwave rings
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

    // 3. Fighters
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

    // 4. Beams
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

    // 5. Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(this.stageDyn.time * (p.boomerang ? 18 : 6));
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 14;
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

    // 6. Particles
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

    // 7. Comic Onomatopoeia Popups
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
