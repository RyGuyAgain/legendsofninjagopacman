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

export type CharacterId =
  | 'golden_lloyd'
  | 'aaron'
  | 'kai'
  | 'jay'
  | 'cole'
  | 'zane'
  | 'nya';

export type BackWeaponStyle =
  | 'twin_katanas'
  | 'grapple_katana'
  | 'sword_of_fire'
  | 'nunchucks'
  | 'scythe_of_quakes'
  | 'ice_shurikens'
  | 'water_trident';

export type ElementalWeaponKind =
  | 'ENERGY_ORB'
  | 'OBJECT_DISC'
  | 'FIREBALL'
  | 'CHAIN_LIGHTNING'
  | 'QUAKE_SLAM'
  | 'CRYO_BEAM'
  | 'TIDAL_SURGE';

export interface ElementalWeaponConfig {
  kind: ElementalWeaponKind;
  name: string;
  shortName: string;
  element: string;
  description: string;
  color: string;
  highlight: string;
  cooldownSec: number;
  stunDuration: number;
  bossDamage: number;
}

export interface CharacterTheme {
  /** Primary suit / Dragon Head body color */
  primary: string;
  /** Bright specular highlight for metallic LEGO plastic sheen */
  highlight: string;
  /** Deep shaded contour color */
  shadow: string;
  /** Ninja wrap / elemental trim accent */
  accent: string;
  /** Darker shade of accent for belts & sashes */
  accentDark: string;
  /** Pants / legs color */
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
  /** Back weapon silhouette for 32-bit sprite differentiation */
  backWeapon?: BackWeaponStyle;
  /** Titanium Nindroid styling (Zane) */
  isNindroid?: boolean;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  subtitle: string;
  dragonPowerName: string;
  weapon: ElementalWeaponConfig;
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

export type LevelThemeId =
  | 'monastery'
  | 'bamboo'
  | 'caves'
  | 'frozen'
  | 'fire_temple'
  | 'storm_peak'
  | 'endless_sea'
  | 'ninjago_city'
  | 'cursed_realm'
  | 'christmas'
  | 'garmadon_boss';

export type MusicThemeId = 'normal' | 'christmas' | 'boss';

export interface BossConfig {
  name: string;
  maxHpNovice: number;
  maxHpNinja: number;
  baseSpeed: number;
  attackInterval: number;
  projectileSpeed: number;
  dragonHeadRespawnSec: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  badge?: string;
  theme: LevelThemeId;
  musicTheme: MusicThemeId;
  isChristmas?: boolean;
  isBossLevel?: boolean;
  cols: number;
  rows: number;
  tunnelRow: number;
  tunnelRows?: number[];
  layout: string[];
  playerSpeed: number; // tiles per second
  dragonFormSpeedMultiplier: number;
  spinjitzuSpeedMultiplier: number;
  monsterBaseSpeed: number;
  monsterFrightenedSpeed: number;
  monsterEatenSpeed: number;
  monsterTunnelSpeed: number;
  monsterReleaseScale?: number;
  dragonFormDuration: number; // seconds
  dragonFormWarningTime: number; // seconds at end that blink
  spinjitzuDuration: number; // seconds per burst
  spinjitzuCooldown: number; // seconds between bursts during Dragon Form
  bonusStudThresholds: number[];
  bonusPoints: number;
  bonusDuration: number;
  modeSchedule: Array<{ mode: 'SCATTER' | 'CHASE'; duration: number }>;
  bossConfig?: BossConfig;
}

export type GamePhase =
  | 'TITLE'
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'DYING'
  | 'LEVEL_CLEAR'
  | 'VICTORY'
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
  weaponCharge: number; // 0..1 (1 = ready to fire elemental power!)
  weaponCastTimer: number; // brief cast flash animation
  invulnFlashTimer: number;
}

export interface MonsterEntity {
  config: MonsterConfig;
  scatterTarget: TilePos;
  lairSpawn: TilePos;
  x: number;
  y: number;
  dir: Exclude<Direction, 'NONE'>;
  mode: MonsterMode;
  previousActiveMode: 'SCATTER' | 'CHASE';
  animTime: number;
  lairTimer: number;
  rebuildTimer: number;
  stunTimer: number; // knockback/elemental stun timer
  frozenTimer: number; // Zane Cryo Freeze crystal visual & hold
  immuneToCurrentDragonForm: boolean;
  lastDecisionTileKey: string;
}

export interface ElementalProjectile {
  id: number;
  kind: ElementalWeaponKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  highlight: string;
  life: number;
  maxLife: number;
  radius: number;
  returning?: boolean;
  hitTargets: Set<string>;
}

export interface ElementalEffect {
  kind: 'RING' | 'LIGHTNING_ARC' | 'BEAM';
  x: number;
  y: number;
  points?: Array<{ x: number; y: number }>;
  radius: number;
  maxRadius: number;
  color: string;
  highlight: string;
  life: number;
  maxLife: number;
}

export interface BossProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface BossEntity {
  name: string;
  x: number;
  y: number;
  dir: Exclude<Direction, 'NONE'>;
  hp: number;
  maxHp: number;
  animTime: number;
  stunTimer: number;
  frozenTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  enraged: boolean;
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
  totalLevels: number;
  selectedStartLevel: number;
  levelName: string;
  levelBadge?: string;
  levelTheme: LevelThemeId;
  isChristmas: boolean;
  isBossLevel: boolean;
  lives: number;
  studsRemaining: number;
  totalStuds: number;
  dragonFormRatio: number; // 0..1
  dragonFormActive: boolean;
  dragonFormWarning: boolean;
  spinjitzuActive: boolean;
  spinjitzuReady: boolean;
  spinjitzuCooldownRatio: number; // 0..1 (1 = ready)
  weaponChargeRatio: number; // 0..1 (1 = ready)
  weaponReady: boolean;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossEnraged: boolean;
  muted: boolean;
  musicMuted: boolean;
  difficulty: DifficultyId;
  character: CharacterConfig;
  monstersDefeated: number;
}
