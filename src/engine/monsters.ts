import type {
  DifficultyConfig,
  Direction,
  LevelConfig,
  MonsterConfig,
  MonsterEntity,
  PlayerState,
  TilePos,
} from '../types.ts';
import { CARDINAL_DIRS, DIR_VECTORS, OPPOSITE_DIR, type Maze } from './maze.ts';

export function createInitialMonsters(configs: MonsterConfig[]): MonsterEntity[] {
  return configs.map((config) => ({
    config,
    x: config.lairSpawn.col,
    y: config.lairSpawn.row,
    dir: config.startsOutside ? 'LEFT' : 'UP',
    mode: config.startsOutside ? 'SCATTER' : 'IN_LAIR',
    previousActiveMode: 'SCATTER',
    animTime: Math.random() * 2,
    lairTimer: 0,
    rebuildTimer: 0,
    stunTimer: 0,
    immuneToCurrentDragonForm: false,
    lastDecisionTileKey: '',
  }));
}

export function triggerMonstersFrightened(monsters: MonsterEntity[]): void {
  for (const m of monsters) {
    m.immuneToCurrentDragonForm = false;
    if (m.mode === 'SCATTER' || m.mode === 'CHASE' || m.mode === 'FRIGHTENED') {
      if (m.mode === 'SCATTER' || m.mode === 'CHASE') {
        m.previousActiveMode = m.mode;
      }
      m.mode = 'FRIGHTENED';
      m.stunTimer = 0;
      const rev = OPPOSITE_DIR[m.dir];
      if (rev !== 'NONE') {
        m.dir = rev;
      }
      m.lastDecisionTileKey = '';
    }
  }
}

export function endMonstersFrightened(
  monsters: MonsterEntity[],
  globalMode: 'SCATTER' | 'CHASE',
): void {
  for (const m of monsters) {
    m.immuneToCurrentDragonForm = false;
    if (m.mode === 'FRIGHTENED') {
      m.mode = globalMode;
      m.lastDecisionTileKey = '';
    }
  }
}

export function applyGlobalModeToMonsters(
  monsters: MonsterEntity[],
  globalMode: 'SCATTER' | 'CHASE',
): void {
  for (const m of monsters) {
    m.previousActiveMode = globalMode;
    if (m.mode === 'SCATTER' || m.mode === 'CHASE') {
      if (m.mode !== globalMode) {
        m.mode = globalMode;
        const rev = OPPOSITE_DIR[m.dir];
        if (rev !== 'NONE') {
          m.dir = rev;
        }
        m.lastDecisionTileKey = '';
      }
    }
  }
}

function getChaseTarget(
  monster: MonsterEntity,
  player: PlayerState,
  pyro: MonsterEntity | undefined,
): TilePos {
  const pCol = Math.round(player.x);
  const pRow = Math.round(player.y);
  const vec = DIR_VECTORS[player.facing];

  switch (monster.config.id) {
    case 'pyro':
      // Fire (Blinky): relentless direct chaser
      return { col: pCol, row: pRow };

    case 'mutant':
      // Mutation Monster (Pinky): cunning ambusher targeting 4 tiles ahead of Lloyd
      return {
        col: pCol + vec.dx * 4,
        row: pRow + vec.dy * 4,
      };

    case 'frost': {
      // Ice (Inky): vector flanker using Pyro's position + 2 tiles ahead of Lloyd
      const pivotCol = pCol + vec.dx * 2;
      const pivotRow = pRow + vec.dy * 2;
      const pyroCol = pyro ? Math.round(pyro.x) : pCol;
      const pyroRow = pyro ? Math.round(pyro.y) : pRow;
      return {
        col: pivotCol + (pivotCol - pyroCol),
        row: pivotRow + (pivotRow - pyroRow),
      };
    }

    case 'quake': {
      // Earth (Clyde): pursues when far, patrols home corner when within 6 tiles
      const dx = monster.x - player.x;
      const dy = monster.y - player.y;
      if (dx * dx + dy * dy > 36) {
        return { col: pCol, row: pRow };
      }
      return monster.config.scatterTarget;
    }
  }
}

function chooseDirectionAtTile(
  monster: MonsterEntity,
  tileCol: number,
  tileRow: number,
  maze: Maze,
  player: PlayerState,
  pyro: MonsterEntity | undefined,
): Exclude<Direction, 'NONE'> {
  const canUseGate = monster.mode === 'EATEN' || monster.mode === 'EXITING';
  const opposite = OPPOSITE_DIR[monster.dir];

  const validDirs: Array<Exclude<Direction, 'NONE'>> = [];
  for (const d of CARDINAL_DIRS) {
    const v = DIR_VECTORS[d];
    const nextCol = tileCol + v.dx;
    const nextRow = tileRow + v.dy;
    if (maze.isWalkableForMonster(nextCol, nextRow, canUseGate)) {
      // Prevent active non-eaten monsters from wandering back down through the gate into the lair
      if (!canUseGate && maze.getTile(nextCol, nextRow) === 'GATE') continue;
      validDirs.push(d);
    }
  }

  if (validDirs.length === 0) {
    return monster.dir;
  }

  const nonReverse = validDirs.filter((d) => d !== opposite);
  const candidates = nonReverse.length > 0 ? nonReverse : validDirs;

  // Frightened monsters flee away from Lloyd with a bit of erratic arcade randomness
  if (monster.mode === 'FRIGHTENED') {
    if (candidates.length === 1) return candidates[0];
    // 70% chance pick the direction maximizing distance from Lloyd; 30% pick randomly
    if (Math.random() < 0.7) {
      let bestDir = candidates[0];
      let maxDist = -1;
      for (const d of candidates) {
        const v = DIR_VECTORS[d];
        const nx = tileCol + v.dx;
        const ny = tileRow + v.dy;
        const distSq = (nx - player.x) ** 2 + (ny - player.y) ** 2;
        if (distSq > maxDist) {
          maxDist = distSq;
          bestDir = d;
        }
      }
      return bestDir;
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  // Determine target tile for SCATTER, CHASE, or EATEN
  let target: TilePos;
  if (monster.mode === 'EATEN') {
    target = { col: maze.gateTile.col, row: maze.gateTile.row - 1 };
  } else if (monster.mode === 'SCATTER') {
    target = monster.config.scatterTarget;
  } else {
    target = getChaseTarget(monster, player, pyro);
  }

  let bestDir = candidates[0];
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const d of candidates) {
    const v = DIR_VECTORS[d];
    const nx = tileCol + v.dx;
    const ny = tileRow + v.dy;
    const distSq = (nx - target.col) ** 2 + (ny - target.row) ** 2;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestDir = d;
    }
  }
  return bestDir;
}

export function updateMonsters(params: {
  monsters: MonsterEntity[];
  maze: Maze;
  level: LevelConfig;
  difficulty: DifficultyConfig;
  player: PlayerState;
  globalMode: 'SCATTER' | 'CHASE';
  eatenStuds: number;
  dt: number;
}): void {
  const { monsters, maze, level, difficulty, player, globalMode, eatenStuds, dt } = params;
  const speedScale = difficulty.monsterSpeedMultiplier;
  const releaseScale = difficulty.lairReleaseDelayMultiplier;
  const pyro = monsters.find((m) => m.config.id === 'pyro');
  const gateAboveRow = maze.gateTile.row - 1;

  for (const m of monsters) {
    m.animTime += dt;

    // Stunned briefly from Spinjitzu knockback
    if (m.stunTimer > 0) {
      m.stunTimer = Math.max(0, m.stunTimer - dt);
      continue;
    }

    // 1. Inside Monster Lair (waiting to deploy or rebuilding after defeat)
    if (m.mode === 'IN_LAIR') {
      if (m.rebuildTimer > 0) {
        m.rebuildTimer -= dt;
        m.y = maze.lairCenter.row + Math.sin(m.animTime * 10) * 0.18;
        if (m.rebuildTimer <= 0) {
          m.rebuildTimer = 0;
          m.mode = 'EXITING';
          m.lastDecisionTileKey = '';
        }
      } else {
        m.lairTimer += dt;
        m.y = m.config.lairSpawn.row + Math.sin(m.animTime * 6) * 0.2;
        if (
          m.lairTimer >= m.config.releaseDelay * releaseScale ||
          eatenStuds >= Math.round(m.config.releaseStudThreshold * releaseScale)
        ) {
          m.mode = 'EXITING';
          m.lastDecisionTileKey = '';
        }
      }
      continue;
    }

    // 2. Smoothly exiting Monster Lair through the Energy Gate
    if (m.mode === 'EXITING') {
      const exitSpeed = level.monsterBaseSpeed * 0.72 * speedScale;
      const step = exitSpeed * dt;
      const gateCol = maze.gateTile.col;

      if (Math.abs(m.x - gateCol) > 0.04) {
        const dx = Math.sign(gateCol - m.x);
        m.dir = dx > 0 ? 'RIGHT' : 'LEFT';
        m.x += dx * Math.min(step, Math.abs(gateCol - m.x));
      } else {
        m.x = gateCol;
        m.dir = 'UP';
        if (m.y > gateAboveRow) {
          m.y = Math.max(gateAboveRow, m.y - step);
        }
        if (m.y <= gateAboveRow + 0.001) {
          m.y = gateAboveRow;
          m.dir = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
          m.mode =
            player.dragonFormTimer > 0 && !m.immuneToCurrentDragonForm
              ? 'FRIGHTENED'
              : globalMode;
          m.lastDecisionTileKey = `${gateCol},${gateAboveRow}`;
        }
      }
      continue;
    }

    // 3. Defeated core returning straight down into the Lair once above the gate
    if (m.mode === 'EATEN') {
      const nearGateAbove =
        Math.abs(m.x - maze.gateTile.col) < 0.22 &&
        m.y >= gateAboveRow - 0.15 &&
        m.y <= maze.lairCenter.row + 0.1;

      if (nearGateAbove) {
        m.x = maze.gateTile.col;
        m.dir = 'DOWN';
        m.y += level.monsterEatenSpeed * dt;
        if (m.y >= maze.lairCenter.row) {
          m.y = maze.lairCenter.row;
          m.mode = 'IN_LAIR';
          m.rebuildTimer = 1.15;
          m.immuneToCurrentDragonForm = true;
          m.lastDecisionTileKey = '';
        }
        continue;
      }
    }

    // 4. Standard tile-grid navigation (SCATTER, CHASE, FRIGHTENED, EATEN outside lair)
    let speed = level.monsterBaseSpeed * speedScale;
    if (m.mode === 'EATEN') {
      speed = level.monsterEatenSpeed;
    } else if (m.mode === 'FRIGHTENED') {
      speed = level.monsterFrightenedSpeed * Math.max(0.65, speedScale);
    } else if (maze.isTunnelTile(Math.round(m.x), Math.round(m.y))) {
      speed = level.monsterTunnelSpeed * speedScale;
    }

    let remaining = speed * dt;
    let safety = 0;

    while (remaining > 0.0001 && safety < 4) {
      safety++;
      const vec = DIR_VECTORS[m.dir];
      const curCol = Math.round(m.x);
      const curRow = Math.round(m.y);
      const tileKey = `${curCol},${curRow}`;

      // Distance from current position to the upcoming center in current direction
      const distToCenterX = vec.dx !== 0 ? (curCol - m.x) * vec.dx : 0;
      const distToCenterY = vec.dy !== 0 ? (curRow - m.y) * vec.dy : 0;
      const distToCenter = Math.max(distToCenterX, distToCenterY);

      const atOrCrossingCenter =
        distToCenter >= -0.001 && distToCenter <= remaining + 0.001;

      if (atOrCrossingCenter && m.lastDecisionTileKey !== tileKey) {
        // Snap cleanly to tile center
        const travel = Math.max(0, distToCenter);
        m.x = curCol;
        m.y = curRow;
        remaining -= travel;
        m.lastDecisionTileKey = tileKey;

        // If EATEN just landed right above the gate, drop straight inside on next tick
        if (m.mode === 'EATEN' && curCol === maze.gateTile.col && curRow === gateAboveRow) {
          m.dir = 'DOWN';
          break;
        }

        m.dir = chooseDirectionAtTile(m, curCol, curRow, maze, player, pyro);
      } else {
        // Move forward, clamping safely if wall is ahead
        const nextCol = curCol + vec.dx;
        const nextRow = curRow + vec.dy;
        const canUseGate = m.mode === 'EATEN';
        const blockedAhead = !maze.isWalkableForMonster(nextCol, nextRow, canUseGate);

        if (blockedAhead && distToCenter <= remaining) {
          m.x = curCol;
          m.y = curRow;
          m.lastDecisionTileKey = '';
          m.dir = chooseDirectionAtTile(m, curCol, curRow, maze, player, pyro);
          remaining = 0;
        } else {
          m.x += vec.dx * remaining;
          m.y += vec.dy * remaining;
          remaining = 0;
        }
      }

      // Wrap smoothly through side tunnels
      const wrappedX = maze.wrapContinuousX(m.x, m.y);
      if (wrappedX !== m.x) {
        m.x = wrappedX;
        m.lastDecisionTileKey = '';
      }
    }
  }
}
