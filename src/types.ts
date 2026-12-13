export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'NONE';

export type DifficultyId = 'novice' | 'ninja';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  subtitle: string;
  playerSpeedMultiplier: number;
  monsterSpeedMultiplier: number;
  lateTurnTolerance: number;
  lairReleaseDelayMultiplier: number;
  dragonFormDurationMultiplier: number;
}

export type CharacterId = 'golden_lloyd' | 'aaron';

export interface CharacterTheme {
  /** Primary suit / Dragon Head body color */
  primary: string;
  /** Bright specular highlight for metallic LEGO plastic sheen */
  highlight: string;
  /** Deep shaded contour color */
  shadow: string;
  /** Ninja wrap / elemental trim accent (emerald for Golden Lloyd, dark blue for Aaron) */
  accent: string;
  /** Darker shade of accent for belts & sashes */
  accentDark: string;
  /** Pants / legs color (pearl gold for Golden Lloyd, signature dark navy for Aaron) */
  legsColor: string;
  /** Glowing eye & Dragon Head eye color */
  eye: string;
  /** Spinjitzu tornado outer ring energy */
  vortexOuter: string;
  /** Spinjitzu tornado inner bright core */
  vortexCore: string;
  /** Minifig skin/face tone behind the ninja mask slit */
  skin: string;
  /** True for Aaron's signature Dragons Rising horned ninja hood */
  hasHoodHorns?: boolean;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  subtitle: string;
  dragonPowerName: string;
  unlocked: boolean;
  comingSoonLabel?: string;
  theme: CharacterTheme;
}

export type MonsterId = 'pyro' | 'mutant' | 'frost' | 'quake';

export type MonsterElement = 'FIRE' | 'MUTATION' | 'ICE' | 'EARTH';

export type MonsterMode = 'IN_LAIR' | 'EXITING' | 'SCATTER' | 'CHASE' | 'FRIGHTENED' | 'EATEN';

export interface MonsterPalette {
  body: string;
  highlight: string;
  shadow: string;
  crest: string;
  eye: string;
  core: string;
}

export interface MonsterConfig {
  id: MonsterId;
  name: string;
  element: MonsterElement;
  scatterTarget: TilePos;
  lairSpawn: TilePos;
  startsOutside?: boolean;
  releaseDelay: number; // seconds before leaving lair
  releaseStudThreshold: number; // studs eaten before forced release
  palette: MonsterPalette;
}

export interface TilePos {
  col: number;
  row: number;
}

export type TileKind = 'WALL' | 'GOLD_WALL' | 'FLOOR' | 'GATE' | 'LAIR';

export type CollectibleKind = 'NONE' | 'STUD' | 'DRAGON_HEAD';

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  cols: number;
  rows: number;
  tunnelRow: number;
  layout: string[];
  playerSpeed: number; // tiles per second
  dragonFormSpeedMultiplier: number;
  spinjitzuSpeedMultiplier: number;
  monsterBaseSpeed: number;
  monsterFrightenedSpeed: number;
  monsterEatenSpeed: number;
  monsterTunnelSpeed: number;
  dragonFormDuration: number; // seconds
  dragonFormWarningTime: number; // seconds at end that blink
  spinjitzuDuration: number; // seconds per burst
  spinjitzuCooldown: number; // seconds between bursts during Dragon Form
  bonusStudThresholds: number[];
  bonusPoints: number;
  bonusDuration: number;
  modeSchedule: Array<{ mode: 'SCATTER' | 'CHASE'; duration: number }>;
}

export type GamePhase =
  | 'TITLE'
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'DYING'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER';

export interface PlayerState {
  x: number; // continuous tile col coordinate (center = integer)
  y: number; // continuous tile row coordinate (center = integer)
  dir: Direction;
  facing: Exclude<Direction, 'NONE'>;
  queuedDir: Direction;
  animTime: number;
  dragonFormTimer: number;
  spinjitzuTimer: number;
  spinjitzuCooldown: number;
  invulnFlashTimer: number;
}

export interface MonsterEntity {
  config: MonsterConfig;
  x: number;
  y: number;
  dir: Exclude<Direction, 'NONE'>;
  mode: MonsterMode;
  previousActiveMode: 'SCATTER' | 'CHASE';
  animTime: number;
  lairTimer: number;
  rebuildTimer: number;
  stunTimer: number; // brief knockback stun if struck mid-Spinjitzu while non-frightened
  immuneToCurrentDragonForm: boolean;
  lastDecisionTileKey: string;
}

export interface BonusItem {
  active: boolean;
  col: number;
  row: number;
  timer: number;
  points: number;
}

export interface Particle {
  x: number; // logical canvas px
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  highlight?: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'BRICK' | 'STUD' | 'SPARK';
}

export interface FloatingText {
  x: number; // logical canvas px
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  highScore: number;
  levelNumber: number;
  levelName: string;
  lives: number;
  studsRemaining: number;
  totalStuds: number;
  dragonFormRatio: number; // 0..1
  dragonFormActive: boolean;
  dragonFormWarning: boolean;
  spinjitzuActive: boolean;
  spinjitzuReady: boolean;
  spinjitzuCooldownRatio: number; // 0..1 (1 = ready)
  muted: boolean;
  musicMuted: boolean;
  difficulty: DifficultyId;
  character: CharacterConfig;
  monstersDefeated: number;
}
