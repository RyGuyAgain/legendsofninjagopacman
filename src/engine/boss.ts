import type {
  BossEntity,
  BossProjectile,
  DifficultyConfig,
  Direction,
  LevelConfig,
  PlayerState,
} from '../types.ts';
import { CARDINAL_DIRS, DIR_VECTORS, OPPOSITE_DIR, type Maze } from './maze.ts';

export function createLordGarmadonBoss(
  level: LevelConfig,
  maze: Maze,
  difficulty: DifficultyConfig,
): BossEntity | null {
  if (!level.isBossLevel || !level.bossConfig) return null;
  const maxHp =
    difficulty.id === 'novice' ? level.bossConfig.maxHpNovice : level.bossConfig.maxHpNinja;

  return {
    name: level.bossConfig.name,
    x: maze.gateTile.col,
    y: maze.gateTile.row - 1,
    dir: 'LEFT',
    hp: maxHp,
    maxHp,
    animTime: 0,
    stunTimer: 0,
    frozenTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    attackCooldown: level.bossConfig.attackInterval * 0.85,
    telegraphTimer: 0,
    enraged: false,
    lastDecisionTileKey: '',
  };
}

function chooseBossDirection(
  boss: BossEntity,
  tileCol: number,
  tileRow: number,
  maze: Maze,
  player: PlayerState,
  flee: boolean,
): Exclude<Direction, 'NONE'> {
  const opposite = OPPOSITE_DIR[boss.dir];
  const validDirs: Array<Exclude<Direction, 'NONE'>> = [];

  for (const d of CARDINAL_DIRS) {
    const v = DIR_VECTORS[d];
    if (maze.isWalkableForPlayer(tileCol + v.dx, tileRow + v.dy)) {
      validDirs.push(d);
    }
  }
  if (validDirs.length === 0) return boss.dir;

  const nonReverse = validDirs.filter((d) => d !== opposite);
  const candidates = nonReverse.length > 0 ? nonReverse : validDirs;

  // Target slightly ahead of the player to cut them off (or flee when player is in Dragon Form!)
  const pVec = DIR_VECTORS[player.facing];
  const targetCol = flee ? player.x : Math.round(player.x) + pVec.dx * 2;
  const targetRow = flee ? player.y : Math.round(player.y) + pVec.dy * 2;

  let bestDir = candidates[0];
  let bestScore = flee ? -1 : Number.POSITIVE_INFINITY;

  for (const d of candidates) {
    const v = DIR_VECTORS[d];
    const nx = tileCol + v.dx;
    const ny = tileRow + v.dy;
    const distSq = (nx - targetCol) ** 2 + (ny - targetRow) ** 2;
    if (flee ? distSq > bestScore : distSq < bestScore) {
      bestScore = distSq;
      bestDir = d;
    }
  }
  return bestDir;
}

export function updateLordGarmadon(params: {
  boss: BossEntity;
  maze: Maze;
  level: LevelConfig;
  difficulty: DifficultyConfig;
  player: PlayerState;
  dt: number;
  nextProjectileId: () => number;
  onFireProjectiles: (bolts: BossProjectile[]) => void;
}): void {
  const { boss, maze, level, difficulty, player, dt, nextProjectileId, onFireProjectiles } = params;
  const cfg = level.bossConfig;
  if (!cfg || boss.hp <= 0) return;

  boss.animTime += dt;
  boss.enraged = boss.hp <= Math.ceil(boss.maxHp / 2);

  if (boss.invulnTimer > 0) boss.invulnTimer = Math.max(0, boss.invulnTimer - dt);
  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);

  if (boss.frozenTimer > 0) {
    boss.frozenTimer = Math.max(0, boss.frozenTimer - dt);
    if (boss.stunTimer > 0) boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    return;
  }

  if (boss.stunTimer > 0) {
    boss.stunTimer = Math.max(0, boss.stunTimer - dt);
    return;
  }

  const flee = player.dragonFormTimer > 0;

  // Handle Dark Destruction Bolt telegraph & firing (paused while fleeing Dragon Form)
  if (!flee) {
    if (boss.telegraphTimer > 0) {
      boss.telegraphTimer -= dt;
      if (boss.telegraphTimer <= 0) {
        boss.telegraphTimer = 0;
        const speed = cfg.projectileSpeed * (difficulty.id === 'novice' ? 0.72 : 1.0);
        const bolts: BossProjectile[] = [];

        if (boss.enraged) {
          // Phase 2 Enraged: Fires Oni Dark Bolts down EVERY open corridor direction around him!
          const curCol = Math.round(boss.x);
          const curRow = Math.round(boss.y);
          for (const d of CARDINAL_DIRS) {
            const v = DIR_VECTORS[d];
            if (maze.isWalkableForPlayer(curCol + v.dx, curRow + v.dy)) {
              bolts.push({
                id: nextProjectileId(),
                x: boss.x,
                y: boss.y,
                vx: v.dx * speed,
                vy: v.dy * speed,
                life: 2.2,
                maxLife: 2.2,
              });
            }
          }
        } else {
          // Phase 1: Fires aimed Dark Destruction Bolt in best cardinal direction toward player
          const dx = player.x - boss.x;
          const dy = player.y - boss.y;
          let aimDir: Exclude<Direction, 'NONE'> = boss.dir;
          if (Math.abs(dx) >= Math.abs(dy)) {
            aimDir = dx >= 0 ? 'RIGHT' : 'LEFT';
          } else {
            aimDir = dy >= 0 ? 'DOWN' : 'UP';
          }
          const av = DIR_VECTORS[aimDir];
          if (!maze.isWalkableForPlayer(Math.round(boss.x) + av.dx, Math.round(boss.y) + av.dy)) {
            aimDir = boss.dir;
          }
          const v = DIR_VECTORS[aimDir];
          bolts.push({
            id: nextProjectileId(),
            x: boss.x,
            y: boss.y,
            vx: v.dx * speed,
            vy: v.dy * speed,
            life: 2.5,
            maxLife: 2.5,
          });
        }

        if (bolts.length > 0) {
          onFireProjectiles(bolts);
        }
        const intervalScale = difficulty.id === 'novice' ? 1.35 : 1.0;
        boss.attackCooldown = cfg.attackInterval * (boss.enraged ? 0.72 : 1.0) * intervalScale;
      }
      // Pause movement briefly during telegraph so player can read & dodge!
      return;
    }

    boss.attackCooldown -= dt;
    if (boss.attackCooldown <= 0) {
      boss.telegraphTimer = 0.65;
      return;
    }
  } else {
    boss.telegraphTimer = 0;
  }

  // Grid movement for Lord Garmadon
  const baseSpeed = cfg.baseSpeed * (boss.enraged ? 1.15 : 1.0);
  const speed = flee
    ? baseSpeed * 0.72 * Math.max(0.68, difficulty.monsterSpeedMultiplier)
    : baseSpeed * difficulty.monsterSpeedMultiplier;

  let remaining = speed * dt;
  let safety = 0;

  while (remaining > 0.0001 && safety < 4) {
    safety++;
    const vec = DIR_VECTORS[boss.dir];
    const curCol = Math.round(boss.x);
    const curRow = Math.round(boss.y);
    const tileKey = `${curCol},${curRow}`;

    const distToCenterX = vec.dx !== 0 ? (curCol - boss.x) * vec.dx : 0;
    const distToCenterY = vec.dy !== 0 ? (curRow - boss.y) * vec.dy : 0;
    const distToCenter = Math.max(distToCenterX, distToCenterY);

    const atOrCrossingCenter = distToCenter >= -0.001 && distToCenter <= remaining + 0.001;

    if (atOrCrossingCenter && boss.lastDecisionTileKey !== tileKey) {
      const travel = Math.max(0, distToCenter);
      boss.x = curCol;
      boss.y = curRow;
      remaining -= travel;
      boss.lastDecisionTileKey = tileKey;
      boss.dir = chooseBossDirection(boss, curCol, curRow, maze, player, flee);
    } else {
      const nextCol = curCol + vec.dx;
      const nextRow = curRow + vec.dy;
      const blocked = !maze.isWalkableForPlayer(nextCol, nextRow);
      if (blocked && distToCenter <= remaining) {
        boss.x = curCol;
        boss.y = curRow;
        boss.lastDecisionTileKey = '';
        boss.dir = chooseBossDirection(boss, curCol, curRow, maze, player, flee);
        remaining = 0;
      } else {
        boss.x += vec.dx * remaining;
        boss.y += vec.dy * remaining;
        remaining = 0;
      }
    }

    const wrappedX = maze.wrapContinuousX(boss.x, boss.y);
    if (wrappedX !== boss.x) {
      boss.x = wrappedX;
      boss.lastDecisionTileKey = '';
    }
  }
}
