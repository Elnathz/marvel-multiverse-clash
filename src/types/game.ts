export type FactionId =
  | 'avengers'
  | 'thunderbolts'
  | 'xmen'
  | 'fantastic4'
  | 'guardians'
  | 'wakanda';

export type StageId = 'earth-616' | 'earth-828' | 'earth-10005' | 'earth-96283';

export type GameMode = 'online' | 'ai' | '2p' | 'trial';

export type OnlineRole = 'host' | 'guest' | null;

export type ScreenState =
  | 'title'
  | 'online-lobby'
  | 'character-select'
  | 'stage-select'
  | 'battle';

export type AbilityKind =
  | 'projectile'
  | 'multi_projectile'
  | 'boomerang'
  | 'beam'
  | 'dash_strike'
  | 'teleport_strike'
  | 'aoe_slam'
  | 'shield_counter'
  | 'snare_pull'
  | 'heal_buff'
  | 'meteor_rain'
  | 'orbital_nova';

export type StatusType = 'burn' | 'slow' | 'stun' | 'shield' | 'phase' | 'regen' | 'rage';

export interface AbilityDef {
  name: string;
  description: string;
  kind: AbilityKind;
  damage: number;
  cooldown: number; // seconds (0 for ultimate, which uses 100 energy)
  range: number;
  color: string;
  secondaryColor?: string;
  knockback: number;
  sfx:
    | 'blast'
    | 'beam'
    | 'slash'
    | 'slam'
    | 'shield'
    | 'zap'
    | 'teleport'
    | 'web'
    | 'fire'
    | 'cosmic';
  onomatopoeia: string;
  status?: {
    type: StatusType;
    duration: number;
    value?: number;
  };
  selfStatus?: {
    type: StatusType;
    duration: number;
    value?: number;
  };
  projectileCount?: number;
  projectileSpeed?: number;
  projectileRadius?: number;
}

export interface CharacterVisuals {
  suitPrimary: string;
  suitSecondary: string;
  accent: string;
  glow: string;
  skin: string;
  hair?: string;
  cape?: string;
  headStyle:
    | 'iron_helmet'
    | 'cap_helmet'
    | 'thor_helm'
    | 'hulk_hair'
    | 'spider_mask'
    | 'strange_hair'
    | 'wanda_tiara'
    | 'sentry_hair'
    | 'bucky_hair'
    | 'widow_hair'
    | 'red_guardian_helm'
    | 'usagent_helm'
    | 'ghost_hood'
    | 'wolverine_cowl'
    | 'cyclops_visor'
    | 'storm_hair'
    | 'phoenix_hair'
    | 'magneto_helm'
    | 'nightcrawler_ears'
    | 'reed_hair'
    | 'sue_hair'
    | 'torch_flame'
    | 'thing_rock'
    | 'surfer_chrome'
    | 'doom_hood'
    | 'starlord_mask'
    | 'gamora_hair'
    | 'rocket_ears'
    | 'groot_bark'
    | 'drax_tattoos'
    | 'nebula_cyber'
    | 'panther_mask'
    | 'shuri_hair'
    | 'okoye_bald'
    | 'mbaku_fur'
    | 'killmonger_mask'
    | 'nakia_braids';
  weaponStyle?:
    | 'none'
    | 'shield'
    | 'hammer'
    | 'claws'
    | 'sword'
    | 'spear'
    | 'blasters'
    | 'staff'
    | 'ring_blades'
    | 'club'
    | 'surfboard'
    | 'batons'
    | 'gauntlets'
    | 'metal_arm';
  emblem?: string;
  scale?: number;
}

export interface CharacterDef {
  id: string;
  name: string;
  alias: string;
  faction: FactionId;
  tagline: string;
  canFly: boolean;
  stats: {
    hp: number;
    speed: number;
    attack: number;
    defense: number;
    power: number;
  };
  meleeStyle: {
    damage: number;
    range: number;
    color: string;
    onomatopoeia: string;
    sfx: 'slash' | 'slam' | 'zap' | 'blast' | 'cosmic' | 'teleport' | 'fire' | 'shield';
  };
  passive: {
    name: string;
    description: string;
    effect:
      | 'regen'
      | 'kinetic_charge'
      | 'flight_boost'
      | 'rage_low_hp'
      | 'crit_combo'
      | 'shield_master'
      | 'energy_gain'
      | 'phase_dodge';
  };
  skill1: AbilityDef;
  skill2: AbilityDef;
  ultimate: AbilityDef;
  visuals: CharacterVisuals;
}

export interface FactionInfo {
  id: FactionId;
  name: string;
  shortName: string;
  color: string;
  accent: string;
  motto: string;
}

export interface StagePlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  bouncy?: boolean;
}

export interface StageDef {
  id: StageId;
  code: string;
  name: string;
  universeTitle: string;
  location: string;
  description: string;
  gimmickName: string;
  gimmickDesc: string;
  skyTop: string;
  skyBottom: string;
  accentColor: string;
  floorColor: string;
  floorTopColor: string;
  platforms: StagePlatform[];
}

export interface FighterHudSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  skill1Cd: number;
  skill1MaxCd: number;
  skill2Cd: number;
  skill2MaxCd: number;
  combo: number;
  blocking: boolean;
  statuses: StatusType[];
  roundsWon: number;
}

export interface TrialProgress {
  moved: boolean;
  jumped: boolean;
  blocked: boolean;
  attackHits: number; // goal: 3
  usedSkill1: boolean;
  usedSkill2: boolean;
  usedUlt: boolean;
  completed: boolean;
}

export interface BattleHudState {
  p1: FighterHudSnapshot;
  p2: FighterHudSnapshot;
  timer: number;
  round: number;
  bannerText: string | null;
  bannerSubtext: string | null;
  ultCutIn: {
    player: 1 | 2;
    characterId: string;
    characterName: string;
    ultName: string;
    color: string;
  } | null;
  matchWinner: 1 | 2 | null;
  stageAlert: string | null;
  trial?: TrialProgress;
}

export type PulseAction = 'jump' | 'attack' | 'skill1' | 'skill2' | 'ult';

export interface NetInputPacket {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  attack: boolean;
  skill1: boolean;
  skill2: boolean;
  ult: boolean;
  pulses?: PulseAction[];
}

export interface NetFighterSnapshot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  blocking: boolean;
  action: 'idle' | 'run' | 'jump' | 'attack' | 'skill' | 'ult' | 'hit' | 'ko';
  actionTimer: number;
  animTime: number;
  hitFlash: number;
  hp: number;
  maxHp: number;
  energy: number;
  skill1Cd: number;
  skill2Cd: number;
  comboCount: number;
  roundsWon: number;
  statuses: StatusType[];
}

export interface NetFrameSnapshot {
  t: number;
  p1: NetFighterSnapshot;
  p2: NetFighterSnapshot;
  projectiles: Array<{
    x: number;
    y: number;
    r: number;
    c: string;
    sc: string;
    spin: boolean;
  }>;
  beams: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    w: number;
    c: string;
    sc: string;
    a: number;
  }>;
  rings: Array<{
    x: number;
    y: number;
    r: number;
    c: string;
    sc: string;
    a: number;
  }>;
  popups: Array<{
    x: number;
    y: number;
    text: string;
    c: string;
    s: number;
    a: number;
  }>;
  stageDyn: {
    time: number;
    arcCore: { active: boolean; x: number; y: number } | null;
    sentinelLaser: { phase: 'idle' | 'warning' | 'firing'; timer: number };
  };
  hud: BattleHudState;
  sfxQueue: string[];
  shake: number;
}
