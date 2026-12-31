import type {
  BonusItem,
  BossEntity,
  BossProjectile,
  CharacterConfig,
  ElementalEffect,
  ElementalProjectile,
  FloatingText,
  LevelThemeId,
  MonsterConfig,
  MonsterEntity,
  Particle,
  PlayerState,
} from '../types.ts';
import type { Maze } from '../engine/maze.ts';
import {
  renderBonusBlade32,
  renderChristmasGift32,
  renderDragonForm32,
  renderDragonHead32,
  renderEatenCore32,
  renderFrightened32,
  renderLifeIcon32,
  renderLordGarmadon32,
  renderMonster32,
  renderNinja32,
  renderSantaHatOverlay32,
  renderSpinjitzu32,
} from './ninjago32Sprites.ts';

/** Logical 32-bit pixels per maze tile */
export const TILE_PX = 32;
/** 2x crisp integer render scale */
export const PIXEL_SCALE = 2;

interface LevelPalette {
  bg: string;
  floorA: string;
  floorB: string;
  mortar: string;
  dimple: string;
  lairOuter: string;
  lairInner: string;
  lairAccent: string;
  wallBase: string;
  wallMid: string;
  wallBright: string;
  wallDark: string;
  topTrimBright: string;
  topTrimBase: string;
  leftTrimBright: string;
  studRim: string;
  studBody: string;
  studTop: string;
  studShine: string;
  pillarBase: string;
  pillarMid: string;
  pillarBright: string;
  pillarDark: string;
  pillarCenter: string;
  gateRgba: string;
  gateCore: string;
}

const LEVEL_PALETTES: Record<LevelThemeId, LevelPalette> = {
  monastery: {
    bg: '#080c17',
    floorA: '#0c1221',
    floorB: '#0b101d',
    mortar: '#111a2e',
    dimple: '#131d33',
    lairOuter: '#0b1122',
    lairInner: '#131d38',
    lairAccent: '#1e2f59',
    wallBase: '#243357',
    wallMid: '#314575',
    wallBright: '#4b68ab',
    wallDark: '#121b33',
    topTrimBright: '#e03137',
    topTrimBase: '#a81c22',
    leftTrimBright: '#6588d6',
    studRim: '#16213d',
    studBody: '#364d85',
    studTop: '#4a68b0',
    studShine: '#8fb0f5',
    pillarBase: '#c48d12',
    pillarMid: '#e3ad24',
    pillarBright: '#ffdf6b',
    pillarDark: '#664303',
    pillarCenter: '#18b863',
    gateRgba: '35, 224, 123',
    gateCore: '#d4ffe8',
  },
  bamboo: {
    bg: '#06120c',
    floorA: '#0a1c13',
    floorB: '#091810',
    mortar: '#11291d',
    dimple: '#133022',
    lairOuter: '#091711',
    lairInner: '#122b1e',
    lairAccent: '#1c4530',
    wallBase: '#1b4a30',
    wallMid: '#266643',
    wallBright: '#3d9966',
    wallDark: '#0e291a',
    topTrimBright: '#7dffb6',
    topTrimBase: '#18b863',
    leftTrimBright: '#52c484',
    studRim: '#102e1d',
    studBody: '#296e48',
    studTop: '#3c9665',
    studShine: '#a3ffd0',
    pillarBase: '#9c6326',
    pillarMid: '#c48135',
    pillarBright: '#f5b867',
    pillarDark: '#52300e',
    pillarCenter: '#4ade80',
    gateRgba: '74, 222, 128',
    gateCore: '#dcfce7',
  },
  caves: {
    bg: '#120b07',
    floorA: '#1c120b',
    floorB: '#180f09',
    mortar: '#291a10',
    dimple: '#301f13',
    lairOuter: '#170e09',
    lairInner: '#291810',
    lairAccent: '#422719',
    wallBase: '#573724',
    wallMid: '#734a31',
    wallBright: '#9e6847',
    wallDark: '#2e1b10',
    topTrimBright: '#fbbf24',
    topTrimBase: '#d97706',
    leftTrimBright: '#c2845b',
    studRim: '#382215',
    studBody: '#784c32',
    studTop: '#9c6544',
    studShine: '#e3b08d',
    pillarBase: '#b45309',
    pillarMid: '#d97706',
    pillarBright: '#fde047',
    pillarDark: '#5c2604',
    pillarCenter: '#f97316',
    gateRgba: '251, 146, 60',
    gateCore: '#ffedd5',
  },
  frozen: {
    bg: '#06111c',
    floorA: '#0b1c2e',
    floorB: '#091829',
    mortar: '#112a45',
    dimple: '#153454',
    lairOuter: '#081726',
    lairInner: '#102c47',
    lairAccent: '#1b4770',
    wallBase: '#1d4d73',
    wallMid: '#296b9e',
    wallBright: '#4aa3db',
    wallDark: '#0f2b42',
    topTrimBright: '#f0f9ff',
    topTrimBase: '#7dd3fc',
    leftTrimBright: '#bae6fd',
    studRim: '#11324d',
    studBody: '#307cb5',
    studTop: '#56b1eb',
    studShine: '#ffffff',
    pillarBase: '#0284c7',
    pillarMid: '#38bdf8',
    pillarBright: '#e0f2fe',
    pillarDark: '#0c4a6e',
    pillarCenter: '#ffffff',
    gateRgba: '56, 189, 248',
    gateCore: '#e0f2fe',
  },
  fire_temple: {
    bg: '#140606',
    floorA: '#1f0a0a',
    floorB: '#1a0808',
    mortar: '#301010',
    dimple: '#3b1414',
    lairOuter: '#1a0707',
    lairInner: '#2e0e0e',
    lairAccent: '#4a1818',
    wallBase: '#4a1818',
    wallMid: '#6e2323',
    wallBright: '#a8362a',
    wallDark: '#240909',
    topTrimBright: '#fde047',
    topTrimBase: '#f97316',
    leftTrimBright: '#f87171',
    studRim: '#2e0d0d',
    studBody: '#7a2626',
    studTop: '#b03c2e',
    studShine: '#fca5a5',
    pillarBase: '#d97706',
    pillarMid: '#f59e0b',
    pillarBright: '#fef08a',
    pillarDark: '#78350f',
    pillarCenter: '#ef4444',
    gateRgba: '249, 115, 22',
    gateCore: '#fef08a',
  },
  storm_peak: {
    bg: '#080c1c',
    floorA: '#0e142e',
    floorB: '#0c1126',
    mortar: '#172047',
    dimple: '#1c2859',
    lairOuter: '#0b1024',
    lairInner: '#161f42',
    lairAccent: '#263673',
    wallBase: '#273566',
    wallMid: '#374c91',
    wallBright: '#5874cc',
    wallDark: '#131b38',
    topTrimBright: '#fef08a',
    topTrimBase: '#38bdf8',
    leftTrimBright: '#7dd3fc',
    studRim: '#182245',
    studBody: '#3d55a3',
    studTop: '#5e7be0',
    studShine: '#bae6fd',
    pillarBase: '#ca8a04',
    pillarMid: '#eab308',
    pillarBright: '#fef9c3',
    pillarDark: '#713f12',
    pillarCenter: '#38bdf8',
    gateRgba: '56, 189, 248',
    gateCore: '#fef9c3',
  },
  endless_sea: {
    bg: '#041217',
    floorA: '#071d24',
    floorB: '#06191f',
    mortar: '#0c2d38',
    dimple: '#0f3845',
    lairOuter: '#05181f',
    lairInner: '#0b2d38',
    lairAccent: '#134959',
    wallBase: '#0f4c5c',
    wallMid: '#156a80',
    wallBright: '#229bb8',
    wallDark: '#072933',
    topTrimBright: '#67e8f9',
    topTrimBase: '#06b6d4',
    leftTrimBright: '#22d3ee',
    studRim: '#09313d',
    studBody: '#16758c',
    studTop: '#26a5c2',
    studShine: '#a5f3fc',
    pillarBase: '#e11d48',
    pillarMid: '#f43f5e',
    pillarBright: '#fda4af',
    pillarDark: '#881337',
    pillarCenter: '#67e8f9',
    gateRgba: '34, 211, 238',
    gateCore: '#cffafe',
  },
  ninjago_city: {
    bg: '#090717',
    floorA: '#100c26',
    floorB: '#0d0a21',
    mortar: '#1a143d',
    dimple: '#21194d',
    lairOuter: '#0d0921',
    lairInner: '#19123b',
    lairAccent: '#2b2063',
    wallBase: '#272052',
    wallMid: '#392f78',
    wallBright: '#5e4fc2',
    wallDark: '#130f2b',
    topTrimBright: '#f472b6',
    topTrimBase: '#ec4899',
    leftTrimBright: '#34d399',
    studRim: '#181336',
    studBody: '#41358a',
    studTop: '#6353cf',
    studShine: '#c4b5fd',
    pillarBase: '#059669',
    pillarMid: '#10b981',
    pillarBright: '#6ee7b7',
    pillarDark: '#064e3b',
    pillarCenter: '#f472b6',
    gateRgba: '244, 114, 182',
    gateCore: '#fce7f3',
  },
  cursed_realm: {
    bg: '#0a0712',
    floorA: '#120d1f',
    floorB: '#0f0b1a',
    mortar: '#1e1633',
    dimple: '#261b40',
    lairOuter: '#0f0a1c',
    lairInner: '#1c1233',
    lairAccent: '#2f1f54',
    wallBase: '#311d4f',
    wallMid: '#482b73',
    wallBright: '#7246b5',
    wallDark: '#1a0e2b',
    topTrimBright: '#a3e635',
    topTrimBase: '#65a30d',
    leftTrimBright: '#c084fc',
    studRim: '#1f1133',
    studBody: '#523082',
    studTop: '#794ac2',
    studShine: '#d8b4fe',
    pillarBase: '#4d7c0f',
    pillarMid: '#84cc16',
    pillarBright: '#d9f99d',
    pillarDark: '#365314',
    pillarCenter: '#c084fc',
    gateRgba: '163, 230, 53',
    gateCore: '#ecfccb',
  },
  christmas: {
    bg: '#07141c',
    floorA: '#0d202b',
    floorB: '#0b1b26',
    mortar: '#163445',
    dimple: '#1c3f54',
    lairOuter: '#0b1c26',
    lairInner: '#143242',
    lairAccent: '#214d66',
    wallBase: '#14532d',
    wallMid: '#166534',
    wallBright: '#22c55e',
    wallDark: '#0a2e19',
    topTrimBright: '#ffffff',
    topTrimBase: '#dbeafe',
    leftTrimBright: '#bae6fd',
    studRim: '#0d361d',
    studBody: '#15803d',
    studTop: '#22c55e',
    studShine: '#bbf7d0',
    pillarBase: '#dc2626',
    pillarMid: '#ef4444',
    pillarBright: '#ffffff',
    pillarDark: '#7f1d1d',
    pillarCenter: '#facc15',
    gateRgba: '250, 204, 21',
    gateCore: '#fef9c3',
  },
  garmadon_boss: {
    bg: '#09040d',
    floorA: '#13091a',
    floorB: '#100717',
    mortar: '#220f30',
    dimple: '#2c133d',
    lairOuter: '#14081c',
    lairInner: '#240f33',
    lairAccent: '#3d1957',
    wallBase: '#271238',
    wallMid: '#3b1c54',
    wallBright: '#6b3299',
    wallDark: '#12071c',
    topTrimBright: '#ff2a4b',
    topTrimBase: '#991b1b',
    leftTrimBright: '#c084fc',
    studRim: '#180a24',
    studBody: '#482069',
    studTop: '#7636ab',
    studShine: '#e879f9',
    pillarBase: '#581c87',
    pillarMid: '#9333ea',
    pillarBright: '#f43f5e',
    pillarDark: '#2e1065',
    pillarCenter: '#ff1e3c',
    gateRgba: '192, 132, 252',
    gateCore: '#f5d0fe',
  },
};

function blitToTarget(target: HTMLCanvasElement, source: HTMLCanvasElement): void {
  target.width = source.width;
  target.height = source.height;
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.drawImage(source, 0, 0);
}

export function drawNinjaPreview32(target: HTMLCanvasElement, character: CharacterConfig): void {
  blitToTarget(target, renderNinja32(character.theme, 'DOWN', 0, 2));
}

export function drawDragonHeadPreview32(target: HTMLCanvasElement, character: CharacterConfig): void {
  blitToTarget(target, renderDragonHead32(character.theme, 0, 2));
}

export function drawMonsterPreview32(target: HTMLCanvasElement, monster: MonsterConfig): void {
  blitToTarget(target, renderMonster32(monster.id, monster.palette, 0, 2));
}

export function drawBossPreview32(target: HTMLCanvasElement): void {
  blitToTarget(target, renderLordGarmadon32(0, true, false, 2));
}

export function drawLifeIcon(target: HTMLCanvasElement, character: CharacterConfig): void {
  blitToTarget(target, renderLifeIcon32(character.theme, 2));
}

export class PixelRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly spriteCache = new Map<string, HTMLCanvasElement>();
  private staticMazeCanvas: HTMLCanvasElement | null = null;
  private cachedMazeKey = '';
  private snowflakes: Array<{ x: number; y: number; speed: number; drift: number; size: number }> = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to acquire 2D context for game canvas');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
  }

  resizeForMaze(maze: Maze): void {
    const w = maze.cols * TILE_PX * PIXEL_SCALE;
    const h = maze.rows * TILE_PX * PIXEL_SCALE;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.ctx.imageSmoothingEnabled = false;
    }
    this.canvas.style.aspectRatio = `${maze.cols} / ${maze.rows}`;
    this.buildStaticMazeCache(maze);
    if (maze.config.isChristmas && this.snowflakes.length === 0) {
      this.snowflakes = Array.from({ length: 72 }, () => ({
        x: Math.random(),
        y: Math.random(),
        speed: 0.035 + Math.random() * 0.055,
        drift: (Math.random() - 0.5) * 0.025,
        size: Math.random() < 0.45 ? 3 : 2,
      }));
    }
  }

  private getCached(key: string, factory: () => HTMLCanvasElement): HTMLCanvasElement {
    let cached = this.spriteCache.get(key);
    if (!cached) {
      cached = factory();
      this.spriteCache.set(key, cached);
    }
    return cached;
  }

  private buildStaticMazeCache(maze: Maze): void {
    const key = `${maze.config.id}_${maze.cols}x${maze.rows}_${maze.config.theme}`;
    if (this.cachedMazeKey === key && this.staticMazeCanvas) return;

    const pal = LEVEL_PALETTES[maze.config.theme] ?? LEVEL_PALETTES.monastery;
    const isChristmas = Boolean(maze.config.isChristmas);
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const off = document.createElement('canvas');
    off.width = maze.cols * tileSize;
    off.height = maze.rows * tileSize;
    const ctx = off.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, off.width, off.height);

    for (let row = 0; row < maze.rows; row++) {
      for (let col = 0; col < maze.cols; col++) {
        const tile = maze.getTile(col, row);
        const px = col * tileSize;
        const py = row * tileSize;

        if (tile === 'WALL' || tile === 'GOLD_WALL') {
          this.drawThemedBrickTile32(ctx, maze, pal, col, row, px, py, tile === 'GOLD_WALL', isChristmas);
        } else if (tile === 'LAIR') {
          ctx.fillStyle = pal.lairOuter;
          ctx.fillRect(px, py, tileSize, tileSize);
          ctx.fillStyle = pal.lairInner;
          ctx.fillRect(px + 2 * s, py + 2 * s, tileSize - 4 * s, tileSize - 4 * s);
          ctx.fillStyle = pal.lairAccent;
          ctx.fillRect(px + 4 * s, py + 4 * s, tileSize - 8 * s, s);
          ctx.fillRect(px + 4 * s, py + tileSize - 5 * s, tileSize - 8 * s, s);
          for (const [ox, oy] of [
            [7, 7],
            [21, 7],
            [7, 21],
            [21, 21],
          ]) {
            ctx.fillRect(px + ox * s, py + oy * s, 4 * s, 4 * s);
          }
        } else {
          ctx.fillStyle = (col + row) % 2 === 0 ? pal.floorA : pal.floorB;
          ctx.fillRect(px, py, tileSize, tileSize);

          ctx.fillStyle = pal.mortar;
          ctx.fillRect(px, py, tileSize, s);
          ctx.fillRect(px, py, s, tileSize);

          ctx.fillStyle = pal.dimple;
          for (const [ox, oy] of [
            [6, 6],
            [22, 6],
            [6, 22],
            [22, 22],
          ]) {
            ctx.fillRect(px + (ox + 1) * s, py + oy * s, 2 * s, 4 * s);
            ctx.fillRect(px + ox * s, py + (oy + 1) * s, 4 * s, 2 * s);
          }
        }
      }
    }

    // Glowing temple portal chevrons in all side wrap-around tunnels!
    for (const tunnelRow of maze.tunnelRows) {
      const tY = tunnelRow * tileSize + tileSize / 2;
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 1 ? pal.topTrimBright : pal.wallBright;
        ctx.fillRect((5 + i * 8) * s, tY - 2 * s, 4 * s, 4 * s);
        ctx.fillRect(off.width - (9 + i * 8) * s, tY - 2 * s, 4 * s, 4 * s);
      }
    }

    this.staticMazeCanvas = off;
    this.cachedMazeKey = key;
  }

  private drawThemedBrickTile32(
    ctx: CanvasRenderingContext2D,
    maze: Maze,
    pal: LevelPalette,
    col: number,
    row: number,
    px: number,
    py: number,
    isPillar: boolean,
    isChristmas: boolean,
  ): void {
    const s = PIXEL_SCALE;
    const size = TILE_PX * s;

    const topOpen = !maze.isWall(col, row - 1);
    const bottomOpen = !maze.isWall(col, row + 1);
    const leftOpen = !maze.isWall(col - 1, row);
    const rightOpen = !maze.isWall(col + 1, row);

    const base = isPillar ? pal.pillarBase : pal.wallBase;
    const midLight = isPillar ? pal.pillarMid : pal.wallMid;
    const bright = isPillar ? pal.pillarBright : pal.wallBright;
    const dark = isPillar ? pal.pillarDark : pal.wallDark;

    ctx.fillStyle = base;
    ctx.fillRect(px, py, size, size);

    // Candy-cane red & white diagonal stripes on Christmas Edition Pillars!
    if (isChristmas && isPillar) {
      ctx.fillStyle = '#ffffff';
      for (let k = -4; k < 10; k++) {
        const stripeX = px + k * 8 * s;
        ctx.fillRect(stripeX, py, 3 * s, size);
      }
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(px, py, size, 4 * s);
      ctx.fillRect(px, py + size - 4 * s, size, 4 * s);
    }

    ctx.fillStyle = midLight;
    ctx.fillRect(px + s, py + s, size - 2 * s, 2 * s);
    ctx.fillRect(px + s, py + s, 2 * s, size - 2 * s);

    ctx.fillStyle = dark;
    ctx.fillRect(px, py + size - 2 * s, size, 2 * s);
    ctx.fillRect(px + size - 2 * s, py, 2 * s, size);

    if (topOpen) {
      ctx.fillStyle = isPillar ? pal.pillarBright : pal.topTrimBright;
      ctx.fillRect(px, py, size, (isChristmas ? 3 : 2) * s);
      ctx.fillStyle = isPillar ? bright : pal.topTrimBase;
      ctx.fillRect(px, py + (isChristmas ? 3 : 2) * s, size, 2 * s);
      // Christmas icicle / snow drips along snow-capped evergreen wall tops!
      if (isChristmas && !isPillar) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(px + 4 * s, py + 5 * s, 3 * s, 2 * s);
        ctx.fillRect(px + 18 * s, py + 5 * s, 4 * s, 2 * s);
        ctx.fillRect(px + 25 * s, py + 5 * s, 2 * s, 3 * s);
      }
    }
    if (leftOpen) {
      ctx.fillStyle = isPillar ? pal.pillarBright : pal.leftTrimBright;
      ctx.fillRect(px, py, 2 * s, size);
      ctx.fillStyle = bright;
      ctx.fillRect(px + 2 * s, py, s, size);
    }
    if (bottomOpen) {
      ctx.fillStyle = '#070a14';
      ctx.fillRect(px, py + size - 2 * s, size, 2 * s);
      ctx.fillStyle = dark;
      ctx.fillRect(px, py + size - 4 * s, size, 2 * s);
    }
    if (rightOpen) {
      ctx.fillStyle = '#070a14';
      ctx.fillRect(px + size - 2 * s, py, 2 * s, size);
      ctx.fillStyle = dark;
      ctx.fillRect(px + size - 3 * s, py, s, size);
    }

    // 2x2 High-Detail 32-Bit Shaded Cylindrical LEGO Brick Studs!
    const studOffsets = [
      { ox: 6, oy: 6 },
      { ox: 18, oy: 6 },
      { ox: 6, oy: 18 },
      { ox: 18, oy: 18 },
    ];

    const studRim = isPillar ? pal.pillarDark : pal.studRim;
    const studBody = isPillar ? pal.pillarMid : pal.studBody;
    const studTop = isPillar ? pal.pillarBright : pal.studTop;
    const studShine = isPillar ? '#ffffff' : pal.studShine;

    for (const st of studOffsets) {
      const sx = px + st.ox * s;
      const sy = py + st.oy * s;

      ctx.fillStyle = studRim;
      ctx.fillRect(sx + 2 * s, sy + 7 * s, 5 * s, 2 * s);
      ctx.fillRect(sx + 7 * s, sy + 2 * s, 2 * s, 5 * s);
      ctx.fillRect(sx + s, sy + 6 * s, 7 * s, 2 * s);

      ctx.fillStyle = studBody;
      ctx.fillRect(sx + 2 * s, sy, 4 * s, 8 * s);
      ctx.fillRect(sx + s, sy + s, 6 * s, 6 * s);
      ctx.fillRect(sx, sy + 2 * s, 8 * s, 4 * s);

      ctx.fillStyle = studTop;
      ctx.fillRect(sx + 2 * s, sy + s, 4 * s, 5 * s);
      ctx.fillRect(sx + s, sy + 2 * s, 6 * s, 3 * s);

      ctx.fillStyle = studBody;
      ctx.fillRect(sx + 3 * s, sy + 3 * s, 2 * s, 2 * s);

      ctx.fillStyle = studShine;
      ctx.fillRect(sx + 2 * s, sy + s, 2 * s, s);
      ctx.fillRect(sx + s, sy + 2 * s, s, 2 * s);
    }

    // Accent Pillar Center Medallion Emblem
    if (isPillar) {
      ctx.fillStyle = dark;
      ctx.fillRect(px + 13 * s, py + 13 * s, 6 * s, 6 * s);
      ctx.fillStyle = '#fff3a1';
      ctx.fillRect(px + 14 * s, py + 14 * s, 4 * s, 4 * s);
      ctx.fillStyle = pal.pillarCenter;
      ctx.fillRect(px + 15 * s, py + 15 * s, 2 * s, 2 * s);
    }
  }

  renderFrame(params: {
    maze: Maze;
    character: CharacterConfig;
    player: PlayerState;
    monsters: MonsterEntity[];
    boss: BossEntity | null;
    elementalProjectiles: ElementalProjectile[];
    elementalEffects: ElementalEffect[];
    bossProjectiles: BossProjectile[];
    bonus: BonusItem;
    particles: Particle[];
    floatingTexts: FloatingText[];
    time: number;
    dragonFormWarning: boolean;
    dyingProgress: number;
    readyText: string | null;
    screenShake: number;
  }): void {
    const {
      maze,
      character,
      player,
      monsters,
      boss,
      elementalProjectiles,
      elementalEffects,
      bossProjectiles,
      bonus,
      particles,
      floatingTexts,
      time,
      dragonFormWarning,
      dyingProgress,
      readyText,
      screenShake,
    } = params;

    const ctx = this.ctx;
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const pal = LEVEL_PALETTES[maze.config.theme] ?? LEVEL_PALETTES.monastery;

    ctx.save();
    if (screenShake > 0.1) {
      const dx = Math.round((Math.random() - 0.5) * screenShake * 2 * s);
      const dy = Math.round((Math.random() - 0.5) * screenShake * 2 * s);
      ctx.translate(dx, dy);
    }

    // 1. Pre-rendered Themed LEGO Brick Maze
    if (this.staticMazeCanvas) {
      ctx.drawImage(this.staticMazeCanvas, 0, 0);
    }

    // 1b. Christmas Edition twinkling fairy lights along wall tops
    if (maze.config.isChristmas) {
      this.drawChristmasLights(ctx, maze, time);
    }

    // 2. Monster Lair Energy Gate
    this.drawLairGate(ctx, maze, pal, time);

    // 3. Collectibles (32-Bit Gold/Ornament LEGO Studs + Color-Matched LEGO Dragon Heads)
    this.drawCollectibles(ctx, maze, character, time);

    // 4. Bonus Artifact (Golden Dragon Blade or Festive Christmas Gift Box!)
    if (bonus.active) {
      this.drawBonusItem(ctx, bonus, character, Boolean(maze.config.isChristmas), time);
    }

    // 5. Elemental Weapon Area Effects (Quake Rings, Tidal Rings, Chain Lightning Bolts!)
    this.drawElementalEffects(ctx, elementalEffects, time);

    // 6. Elemental Monsters (with Frozen Ice Blocks & Christmas Santa Hats!)
    for (const monster of monsters) {
      this.drawMonster(ctx, monster, time, dragonFormWarning, Boolean(maze.config.isChristmas));
    }

    // 7. Final Boss: 4-Armed Lord Garmadon!
    if (boss && boss.hp > 0) {
      this.drawLordGarmadon(ctx, boss, time, player.dragonFormTimer > 0);
    }

    // 8. Active Ninja / Dragon Form / Spinjitzu Tornado
    this.drawPlayer(ctx, player, character, time, dragonFormWarning, dyingProgress);

    // 9. Active Elemental Projectiles & Lord Garmadon Dark Destruction Bolts
    this.drawElementalProjectiles(ctx, elementalProjectiles, time);
    this.drawBossProjectiles(ctx, bossProjectiles, time);

    // 10. Flying 32-Bit LEGO Brick & Stud Particles
    this.drawParticles(ctx, particles);

    // 11. Christmas Edition Falling Snowflakes!
    if (maze.config.isChristmas) {
      this.drawSnowfall(ctx, time);
    }

    // 12. Floating Pixel Score Popups
    this.drawFloatingTexts(ctx, floatingTexts);

    // 13. In-Maze Ready Banner
    if (readyText) {
      const cx = (maze.cols * tileSize) / 2;
      const cy = (maze.bonusSpawn.row + 0.5) * tileSize;
      const bannerW = Math.min(maze.cols * tileSize - 32, 540);
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 23, 0.92)';
      ctx.fillRect(cx - bannerW / 2, cy - 34, bannerW, 68);
      ctx.strokeStyle = maze.config.isBossLevel ? '#c084fc' : character.theme.primary;
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - bannerW / 2, cy - 34, bannerW, 68);
      ctx.font = 'bold 24px "Press Start 2P", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#090d18';
      ctx.fillText(readyText, cx + 3, cy + 4);
      ctx.fillStyle = maze.config.isBossLevel ? '#f5d0fe' : character.theme.highlight;
      ctx.fillText(readyText, cx, cy + 1);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawChristmasLights(ctx: CanvasRenderingContext2D, maze: Maze, time: number): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const bulbColors = ['#ef4444', '#facc15', '#38bdf8', '#4ade80'];
    const phase = Math.floor(time * 3);

    for (let row = 0; row < maze.rows; row++) {
      for (let col = 0; col < maze.cols; col++) {
        if (maze.getTile(col, row) !== 'GOLD_WALL') continue;
        const px = col * tileSize;
        const py = row * tileSize;
        const c1 = bulbColors[(col + row + phase) % bulbColors.length];
        const c2 = bulbColors[(col + row + phase + 2) % bulbColors.length];
        ctx.fillStyle = c1;
        ctx.fillRect(px + 3 * s, py + 3 * s, 4 * s, 4 * s);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + 4 * s, py + 4 * s, 2 * s, 2 * s);
        ctx.fillStyle = c2;
        ctx.fillRect(px + 25 * s, py + 3 * s, 4 * s, 4 * s);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + 26 * s, py + 4 * s, 2 * s, 2 * s);
      }
    }
  }

  private drawSnowfall(ctx: CanvasRenderingContext2D, time: number): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const s = PIXEL_SCALE;
    ctx.save();
    for (let i = 0; i < this.snowflakes.length; i++) {
      const f = this.snowflakes[i];
      const yNorm = (f.y + time * f.speed) % 1;
      const xNorm = (f.x + Math.sin(time * 1.4 + i) * 0.015 + time * f.drift + 10) % 1;
      const px = Math.round(xNorm * w);
      const py = Math.round(yNorm * h);
      const sz = f.size * s;
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px, py, sz, sz);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(px - s, py, sz + 2 * s, s);
    }
    ctx.restore();
  }

  private drawLairGate(
    ctx: CanvasRenderingContext2D,
    maze: Maze,
    pal: LevelPalette,
    time: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const px = maze.gateTile.col * tileSize;
    const py = maze.gateTile.row * tileSize;
    const pulse = 0.65 + 0.35 * Math.sin(time * 8);

    ctx.fillStyle = '#946205';
    ctx.fillRect(px, py + 10 * s, 5 * s, 12 * s);
    ctx.fillRect(px + 27 * s, py + 10 * s, 5 * s, 12 * s);
    ctx.fillStyle = '#ffe270';
    ctx.fillRect(px + s, py + 11 * s, 3 * s, 10 * s);
    ctx.fillRect(px + 28 * s, py + 11 * s, 3 * s, 10 * s);

    ctx.fillStyle = `rgba(${pal.gateRgba}, ${pulse.toFixed(2)})`;
    ctx.fillRect(px + 5 * s, py + 12 * s, 22 * s, 8 * s);
    ctx.fillStyle = pal.gateCore;
    ctx.fillRect(px + 5 * s, py + 14 * s, 22 * s, 4 * s);
    const sparkX = px + (6 + (Math.floor(time * 28) % 18)) * s;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sparkX, py + 13 * s, 3 * s, 6 * s);
  }

  private drawCollectibles(
    ctx: CanvasRenderingContext2D,
    maze: Maze,
    character: CharacterConfig,
    time: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const isChristmas = Boolean(maze.config.isChristmas);
    const dragonFrame = Math.floor(time * 4) % 2;
    const dragonSprite = this.getCached(
      `dragon_head32_${character.id}_${dragonFrame}`,
      () => renderDragonHead32(character.theme, dragonFrame, PIXEL_SCALE),
    );

    const studTwinkle = Math.floor(time * 6);

    for (let row = 0; row < maze.rows; row++) {
      for (let col = 0; col < maze.cols; col++) {
        const item = maze.getCollectible(col, row);
        if (item === 'NONE') continue;

        const px = col * tileSize;
        const py = row * tileSize;

        if (item === 'STUD') {
          const sx = px + 11 * s;
          const sy = py + 11 * s;

          // On Christmas Edition, alternate gleaming festive Gold, Crimson & Emerald holiday studs!
          const ornamentPick = (col + row) % 3;
          const outerC = isChristmas
            ? ornamentPick === 0
              ? '#b91c1c'
              : ornamentPick === 1
                ? '#15803d'
                : '#c48d12'
            : '#c48d12';
          const midC = isChristmas
            ? ornamentPick === 0
              ? '#ef4444'
              : ornamentPick === 1
                ? '#22c55e'
                : '#f6c324'
            : '#f6c324';
          const topC = isChristmas
            ? ornamentPick === 0
              ? '#fca5a5'
              : ornamentPick === 1
                ? '#86efac'
                : '#ffe885'
            : '#ffe885';

          ctx.fillStyle = '#291a04';
          ctx.fillRect(sx + 2 * s, sy + 9 * s, 7 * s, 2 * s);
          ctx.fillRect(sx + 9 * s, sy + 2 * s, 2 * s, 7 * s);

          ctx.fillStyle = outerC;
          ctx.fillRect(sx + 2 * s, sy, 6 * s, 10 * s);
          ctx.fillRect(sx + s, sy + s, 8 * s, 8 * s);
          ctx.fillRect(sx, sy + 2 * s, 10 * s, 6 * s);

          ctx.fillStyle = midC;
          ctx.fillRect(sx + 2 * s, sy + s, 6 * s, 7 * s);
          ctx.fillRect(sx + s, sy + 2 * s, 8 * s, 5 * s);

          ctx.fillStyle = topC;
          ctx.fillRect(sx + 3 * s, sy + 2 * s, 4 * s, 4 * s);

          const isSparkle = (col * 3 + row * 5 + studTwinkle) % 13 === 0;
          ctx.fillStyle = isSparkle ? '#ffffff' : '#fff7c4';
          ctx.fillRect(sx + 2 * s, sy + 2 * s, 2 * s, 2 * s);
        } else if (item === 'DRAGON_HEAD') {
          const cx = px + tileSize / 2;
          const cy = py + tileSize / 2;
          const bob = Math.round(Math.sin(time * 5 + col + row) * 2.5) * s;
          const auraRadius = (16 + Math.sin(time * 6) * 3) * s;

          ctx.save();
          ctx.fillStyle = character.theme.primary;
          ctx.globalAlpha = 0.22 + 0.12 * Math.sin(time * 6);
          ctx.beginPath();
          ctx.arc(cx, cy + bob, auraRadius, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = character.theme.accent;
          ctx.globalAlpha = 0.5 + 0.25 * Math.cos(time * 6);
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.arc(cx, cy + bob, auraRadius - 2 * s, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.drawImage(
            dragonSprite,
            Math.round(cx - dragonSprite.width / 2),
            Math.round(cy - dragonSprite.height / 2 + bob),
          );
        }
      }
    }
  }

  private drawBonusItem(
    ctx: CanvasRenderingContext2D,
    bonus: BonusItem,
    character: CharacterConfig,
    isChristmas: boolean,
    time: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const cx = (bonus.col + 0.5) * tileSize;
    const cy = (bonus.row + 0.5) * tileSize;
    const bob = Math.round(Math.sin(time * 7) * 3) * s;

    if (bonus.timer < 2.5 && Math.floor(time * 12) % 2 === 0) return;

    const sprite = isChristmas
      ? this.getCached('christmas_gift32', () => renderChristmasGift32(PIXEL_SCALE))
      : this.getCached(`bonus_blade32_${character.id}`, () =>
          renderBonusBlade32(character.theme, PIXEL_SCALE),
        );

    ctx.save();
    ctx.fillStyle = isChristmas ? '#facc15' : character.theme.accent;
    ctx.globalAlpha = 0.28 + 0.16 * Math.sin(time * 8);
    ctx.beginPath();
    ctx.arc(cx, cy + bob, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(
      sprite,
      Math.round(cx - sprite.width / 2),
      Math.round(cy - sprite.height / 2 + bob),
    );
  }

  private drawElementalEffects(
    ctx: CanvasRenderingContext2D,
    effects: ElementalEffect[],
    time: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;

    for (const fx of effects) {
      const alpha = Math.max(0, Math.min(1, fx.life / fx.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;

      if (fx.kind === 'RING') {
        const cx = (fx.x + 0.5) * tileSize;
        const cy = (fx.y + 0.5) * tileSize;
        const r = fx.radius * tileSize;

        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 6 * s;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = fx.highlight;
        ctx.lineWidth = 2.5 * s;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2, r - 3 * s), 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = fx.color;
        ctx.globalAlpha = alpha * 0.16;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'LIGHTNING_ARC' && fx.points && fx.points.length >= 2) {
        // Jagged crackling Chain Lightning arcs between Jay and zapped enemies!
        for (let i = 0; i < fx.points.length - 1; i++) {
          const p0 = fx.points[i];
          const p1 = fx.points[i + 1];
          const x0 = (p0.x + 0.5) * tileSize;
          const y0 = (p0.y + 0.5) * tileSize;
          const x1 = (p1.x + 0.5) * tileSize;
          const y1 = (p1.y + 0.5) * tileSize;

          const segments = 6;
          const pts: Array<[number, number]> = [[x0, y0]];
          for (let j = 1; j < segments; j++) {
            const t = j / segments;
            const jitter = Math.sin(time * 90 + i * 7 + j * 13) * 14 * s;
            const nx = -(y1 - y0);
            const ny = x1 - x0;
            const len = Math.max(1, Math.hypot(nx, ny));
            pts.push([
              x0 + (x1 - x0) * t + (nx / len) * jitter,
              y0 + (y1 - y0) * t + (ny / len) * jitter,
            ]);
          }
          pts.push([x1, y1]);

          // Outer electric blue glow
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 6 * s;
          ctx.beginPath();
          pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.stroke();

          // Inner crackling yellow-white core
          ctx.strokeStyle = fx.highlight;
          ctx.lineWidth = 2.5 * s;
          ctx.beginPath();
          pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.stroke();

          // Impact spark burst at target
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x1, y1, 10 * s * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  private drawElementalProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: ElementalProjectile[],
    time: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;

    for (const proj of projectiles) {
      const cx = (proj.x + 0.5) * tileSize;
      const cy = (proj.y + 0.5) * tileSize;
      ctx.save();

      if (proj.kind === 'FIREBALL') {
        // Blazing pixel fireball with pulsing core & fiery tail!
        const pulse = (13 + Math.sin(time * 35) * 2.5) * s;
        ctx.fillStyle = '#ef4444';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(cx, cy, pulse + 4 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, cy, pulse * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 3 * s, cy - 3 * s, 6 * s, 6 * s);
      } else if (proj.kind === 'CRYO_BEAM') {
        // Faceted Glacial Ice Diamond Lance!
        const r = 14 * s;
        ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
        ctx.beginPath();
        ctx.arc(cx, cy, r + 4 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.55);
        ctx.lineTo(cx + r * 0.55, cy);
        ctx.lineTo(cx, cy + r * 0.55);
        ctx.lineTo(cx - r * 0.55, cy);
        ctx.closePath();
        ctx.fill();
      } else if (proj.kind === 'TIDAL_SURGE') {
        // Surging Ocean Wave Crest!
        const r = (15 + Math.sin(time * 24) * 2) * s;
        ctx.fillStyle = 'rgba(6, 182, 212, 0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy, r + 4 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#cffafe';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.kind === 'OBJECT_DISC') {
        // Spinning Blaze-Orange Object Spinjitzu Boomerang Disc!
        const spin = time * 26;
        ctx.translate(cx, cy);
        ctx.rotate(spin);
        ctx.fillStyle = '#ff821c';
        ctx.fillRect(-13 * s, -4 * s, 26 * s, 8 * s);
        ctx.fillRect(-4 * s, -13 * s, 8 * s, 26 * s);
        ctx.fillStyle = '#fff4a3';
        ctx.fillRect(-6 * s, -6 * s, 12 * s, 12 * s);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(-3 * s, -3 * s, 6 * s, 6 * s);
      } else {
        // Golden Energy Orb or Lightning Bolt Orb
        const r = (13 + Math.sin(time * 30) * 2) * s;
        ctx.fillStyle = proj.color;
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = proj.highlight;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 3 * s, cy - 3 * s, 6 * s, 6 * s);
      }

      ctx.restore();
    }
  }

  private drawBossProjectiles(
    ctx: CanvasRenderingContext2D,
    bolts: BossProjectile[],
    time: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;

    for (const b of bolts) {
      const cx = (b.x + 0.5) * tileSize;
      const cy = (b.y + 0.5) * tileSize;
      const pulse = (10 + Math.sin(time * 32 + b.id) * 2) * s;

      ctx.save();
      ctx.fillStyle = 'rgba(147, 51, 234, 0.42)';
      ctx.beginPath();
      ctx.arc(cx, cy, pulse + 4 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#9333ea';
      ctx.beginPath();
      ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff1e3c';
      ctx.beginPath();
      ctx.arc(cx, cy, pulse * 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 2 * s, cy - 2 * s, 4 * s, 4 * s);
      ctx.restore();
    }
  }

  private drawLordGarmadon(
    ctx: CanvasRenderingContext2D,
    boss: BossEntity,
    time: number,
    dragonVulnerable: boolean,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const cx = (boss.x + 0.5) * tileSize;
    const cy = (boss.y + 0.5) * tileSize;
    const frame = Math.floor(boss.animTime * 8) % 4;
    const hitFlash = boss.hitFlashTimer > 0 && Math.floor(time * 24) % 2 === 0;

    // Sinister Oni Aura (shifts to bright purple-gold telegraph ring right before firing Dark Bolts!)
    ctx.save();
    if (boss.telegraphTimer > 0) {
      const r = (24 + Math.sin(time * 42) * 5) * s;
      ctx.strokeStyle = '#ff1e3c';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(217, 70, 239, 0.28)';
      ctx.fill();
    } else {
      const auraR = (22 + Math.sin(time * 8) * 3) * s;
      ctx.fillStyle = dragonVulnerable ? '#60a5fa' : boss.enraged ? '#d946ef' : '#9333ea';
      ctx.globalAlpha = dragonVulnerable ? 0.34 : boss.enraged ? 0.32 : 0.22;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const sprite = this.getCached(
      `garmadon32_${frame}_${boss.enraged ? 'e' : 'n'}_${hitFlash ? 'h' : 'o'}`,
      () => renderLordGarmadon32(frame, boss.enraged, hitFlash, PIXEL_SCALE),
    );

    const jitter = boss.stunTimer > 0 ? Math.round(Math.sin(time * 46) * 3) * s : 0;
    ctx.drawImage(
      sprite,
      Math.round(cx - sprite.width / 2) + jitter,
      Math.round(cy - sprite.height / 2),
    );

    // Frozen crystal ice block if Zane froze Lord Garmadon!
    if (boss.frozenTimer > 0) {
      this.drawIceCage(ctx, cx, cy, 22 * s);
    }

    // Floating compact Boss HP Bar right above Lord Garmadon's helmet!
    const barW = 44 * s;
    const barH = 5 * s;
    const bx = Math.round(cx - barW / 2);
    const by = Math.round(cy - 28 * s);
    ctx.fillStyle = '#090612';
    ctx.fillRect(bx - s, by - s, barW + 2 * s, barH + 2 * s);
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(bx, by, barW, barH);
    const ratio = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
    ctx.fillStyle = boss.enraged ? '#ff1e3c' : '#c084fc';
    ctx.fillRect(bx, by, Math.round(barW * ratio), barH);
  }

  private drawIceCage(ctx: CanvasRenderingContext2D, cx: number, cy: number, half: number): void {
    const s = PIXEL_SCALE;
    ctx.save();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.34)';
    ctx.fillRect(cx - half, cy - half, half * 2, half * 2);
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 2 * s;
    ctx.strokeRect(cx - half, cy - half, half * 2, half * 2);
    // Diagonal crystal glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(cx - half + 3 * s, cy - half + 3 * s, 5 * s, 3 * s);
    ctx.fillRect(cx - half + 3 * s, cy - half + 6 * s, 3 * s, 5 * s);
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    character: CharacterConfig,
    time: number,
    dragonFormWarning: boolean,
    dyingProgress: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const cx = (player.x + 0.5) * tileSize;
    const cy = (player.y + 0.5) * tileSize;

    if (dyingProgress > 0) {
      const scale = Math.max(0.05, 1 - dyingProgress);
      const sprite = this.getCached(`ninja32_${character.id}_DOWN_0`, () =>
        renderNinja32(character.theme, 'DOWN', 0, PIXEL_SCALE),
      );
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(dyingProgress * Math.PI * 4);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.max(0, 1 - dyingProgress);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
      return;
    }

    // Brief elemental weapon cast glow ring
    if (player.weaponCastTimer > 0) {
      ctx.save();
      ctx.strokeStyle = character.weapon.highlight;
      ctx.globalAlpha = Math.min(1, player.weaponCastTimer * 4);
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, 20 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (player.spinjitzuTimer > 0) {
      const frame = Math.floor(time * 24) % 6;
      const sprite = this.getCached(`spinjitzu32_${character.id}_${frame}`, () =>
        renderSpinjitzu32(character.theme, frame, PIXEL_SCALE),
      );

      ctx.save();
      const pulse = 24 * s + Math.sin(time * 38) * 3 * s;
      ctx.fillStyle = character.theme.vortexOuter;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = character.theme.accent;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, pulse + 2 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.drawImage(sprite, Math.round(cx - sprite.width / 2), Math.round(cy - sprite.height / 2));
      return;
    }

    if (player.dragonFormTimer > 0) {
      const wingFrame = Math.floor(time * 10) % 4;
      const flashBlink = dragonFormWarning && Math.floor(time * 14) % 2 === 0;
      const sprite = this.getCached(
        `dragon_form32_${character.id}_${wingFrame}_${flashBlink ? 'w' : 'n'}`,
        () => renderDragonForm32(character.theme, wingFrame, flashBlink, PIXEL_SCALE),
      );

      ctx.save();
      const auraR = (22 + Math.sin(time * 10) * 2.5) * s;
      ctx.fillStyle = flashBlink ? '#ffffff' : character.theme.primary;
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = character.theme.accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = s;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR + 2 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.drawImage(sprite, Math.round(cx - sprite.width / 2), Math.round(cy - sprite.height / 2));
      return;
    }

    const walkFrame = player.dir === 'NONE' ? 0 : Math.floor(player.animTime * 10) % 4;
    const sprite = this.getCached(
      `ninja32_${character.id}_${player.facing}_${walkFrame}`,
      () => renderNinja32(character.theme, player.facing, walkFrame, PIXEL_SCALE),
    );
    ctx.drawImage(sprite, Math.round(cx - sprite.width / 2), Math.round(cy - sprite.height / 2));
  }

  private drawMonster(
    ctx: CanvasRenderingContext2D,
    monster: MonsterEntity,
    time: number,
    dragonWarning: boolean,
    isChristmas: boolean,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const cx = (monster.x + 0.5) * tileSize;
    const cy = (monster.y + 0.5) * tileSize;
    const frame = Math.floor(monster.animTime * 8) % 4;

    if (monster.mode === 'EATEN') {
      const sprite = this.getCached(`eaten32_${monster.config.id}_${frame % 2}`, () =>
        renderEatenCore32(monster.config.palette, frame % 2, PIXEL_SCALE),
      );
      ctx.drawImage(sprite, Math.round(cx - sprite.width / 2), Math.round(cy - sprite.height / 2));
      return;
    }

    if (monster.mode === 'FRIGHTENED') {
      const flashWhite = dragonWarning && Math.floor(time * 12) % 2 === 0;
      const sprite = this.getCached(
        `fright32_${frame % 2}_${flashWhite ? 'w' : 'b'}`,
        () => renderFrightened32(frame % 2, flashWhite, PIXEL_SCALE),
      );
      ctx.drawImage(sprite, Math.round(cx - sprite.width / 2), Math.round(cy - sprite.height / 2));
      return;
    }

    const sprite = this.getCached(`monster32_${monster.config.id}_${frame}`, () =>
      renderMonster32(monster.config.id, monster.config.palette, frame, PIXEL_SCALE),
    );

    ctx.save();
    ctx.fillStyle = monster.config.palette.core;
    ctx.globalAlpha = monster.stunTimer > 0 ? 0.45 : 0.18;
    ctx.beginPath();
    ctx.arc(cx, cy + 4 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const stunJitter =
      monster.stunTimer > 0 && monster.frozenTimer <= 0
        ? Math.round(Math.sin(time * 48) * 3) * s
        : 0;
    ctx.drawImage(
      sprite,
      Math.round(cx - sprite.width / 2) + stunJitter,
      Math.round(cy - sprite.height / 2),
    );

    // Cute festive Santa Hats on Elemental Monsters in Christmas Edition!
    if (isChristmas) {
      const hat = this.getCached('santa_hat32', () => renderSantaHatOverlay32(PIXEL_SCALE));
      ctx.drawImage(
        hat,
        Math.round(cx - hat.width / 2 + 2 * s) + stunJitter,
        Math.round(cy - sprite.height / 2 - 7 * s),
      );
    }

    if (monster.frozenTimer > 0) {
      this.drawIceCage(ctx, cx, cy, 17 * s);
    } else if (monster.stunTimer > 0) {
      const starX = cx + Math.cos(time * 16) * 10 * s;
      const starY = cy - 17 * s;
      ctx.fillStyle = '#fff4a3';
      ctx.fillRect(Math.round(starX), Math.round(starY), 4 * s, 4 * s);
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    const s = PIXEL_SCALE;
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      const x = Math.round(p.x * s);
      const y = Math.round(p.y * s);
      const sz = Math.max(2, Math.round(p.size * s));

      if (p.shape === 'BRICK') {
        ctx.fillStyle = '#0c101b';
        ctx.fillRect(x - s, y - s, sz + 2 * s, sz + 2 * s);
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, sz, sz);
        if (p.highlight) {
          ctx.fillStyle = p.highlight;
          ctx.fillRect(x, y, sz, Math.max(s, Math.floor(sz / 3)));
        }
      } else if (p.shape === 'STUD') {
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, sz, sz);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, Math.max(s, Math.floor(sz / 2)), Math.max(s, Math.floor(sz / 2)));
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, sz, sz);
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    const s = PIXEL_SCALE;
    ctx.save();
    ctx.font = 'bold 20px "Press Start 2P", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const ft of texts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      const x = Math.round(ft.x * s);
      const y = Math.round(ft.y * s);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#090d18';
      ctx.fillText(ft.text, x + 3, y + 3);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, x, y);
    }
    ctx.restore();
  }
}
