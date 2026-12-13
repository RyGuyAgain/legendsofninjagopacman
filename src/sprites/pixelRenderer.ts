import type {
  BonusItem,
  CharacterConfig,
  FloatingText,
  MonsterConfig,
  MonsterEntity,
  Particle,
  PlayerState,
} from '../types.ts';
import type { Maze } from '../engine/maze.ts';
import {
  renderBonusBlade32,
  renderDragonForm32,
  renderDragonHead32,
  renderEatenCore32,
  renderFrightened32,
  renderLifeIcon32,
  renderMonster32,
  renderNinja32,
  renderSpinjitzu32,
} from './ninjago32Sprites.ts';

/** Logical 32-bit pixels per maze tile */
export const TILE_PX = 32;
/** 2x crisp integer render scale -> 1216 x 1344 razor-sharp pixel canvas */
export const PIXEL_SCALE = 2;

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

export function drawLifeIcon(target: HTMLCanvasElement, character: CharacterConfig): void {
  blitToTarget(target, renderLifeIcon32(character.theme, 2));
}

export class PixelRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly spriteCache = new Map<string, HTMLCanvasElement>();
  private staticMazeCanvas: HTMLCanvasElement | null = null;
  private cachedMazeId = -1;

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
    this.buildStaticMazeCache(maze);
  }

  private getCached(key: string, factory: () => HTMLCanvasElement): HTMLCanvasElement {
    let cached = this.spriteCache.get(key);
    if (!cached) {
      cached = factory();
      this.spriteCache.set(key, cached);
    }
    return cached;
  }

  /**
   * Pre-renders the 32-bit LEGO Monastery of Spinjitzu Courtyard & Studded Brick Walls.
   */
  private buildStaticMazeCache(maze: Maze): void {
    if (this.cachedMazeId === maze.config.id && this.staticMazeCanvas) return;

    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const off = document.createElement('canvas');
    off.width = maze.cols * tileSize;
    off.height = maze.rows * tileSize;
    const ctx = off.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#080c17';
    ctx.fillRect(0, 0, off.width, off.height);

    for (let row = 0; row < maze.rows; row++) {
      for (let col = 0; col < maze.cols; col++) {
        const tile = maze.getTile(col, row);
        const px = col * tileSize;
        const py = row * tileSize;

        if (tile === 'WALL' || tile === 'GOLD_WALL') {
          this.drawMonasteryBrickTile32(ctx, maze, col, row, px, py, tile === 'GOLD_WALL');
        } else if (tile === 'LAIR') {
          // Sacred Elemental Monster Lair floor
          ctx.fillStyle = '#0b1122';
          ctx.fillRect(px, py, tileSize, tileSize);
          ctx.fillStyle = '#131d38';
          ctx.fillRect(px + 2 * s, py + 2 * s, tileSize - 4 * s, tileSize - 4 * s);
          // Subtle dojo rune border & baseplate studs
          ctx.fillStyle = '#1b294d';
          ctx.fillRect(px + 4 * s, py + 4 * s, tileSize - 8 * s, s);
          ctx.fillRect(px + 4 * s, py + tileSize - 5 * s, tileSize - 8 * s, s);
          ctx.fillStyle = '#1e2f59';
          for (const [ox, oy] of [
            [7, 7],
            [21, 7],
            [7, 21],
            [21, 21],
          ]) {
            ctx.fillRect(px + ox * s, py + oy * s, 4 * s, 4 * s);
          }
        } else {
          // Monastery Courtyard Flagstone LEGO Baseplate
          ctx.fillStyle = (col + row) % 2 === 0 ? '#0c1221' : '#0b101d';
          ctx.fillRect(px, py, tileSize, tileSize);

          // Crisp stone mortar seam lines
          ctx.fillStyle = '#111a2e';
          ctx.fillRect(px, py, tileSize, s);
          ctx.fillRect(px, py, s, tileSize);

          // Subtle 32-bit recessed circular LEGO baseplate dimples
          ctx.fillStyle = '#131d33';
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

    // Glowing temple portal chevrons in side wrap-around tunnels
    const tY = maze.config.tunnelRow * tileSize + tileSize / 2;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? '#f2be22' : '#3d5a99';
      ctx.fillRect((5 + i * 8) * s, tY - 2 * s, 4 * s, 4 * s);
      ctx.fillRect(off.width - (9 + i * 8) * s, tY - 2 * s, 4 * s, 4 * s);
    }

    this.staticMazeCanvas = off;
    this.cachedMazeId = maze.config.id;
  }

  private drawMonasteryBrickTile32(
    ctx: CanvasRenderingContext2D,
    maze: Maze,
    col: number,
    row: number,
    px: number,
    py: number,
    isGoldPillar: boolean,
  ): void {
    const s = PIXEL_SCALE;
    const size = TILE_PX * s;

    const topOpen = !maze.isWall(col, row - 1);
    const bottomOpen = !maze.isWall(col, row + 1);
    const leftOpen = !maze.isWall(col - 1, row);
    const rightOpen = !maze.isWall(col + 1, row);

    // Show-accurate Ninjago Monastery palette:
    // Deep temple stone-blue bricks with crimson pagoda lacquer accents & pearl-gold pillars!
    const base = isGoldPillar ? '#c48d12' : '#243357';
    const midLight = isGoldPillar ? '#e3ad24' : '#314575';
    const bright = isGoldPillar ? '#ffdf6b' : '#4b68ab';
    const dark = isGoldPillar ? '#664303' : '#121b33';
    const lacquerRed = '#a81c22';
    const lacquerBright = '#e03137';

    // Base plastic brick fill
    ctx.fillStyle = base;
    ctx.fillRect(px, py, size, size);

    // 32-bit multi-step bevel edges
    ctx.fillStyle = midLight;
    ctx.fillRect(px + s, py + s, size - 2 * s, 2 * s);
    ctx.fillRect(px + s, py + s, 2 * s, size - 2 * s);

    ctx.fillStyle = dark;
    ctx.fillRect(px, py + size - 2 * s, size, 2 * s);
    ctx.fillRect(px + size - 2 * s, py, 2 * s, size);

    // Crisp Monastery Lacquer & Stone Corridor Trim on Exposed Faces
    if (topOpen) {
      ctx.fillStyle = isGoldPillar ? '#fff4b8' : lacquerBright;
      ctx.fillRect(px, py, size, 2 * s);
      ctx.fillStyle = isGoldPillar ? bright : lacquerRed;
      ctx.fillRect(px, py + 2 * s, size, 2 * s);
    }
    if (leftOpen) {
      ctx.fillStyle = isGoldPillar ? '#fff4b8' : '#6588d6';
      ctx.fillRect(px, py, 2 * s, size);
      ctx.fillStyle = bright;
      ctx.fillRect(px + 2 * s, py, s, size);
    }
    if (bottomOpen) {
      ctx.fillStyle = '#070a14';
      ctx.fillRect(px, py + size - 2 * s, size, 2 * s);
      ctx.fillStyle = isGoldPillar ? '#7d5205' : '#15203b';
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

    const studRim = isGoldPillar ? '#8c5f08' : '#16213d';
    const studBody = isGoldPillar ? '#f0bc2e' : '#364d85';
    const studTop = isGoldPillar ? '#ffe270' : '#4a68b0';
    const studShine = isGoldPillar ? '#ffffff' : '#8fb0f5';

    for (const st of studOffsets) {
      const sx = px + st.ox * s;
      const sy = py + st.oy * s;

      // Circular drop shadow underneath stud
      ctx.fillStyle = studRim;
      ctx.fillRect(sx + 2 * s, sy + 7 * s, 5 * s, 2 * s);
      ctx.fillRect(sx + 7 * s, sy + 2 * s, 2 * s, 5 * s);
      ctx.fillRect(sx + s, sy + 6 * s, 7 * s, 2 * s);

      // Cylindrical stud wall (8x8 octagonal/round silhouette)
      ctx.fillStyle = studBody;
      ctx.fillRect(sx + 2 * s, sy, 4 * s, 8 * s);
      ctx.fillRect(sx + s, sy + s, 6 * s, 6 * s);
      ctx.fillRect(sx, sy + 2 * s, 8 * s, 4 * s);

      // Raised stud top cap
      ctx.fillStyle = studTop;
      ctx.fillRect(sx + 2 * s, sy + s, 4 * s, 5 * s);
      ctx.fillRect(sx + s, sy + 2 * s, 6 * s, 3 * s);

      // Subtle engraved inner LEGO stud ring shadow
      ctx.fillStyle = studBody;
      ctx.fillRect(sx + 3 * s, sy + 3 * s, 2 * s, 2 * s);

      // Glossy top-left plastic highlight crescent
      ctx.fillStyle = studShine;
      ctx.fillRect(sx + 2 * s, sy + s, 2 * s, s);
      ctx.fillRect(sx + s, sy + 2 * s, s, 2 * s);
    }

    // Gold Monastery Pillar Center Medallion Emblem
    if (isGoldPillar) {
      ctx.fillStyle = '#7a1216';
      ctx.fillRect(px + 13 * s, py + 13 * s, 6 * s, 6 * s);
      ctx.fillStyle = '#fff3a1';
      ctx.fillRect(px + 14 * s, py + 14 * s, 4 * s, 4 * s);
      ctx.fillStyle = '#18b863';
      ctx.fillRect(px + 15 * s, py + 15 * s, 2 * s, 2 * s);
    }
  }

  renderFrame(params: {
    maze: Maze;
    character: CharacterConfig;
    player: PlayerState;
    monsters: MonsterEntity[];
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

    ctx.save();
    if (screenShake > 0.1) {
      const dx = Math.round((Math.random() - 0.5) * screenShake * 2 * s);
      const dy = Math.round((Math.random() - 0.5) * screenShake * 2 * s);
      ctx.translate(dx, dy);
    }

    // 1. Pre-rendered Monastery of Spinjitzu LEGO Brick Maze
    if (this.staticMazeCanvas) {
      ctx.drawImage(this.staticMazeCanvas, 0, 0);
    }

    // 2. Monster Lair Jade-Gold Energy Gate
    this.drawLairGate(ctx, maze, time);

    // 3. Collectibles (32-Bit Gold LEGO Studs + Color-Matched LEGO Dragon Heads)
    this.drawCollectibles(ctx, maze, character, time);

    // 4. Bonus Artifact (Golden Dragon Blade)
    if (bonus.active) {
      this.drawBonusBlade(ctx, bonus, character, time);
    }

    // 5. Elemental Monsters (Pyro, Mutation Monster, Frost, Quake)
    for (const monster of monsters) {
      this.drawMonster(ctx, monster, time, dragonFormWarning);
    }

    // 6. Golden Lloyd / Dragon Form / Spinjitzu Tornado
    this.drawPlayer(ctx, player, character, time, dragonFormWarning, dyingProgress);

    // 7. Flying 32-Bit LEGO Brick & Stud Particles
    this.drawParticles(ctx, particles);

    // 8. Floating Pixel Score Popups
    this.drawFloatingTexts(ctx, floatingTexts);

    // 9. In-Maze Ready Banner
    if (readyText) {
      const cx = (maze.cols * tileSize) / 2;
      const cy = (maze.bonusSpawn.row + 0.5) * tileSize;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 23, 0.9)';
      ctx.fillRect(cx - 210, cy - 32, 420, 64);
      ctx.strokeStyle = character.theme.primary;
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 210, cy - 32, 420, 64);
      ctx.font = 'bold 28px "Press Start 2P", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#090d18';
      ctx.fillText(readyText, cx + 3, cy + 4);
      ctx.fillStyle = character.theme.highlight;
      ctx.fillText(readyText, cx, cy + 1);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawLairGate(ctx: CanvasRenderingContext2D, maze: Maze, time: number): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const px = maze.gateTile.col * tileSize;
    const py = maze.gateTile.row * tileSize;
    const pulse = 0.65 + 0.35 * Math.sin(time * 8);

    // Ornate golden dragon-bracket emitters on left & right of doorway
    ctx.fillStyle = '#946205';
    ctx.fillRect(px, py + 10 * s, 5 * s, 12 * s);
    ctx.fillRect(px + 27 * s, py + 10 * s, 5 * s, 12 * s);
    ctx.fillStyle = '#ffe270';
    ctx.fillRect(px + s, py + 11 * s, 3 * s, 10 * s);
    ctx.fillRect(px + 28 * s, py + 11 * s, 3 * s, 10 * s);

    // Shimmering emerald-gold Spinjitzu energy barrier
    ctx.fillStyle = `rgba(35, 224, 123, ${pulse.toFixed(2)})`;
    ctx.fillRect(px + 5 * s, py + 12 * s, 22 * s, 8 * s);
    ctx.fillStyle = '#d4ffe8';
    ctx.fillRect(px + 5 * s, py + 14 * s, 22 * s, 4 * s);
    // Moving energy spark bead
    const sparkX = px + (6 + ((Math.floor(time * 28) % 18))) * s;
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
          // 32-Bit Metallic 1x1 Round LEGO Gold Stud (10x10 logical px centered)
          const sx = px + 11 * s;
          const sy = py + 11 * s;

          // Subtle drop shadow
          ctx.fillStyle = '#3b2803';
          ctx.fillRect(sx + 2 * s, sy + 9 * s, 7 * s, 2 * s);
          ctx.fillRect(sx + 9 * s, sy + 2 * s, 2 * s, 7 * s);

          // Outer circular metallic gold flange
          ctx.fillStyle = '#c48d12';
          ctx.fillRect(sx + 2 * s, sy, 6 * s, 10 * s);
          ctx.fillRect(sx + s, sy + s, 8 * s, 8 * s);
          ctx.fillRect(sx, sy + 2 * s, 10 * s, 6 * s);

          // Raised inner LEGO stud cylinder
          ctx.fillStyle = '#f6c324';
          ctx.fillRect(sx + 2 * s, sy + s, 6 * s, 7 * s);
          ctx.fillRect(sx + s, sy + 2 * s, 8 * s, 5 * s);

          // Top stud ring gleam
          ctx.fillStyle = '#ffe885';
          ctx.fillRect(sx + 3 * s, sy + 2 * s, 4 * s, 4 * s);

          // Specular sparkle pixel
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

  private drawBonusBlade(
    ctx: CanvasRenderingContext2D,
    bonus: BonusItem,
    character: CharacterConfig,
    time: number,
  ): void {
    const s = PIXEL_SCALE;
    const tileSize = TILE_PX * s;
    const cx = (bonus.col + 0.5) * tileSize;
    const cy = (bonus.row + 0.5) * tileSize;
    const bob = Math.round(Math.sin(time * 7) * 3) * s;

    if (bonus.timer < 2.5 && Math.floor(time * 12) % 2 === 0) return;

    const sprite = this.getCached(`bonus_blade32_${character.id}`, () =>
      renderBonusBlade32(character.theme, PIXEL_SCALE),
    );

    ctx.save();
    ctx.fillStyle = character.theme.accent;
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

    // 1. Active Show-Accurate Spinjitzu Tornado Cyclone!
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

    // 2. Show-Accurate Golden Dragon Form (48x48 Crystal Wings + Dragon Horns!)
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

    // 3. Normal 32-Bit Golden Lloyd LEGO Minifigure (4 directions × 4-frame stride)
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

    // Subtle elemental ground glow
    ctx.save();
    ctx.fillStyle = monster.config.palette.core;
    ctx.globalAlpha = monster.stunTimer > 0 ? 0.45 : 0.18;
    ctx.beginPath();
    ctx.arc(cx, cy + 4 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const stunJitter = monster.stunTimer > 0 ? Math.round(Math.sin(time * 48) * 3) * s : 0;
    ctx.drawImage(
      sprite,
      Math.round(cx - sprite.width / 2) + stunJitter,
      Math.round(cy - sprite.height / 2),
    );

    if (monster.stunTimer > 0) {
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
