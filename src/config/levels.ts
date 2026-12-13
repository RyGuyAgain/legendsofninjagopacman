import type { DifficultyConfig, DifficultyId, LevelConfig } from '../types.ts';

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  novice: {
    id: 'novice',
    label: 'NOVICE',
    subtitle: 'Relaxed Speed · Easy Turns',
    playerSpeedMultiplier: 0.72,
    monsterSpeedMultiplier: 0.5,
    lateTurnTolerance: 0.46,
    lairReleaseDelayMultiplier: 1.5,
    dragonFormDurationMultiplier: 1.25,
  },
  ninja: {
    id: 'ninja',
    label: 'NINJA',
    subtitle: 'Classic Arcade Speed',
    playerSpeedMultiplier: 1.0,
    monsterSpeedMultiplier: 1.0,
    lateTurnTolerance: 0.36,
    lairReleaseDelayMultiplier: 1.0,
    dragonFormDurationMultiplier: 1.0,
  },
};

export const DEFAULT_DIFFICULTY: DifficultyId = 'novice';

/**
 * Tile Legend:
 *  '#' = Obsidian Temple LEGO Brick Wall
 *  'G' = Gold-Trimmed Monastery Accent Brick Wall
 *  '.' = Classic 1x1 LEGO Stud Pellet (10 pts)
 *  'D' = Color-Matched Elemental Dragon Head Power-Up (50 pts)
 *  ' ' = Open Corridor (no stud)
 *  '=' = Monster Lair Energy Gate
 *  'H' = Monster Lair Interior
 *  'P' = Player Spawn Tile
 *  'B' = Bonus Artifact Spawn Tile (Golden Weapon / Jade Blade)
 */
export const LEVEL_1: LevelConfig = {
  id: 1,
  name: 'MONASTERY COURTYARD',
  subtitle: 'LEVEL 1',
  cols: 19,
  rows: 21,
  tunnelRow: 9,
  layout: [
    'G########G########G',
    '#........#........#',
    '#D##.###.#.###.##D#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.###.#.###.####',
    '####.#       #.####',
    '####.# G#=#G #.####',
    '    .  #HHH#  .    ',
    '####.# G###G #.####',
    '####.#   B   #.####',
    '####.# ##### #.####',
    '#........#........#',
    '#.##.###.#.###.##.#',
    '#D.#.....P.....#.D#',
    '##.#.#.#####.#.#.##',
    '#....#...#...#....#',
    '#.######.#.######.#',
    '#.................#',
    'G########G########G',
  ],
  playerSpeed: 5.5,
  dragonFormSpeedMultiplier: 1.12,
  spinjitzuSpeedMultiplier: 1.58,
  monsterBaseSpeed: 4.85,
  monsterFrightenedSpeed: 2.95,
  monsterEatenSpeed: 9.2,
  monsterTunnelSpeed: 2.8,
  dragonFormDuration: 8.5,
  dragonFormWarningTime: 2.2,
  spinjitzuDuration: 0.85,
  spinjitzuCooldown: 1.45,
  bonusStudThresholds: [38, 95],
  bonusPoints: 300,
  bonusDuration: 10,
  modeSchedule: [
    { mode: 'SCATTER', duration: 7 },
    { mode: 'CHASE', duration: 20 },
    { mode: 'SCATTER', duration: 7 },
    { mode: 'CHASE', duration: 20 },
    { mode: 'SCATTER', duration: 5 },
    { mode: 'CHASE', duration: 20 },
    { mode: 'SCATTER', duration: 5 },
    { mode: 'CHASE', duration: Number.POSITIVE_INFINITY },
  ],
};

export const LEVELS: LevelConfig[] = [LEVEL_1];
