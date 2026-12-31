import type { CollectibleKind, Direction, LevelConfig, TileKind, TilePos } from '../types.ts';

export const DIR_VECTORS: Record<Direction, { dx: number; dy: number }> = {
  UP: { dx: 0, dy: -1 },
  DOWN: { dx: 0, dy: 1 },
  LEFT: { dx: -1, dy: 0 },
  RIGHT: { dx: 1, dy: 0 },
  NONE: { dx: 0, dy: 0 },
};

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
  NONE: 'NONE',
};

export const CARDINAL_DIRS: Array<Exclude<Direction, 'NONE'>> = ['UP', 'LEFT', 'DOWN', 'RIGHT'];

export class Maze {
  readonly config: LevelConfig;
  readonly cols: number;
  readonly rows: number;
  readonly tunnelRows: number[];
  readonly tiles: TileKind[][];
  readonly collectibles: CollectibleKind[][];
  readonly playerSpawn: TilePos;
  readonly bonusSpawn: TilePos;
  readonly gateTile: TilePos;
  readonly lairCenter: TilePos;
  readonly dragonHeadSpawns: TilePos[];
  readonly totalCollectibles: number;
  private remainingCollectibles: number;

  constructor(config: LevelConfig) {
    this.config = config;
    this.cols = config.cols;
    this.rows = config.rows;
    this.tunnelRows =
      config.tunnelRows && config.tunnelRows.length > 0
        ? [...config.tunnelRows]
        : [config.tunnelRow];
    this.tiles = [];
    this.collectibles = [];
    this.dragonHeadSpawns = [];

    let playerSpawn: TilePos = { col: Math.floor(this.cols / 2), row: this.rows - 6 };
    let bonusSpawn: TilePos = { col: Math.floor(this.cols / 2), row: Math.floor(this.rows / 2) + 2 };
    let gateTile: TilePos = { col: Math.floor(this.cols / 2), row: Math.floor(this.rows / 2) - 1 };
    let lairCenter: TilePos = { col: Math.floor(this.cols / 2), row: Math.floor(this.rows / 2) };
    let total = 0;

    if (config.layout.length !== this.rows) {
      throw new Error(
        `Level ${config.id} maze height mismatch: expected ${this.rows}, got ${config.layout.length}`,
      );
    }

    for (let row = 0; row < this.rows; row++) {
      const line = config.layout[row];
      if (line.length !== this.cols) {
        throw new Error(
          `Level ${config.id} maze row ${row} width mismatch: expected ${this.cols}, got ${line.length}`,
        );
      }

      const tileRow: TileKind[] = [];
      const colRow: CollectibleKind[] = [];

      for (let col = 0; col < this.cols; col++) {
        const ch = line[col];
        switch (ch) {
          case '#':
            tileRow.push('WALL');
            colRow.push('NONE');
            break;
          case 'G':
            tileRow.push('GOLD_WALL');
            colRow.push('NONE');
            break;
          case '=':
            tileRow.push('GATE');
            colRow.push('NONE');
            gateTile = { col, row };
            break;
          case 'H':
            tileRow.push('LAIR');
            colRow.push('NONE');
            if (col === Math.floor(this.cols / 2)) {
              lairCenter = { col, row };
            }
            break;
          case '.':
            tileRow.push('FLOOR');
            colRow.push('STUD');
            total++;
            break;
          case 'D':
            tileRow.push('FLOOR');
            colRow.push('DRAGON_HEAD');
            this.dragonHeadSpawns.push({ col, row });
            total++;
            break;
          case 'P':
            tileRow.push('FLOOR');
            colRow.push('NONE');
            playerSpawn = { col, row };
            break;
          case 'B':
            tileRow.push('FLOOR');
            colRow.push('NONE');
            bonusSpawn = { col, row };
            break;
          case ' ':
          default:
            tileRow.push('FLOOR');
            colRow.push('NONE');
            break;
        }
      }

      this.tiles.push(tileRow);
      this.collectibles.push(colRow);
    }

    this.playerSpawn = playerSpawn;
    this.bonusSpawn = bonusSpawn;
    this.gateTile = gateTile;
    this.lairCenter = lairCenter;
    this.totalCollectibles = total;
    this.remainingCollectibles = total;
  }

  getRemainingCollectibles(): number {
    return this.remainingCollectibles;
  }

  getEatenCount(): number {
    return Math.max(0, this.totalCollectibles - this.remainingCollectibles);
  }

  getRemainingDragonHeads(): number {
    let count = 0;
    for (const pos of this.dragonHeadSpawns) {
      if (this.collectibles[pos.row][pos.col] === 'DRAGON_HEAD') {
        count++;
      }
    }
    return count;
  }

  respawnDragonHeads(): number {
    let restored = 0;
    for (const pos of this.dragonHeadSpawns) {
      if (this.collectibles[pos.row][pos.col] === 'NONE') {
        this.collectibles[pos.row][pos.col] = 'DRAGON_HEAD';
        this.remainingCollectibles++;
        restored++;
      }
    }
    return restored;
  }

  wrapCol(col: number): number {
    if (col < 0) return this.cols - 1;
    if (col >= this.cols) return 0;
    return col;
  }

  isWall(col: number, row: number): boolean {
    if (row < 0 || row >= this.rows) return true;
    if (col < 0 || col >= this.cols) {
      return !this.tunnelRows.includes(row);
    }
    const kind = this.tiles[row][col];
    return kind === 'WALL' || kind === 'GOLD_WALL';
  }

  getTile(col: number, row: number): TileKind {
    if (row < 0 || row >= this.rows) return 'WALL';
    if (col < 0 || col >= this.cols) {
      return this.tunnelRows.includes(row) ? 'FLOOR' : 'WALL';
    }
    return this.tiles[row][col];
  }

  isWalkableForPlayer(col: number, row: number): boolean {
    const kind = this.getTile(col, row);
    return kind === 'FLOOR';
  }

  isWalkableForMonster(col: number, row: number, canUseGate: boolean): boolean {
    const kind = this.getTile(col, row);
    if (kind === 'FLOOR') return true;
    if (kind === 'GATE' || kind === 'LAIR') return canUseGate;
    return false;
  }

  isTunnelTile(col: number, row: number): boolean {
    return this.tunnelRows.includes(row) && (col <= 2 || col >= this.cols - 3);
  }

  getCollectible(col: number, row: number): CollectibleKind {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return 'NONE';
    return this.collectibles[row][col];
  }

  consumeCollectible(col: number, row: number): CollectibleKind {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return 'NONE';
    const item = this.collectibles[row][col];
    if (item !== 'NONE') {
      this.collectibles[row][col] = 'NONE';
      this.remainingCollectibles = Math.max(0, this.remainingCollectibles - 1);
    }
    return item;
  }

  wrapContinuousX(x: number, y: number): number {
    if (!this.tunnelRows.includes(Math.round(y))) return x;
    if (x < -0.5) return this.cols - 0.5;
    if (x >= this.cols - 0.5) return -0.5;
    return x;
  }
}
