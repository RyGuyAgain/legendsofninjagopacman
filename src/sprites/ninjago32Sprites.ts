import type { CharacterTheme, Direction, MonsterId, MonsterPalette } from '../types.ts';

/**
 * Crisp 32-bit pixel-exact offscreen buffer (zero anti-aliasing blur).
 * Supports multi-tone shading, pixel ellipses, Bresenham lines, polygons,
 * and automatic 1px arcade silhouette outlining.
 */
export class PixelBuffer {
  readonly width: number;
  readonly height: number;
  private readonly pixels: (string | null)[];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.pixels = new Array<string | null>(width * height).fill(null);
  }

  get(x: number, y: number): string | null {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return null;
    return this.pixels[iy * this.width + ix];
  }

  set(x: number, y: number, color: string | null): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    this.pixels[iy * this.width + ix] = color;
  }

  rect(x: number, y: number, w: number, h: number, color: string | null): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + w);
    const y1 = Math.round(y + h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.set(px, py, color);
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    if (rx <= 0 || ry <= 0) return;
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) {
          this.set(px, py, color);
        }
      }
    }
  }

  ring(cx: number, cy: number, rx: number, ry: number, color: string, thickness = 1.2): void {
    const x0 = Math.floor(cx - rx - 2);
    const x1 = Math.ceil(cx + rx + 2);
    const y0 = Math.floor(cy - ry - 2);
    const y1 = Math.ceil(cy + ry + 2);
    const irx = Math.max(0.1, rx - thickness);
    const iry = Math.max(0.1, ry - thickness);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const od = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2;
        const id = ((px - cx) / irx) ** 2 + ((py - cy) / iry) ** 2;
        if (od <= 1.0 && id >= 1.0) {
          this.set(px, py, color);
        }
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, radius = 0): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      if (radius <= 0) {
        this.set(ix0, iy0, color);
      } else {
        this.ellipse(ix0, iy0, radius, radius, color);
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  poly(points: Array<[number, number]>, color: string): void {
    if (points.length < 3) return;
    let minY = this.height;
    let maxY = 0;
    for (const [, y] of points) {
      if (y < minY) minY = Math.floor(y);
      if (y > maxY) maxY = Math.ceil(y);
    }
    minY = Math.max(0, minY);
    maxY = Math.min(this.height - 1, maxY);

    for (let y = minY; y <= maxY; y++) {
      const scanY = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= scanY && y2 > scanY) || (y2 <= scanY && y1 > scanY)) {
          const t = (scanY - y1) / (y2 - y1);
          xs.push(x1 + t * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) {
        if (i + 1 >= xs.length) break;
        const startX = Math.max(0, Math.floor(xs[i]));
        const endX = Math.min(this.width - 1, Math.ceil(xs[i + 1]));
        for (let x = startX; x <= endX; x++) {
          this.set(x, y, color);
        }
      }
    }
  }

  addOutline(outlineColor = '#0c101b'): void {
    const toOutline: Array<[number, number]> = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) !== null) continue;
        if (
          this.get(x - 1, y) !== null ||
          this.get(x + 1, y) !== null ||
          this.get(x, y - 1) !== null ||
          this.get(x, y + 1) !== null
        ) {
          toOutline.push([x, y]);
        }
      }
    }
    for (const [x, y] of toOutline) {
      this.set(x, y, outlineColor);
    }
  }

  flipX(): PixelBuffer {
    const flipped = new PixelBuffer(this.width, this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        flipped.set(this.width - 1 - x, y, this.get(x, y));
      }
    }
    return flipped;
  }

  toCanvas(scale = 2): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.width * scale;
    canvas.height = this.height * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const c = this.pixels[y * this.width + x];
        if (!c) continue;
        ctx.fillStyle = c;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    return canvas;
  }
}

// =============================================================================
// 1. SHOW-ACCURATE 32-BIT LEGO GOLDEN LLOYD (and Aaron) MINIFIGURE (36x36)
// Pearl-gold ninja cowl with dark-green headband, yellow minifig face slit with
// glowing emerald eyes, gold shoulder armor, twin golden katanas on back,
// samurai gi dragon print, LEGO C-clamp hands, and 4-frame smooth run cycle.
// =============================================================================

function drawMinifigBase(
  buf: PixelBuffer,
  theme: CharacterTheme,
  cx: number,
  topY: number,
  facing: Exclude<Direction, 'NONE'>,
  frame: number,
  isDragonArmor: boolean,
): void {
  const gold = theme.primary;
  const hi = theme.highlight;
  const sh = theme.shadow;
  const acc = theme.accent;
  const accDark = theme.accentDark;
  const legs = theme.legsColor;
  const legsHi = legs === gold ? hi : '#3b66b0';
  const legsSh = legs === gold ? sh : '#102145';
  const eye = theme.eye;
  const skin = theme.skin;
  const dark = '#1a2030';
  const stride = frame === 1 ? 2 : frame === 3 ? -2 : 0;
  const bob = frame % 2 === 1 ? -1 : 0;
  const y = topY + bob;

  // --- Back Gear: Signature Golden/Elemental Weapon per Ninja! ---
  const backWep = theme.backWeapon ?? (theme.hasHoodHorns ? 'grapple_katana' : 'twin_katanas');
  if (facing === 'DOWN' || facing === 'UP') {
    if (backWep === 'grapple_katana') {
      // Aaron: silver grappling hook on left shoulder + katana hilt on right shoulder
      buf.line(cx - 10, y + 7, cx - 5, y + 14, '#64748b', 1);
      buf.rect(cx - 11, y + 5, 3, 2, '#e2e8f0');
      buf.set(cx - 12, y + 6, '#e2e8f0');
      buf.line(cx + 10, y + 7, cx + 5, y + 14, sh, 1);
      buf.line(cx + 10, y + 7, cx + 6, y + 12, hi, 0);
      buf.rect(cx + 9, y + 5, 3, 2, acc);
    } else if (backWep === 'sword_of_fire') {
      // Kai: Blazing Sword of Fire arching diagonally over right shoulder!
      buf.line(cx + 11, y + 4, cx + 4, y + 14, '#f59e0b', 1.3);
      buf.line(cx + 11, y + 4, cx + 6, y + 12, '#fef08a', 0);
      buf.rect(cx + 9, y + 3, 4, 3, '#ff4500');
      buf.set(cx + 11, y + 3, '#ffffff');
    } else if (backWep === 'nunchucks') {
      // Jay: Electric Nunchucks of Lightning linked with crackling yellow-cyan chain!
      buf.rect(cx - 11, y + 6, 3, 6, '#facc15');
      buf.rect(cx - 10, y + 6, 1, 5, '#ffffff');
      buf.rect(cx + 9, y + 6, 3, 6, '#facc15');
      buf.rect(cx + 10, y + 6, 1, 5, '#ffffff');
      buf.line(cx - 8, y + 8, cx + 8, y + 8, '#38bdf8', 0);
    } else if (backWep === 'scythe_of_quakes') {
      // Cole: Curved Golden Scythe of Quakes rising over left shoulder!
      buf.line(cx - 10, y + 5, cx - 4, y + 15, '#92400e', 1);
      buf.poly(
        [
          [cx - 12, y + 4],
          [cx - 5, y + 2],
          [cx - 6, y + 6],
          [cx - 11, y + 7],
        ],
        '#facc15',
      );
      buf.set(cx - 11, y + 4, '#ffffff');
    } else if (backWep === 'ice_shurikens') {
      // Zane: Twin 4-point glacial Shurikens of Ice on back!
      for (const sx of [cx - 9, cx + 9]) {
        buf.rect(sx - 2, y + 8, 5, 1, '#ecfeff');
        buf.rect(sx, y + 6, 1, 5, '#ecfeff');
        buf.set(sx, y + 8, '#06b6d4');
      }
    } else if (backWep === 'water_trident') {
      // Nya: 3-prong Water Trident spear rising above shoulder!
      buf.line(cx + 9, y + 3, cx + 5, y + 15, '#67e8f9', 1);
      buf.rect(cx + 7, y + 2, 1, 4, '#a5f3fc');
      buf.rect(cx + 9, y + 1, 1, 5, '#ffffff');
      buf.rect(cx + 11, y + 2, 1, 4, '#a5f3fc');
      buf.rect(cx + 7, y + 5, 5, 1, '#facc15');
    } else {
      // Golden Lloyd: twin golden katanas
      buf.line(cx - 10, y + 7, cx - 5, y + 14, sh, 1);
      buf.line(cx - 10, y + 7, cx - 6, y + 12, hi, 0);
      buf.rect(cx - 11, y + 5, 3, 2, acc);
      buf.line(cx + 10, y + 7, cx + 5, y + 14, sh, 1);
      buf.line(cx + 10, y + 7, cx + 6, y + 12, hi, 0);
      buf.rect(cx + 9, y + 5, 3, 2, acc);
    }
  } else {
    buf.line(cx - 8, y + 8, cx - 3, y + 14, sh, 1);
    buf.line(cx - 8, y + 8, cx - 4, y + 13, hi, 0);
    buf.rect(cx - 9, y + 6, 3, 2, acc);
    const tailWave = frame % 2 === 0 ? 0 : 1;
    buf.line(cx - 5, y + 7, cx - 12, y + 6 + tailWave, acc, 1);
    buf.line(cx - 6, y + 9, cx - 11, y + 10 - tailWave, accDark, 0);
  }

  // --- LEGO Minifig Legs (Pearl Gold for Lloyd, Dark Navy Blue for Aaron!) ---
  if (facing === 'DOWN' || facing === 'UP') {
    const leftLegY = y + 25 + (stride > 0 ? -1 : 0);
    const rightLegY = y + 25 + (stride < 0 ? -1 : 0);
    buf.rect(cx - 5, y + 23, 11, 3, legsSh);
    buf.rect(cx - 4, y + 23, 9, 2, legs);
    // Left leg
    buf.rect(cx - 5, leftLegY, 5, 7, legs);
    buf.rect(cx - 5, leftLegY, 2, 6, legsHi);
    buf.rect(cx - 1, leftLegY, 1, 7, legsSh);
    buf.rect(cx - 5, leftLegY + 5, 5, 2, legsSh);
    buf.rect(cx - 4, leftLegY + 2, 3, 1, theme.hasHoodHorns ? gold : acc);
    // Right leg
    buf.rect(cx + 1, rightLegY, 5, 7, legs);
    buf.rect(cx + 1, rightLegY, 2, 6, legsHi);
    buf.rect(cx + 5, rightLegY, 1, 7, legsSh);
    buf.rect(cx + 1, rightLegY + 5, 5, 2, legsSh);
    buf.rect(cx + 2, rightLegY + 2, 3, 1, theme.hasHoodHorns ? gold : acc);
  } else {
    buf.rect(cx - 4, y + 23, 8, 3, legsSh);
    buf.poly(
      [
        [cx - 2 - stride, y + 25],
        [cx + 2 - stride, y + 25],
        [cx + 1 - stride * 1.4, y + 32],
        [cx - 4 - stride * 1.4, y + 32],
      ],
      legsSh,
    );
    buf.poly(
      [
        [cx - 2 + stride, y + 25],
        [cx + 3 + stride, y + 25],
        [cx + 4 + stride * 1.4, y + 32],
        [cx - 1 + stride * 1.4, y + 32],
      ],
      legs,
    );
    buf.rect(cx + stride * 1.2, y + 30, 5, 2, legsHi);
  }

  // --- LEGO Minifig Trapezoid Torso & Samurai Gi ---
  if (facing === 'DOWN' || facing === 'UP') {
    // Classic LEGO trapezoid torso (wider at waist than neck)
    buf.poly(
      [
        [cx - 5, y + 13],
        [cx + 5, y + 13],
        [cx + 7, y + 23],
        [cx - 7, y + 23],
      ],
      gold,
    );
    // Metallic highlight left edge, shadow right edge
    buf.line(cx - 5, y + 14, cx - 6, y + 22, hi, 0);
    buf.line(cx + 5, y + 14, cx + 6, y + 22, sh, 0);

    // Samurai Gi Diagonal Overlap & Emerald Sash
    if (facing === 'DOWN') {
      buf.line(cx - 4, y + 14, cx + 3, y + 21, sh, 0);
      buf.line(cx + 4, y + 14, cx - 2, y + 20, accDark, 0);
      // Printed Golden/Emerald Dragon Emblem on chest!
      buf.rect(cx - 2, y + 16, 5, 4, acc);
      buf.rect(cx - 1, y + 17, 3, 2, hi);
      buf.set(cx, y + 17, isDragonArmor ? '#ffffff' : eye);
    } else {
      // Back view: crossed golden katana scabbards + emerald dragon crest!
      buf.line(cx - 5, y + 14, cx + 5, y + 22, dark, 1);
      buf.line(cx + 5, y + 14, cx - 5, y + 22, dark, 1);
      buf.rect(cx - 2, y + 16, 5, 4, acc);
      buf.rect(cx - 1, y + 17, 3, 2, hi);
    }

    // Ninja Belt / Waist Sash
    buf.rect(cx - 6, y + 21, 13, 2, accDark);
    buf.rect(cx - 2, y + 21, 5, 2, hi); // golden belt buckle

    // Pearl-Gold Samurai Shoulder Armor Pauldrons
    buf.rect(cx - 8, y + 13, 4, 3, hi);
    buf.rect(cx - 8, y + 15, 4, 1, sh);
    buf.rect(cx + 5, y + 13, 4, 3, hi);
    buf.rect(cx + 5, y + 15, 4, 1, sh);

    // Angled LEGO Minifig Arms + C-Clamp Hands
    const armSwing = stride;
    // Left arm
    buf.poly(
      [
        [cx - 8, y + 15],
        [cx - 5, y + 15],
        [cx - 7, y + 21 + Math.max(0, armSwing)],
        [cx - 10, y + 20 + Math.max(0, armSwing)],
      ],
      gold,
    );
    buf.rect(cx - 10, y + 20 + Math.max(0, armSwing), 3, 3, skin);
    buf.set(cx - 9, y + 22 + Math.max(0, armSwing), sh); // C-clamp grip notch
    // Right arm
    buf.poly(
      [
        [cx + 5, y + 15],
        [cx + 8, y + 15],
        [cx + 10, y + 20 + Math.max(0, -armSwing)],
        [cx + 7, y + 21 + Math.max(0, -armSwing)],
      ],
      gold,
    );
    buf.rect(cx + 8, y + 20 + Math.max(0, -armSwing), 3, 3, skin);
    buf.set(cx + 9, y + 22 + Math.max(0, -armSwing), sh);
  } else {
    // Side Torso (facing RIGHT)
    buf.poly(
      [
        [cx - 4, y + 13],
        [cx + 4, y + 13],
        [cx + 5, y + 23],
        [cx - 5, y + 23],
      ],
      gold,
    );
    buf.rect(cx + 2, y + 14, 2, 7, hi);
    buf.rect(cx - 5, y + 21, 10, 2, accDark);
    buf.rect(cx + 1, y + 21, 3, 2, hi);
    // Dragon emblem side stripe
    buf.rect(cx, y + 16, 4, 4, acc);
    buf.rect(cx + 1, y + 17, 2, 2, hi);
    // Shoulder pauldron
    buf.rect(cx - 4, y + 13, 8, 3, hi);
    buf.rect(cx - 4, y + 15, 8, 1, sh);
    // Swinging LEGO arm + C-clamp hand
    buf.line(cx, y + 16, cx + 2 + stride, y + 21, gold, 1.4);
    buf.rect(cx + 2 + stride, y + 20, 3, 3, skin);
  }

  // --- LEGO Minifigure Head & Iconic Ninjago Wrap Cowl ---
  // Top LEGO Head Stud!
  buf.rect(cx - 3, y + 1, 7, 2, hi);
  buf.rect(cx - 3, y + 2, 7, 1, gold);
  buf.set(cx - 2, y + 1, '#ffffff');

  // Cylindrical rounded LEGO Ninja Hood / Cowl
  buf.ellipse(cx, y + 8, 6.4, 5.4, gold);
  buf.ellipse(cx - 1, y + 6, 4.5, 3.0, hi); // glossy pearl-gold top sheen
  buf.rect(cx - 5, y + 11, 11, 2, sh); // chin wrap shadow

  // Aaron's iconic Dragons Rising little golden hood horns!
  if (theme.hasHoodHorns && !isDragonArmor) {
    if (facing === 'DOWN' || facing === 'UP') {
      buf.poly(
        [
          [cx - 6, y + 5],
          [cx - 8, y + 1],
          [cx - 4, y + 3],
        ],
        hi,
      );
      buf.poly(
        [
          [cx + 6, y + 5],
          [cx + 8, y + 1],
          [cx + 4, y + 3],
        ],
        hi,
      );
      buf.set(cx - 7, y + 1, '#ffffff');
      buf.set(cx + 7, y + 1, '#ffffff');
    } else {
      buf.poly(
        [
          [cx + 2, y + 4],
          [cx + 5, y],
          [cx + 6, y + 5],
        ],
        hi,
      );
      buf.set(cx + 5, y, '#ffffff');
    }
  }

  // Show-Accurate Dark Emerald Headband Wrap across forehead
  buf.rect(cx - 6, y + 5, 13, 2, accDark);
  buf.rect(cx - 5, y + 5, 11, 1, acc);
  // Center golden ninja emblem plate on headband
  if (facing !== 'UP') {
    const emblemX = facing === 'DOWN' ? cx - 1 : cx + 2;
    buf.rect(emblemX, y + 4, 3, 3, hi);
    buf.set(emblemX + 1, y + 5, isDragonArmor ? '#ffffff' : gold);
  }

  // Face Eye Slit (DOWN or RIGHT)
  if (facing === 'DOWN') {
    // Dark angled mask recess
    buf.rect(cx - 5, y + 7, 11, 3, dark);
    // LEGO yellow minifig skin showing inside mask slit
    buf.rect(cx - 4, y + 7, 9, 3, skin);
    // Intense eyebrows + glowing emerald Ninjago eyes!
    buf.rect(cx - 4, y + 7, 3, 1, sh);
    buf.rect(cx + 2, y + 7, 3, 1, sh);
    buf.rect(cx - 3, y + 8, 2, 2, isDragonArmor ? '#ffffff' : eye);
    buf.rect(cx + 2, y + 8, 2, 2, isDragonArmor ? '#ffffff' : eye);
    buf.set(cx - 3, y + 8, '#ffffff');
    buf.set(cx + 2, y + 8, '#ffffff');
    // Lower molded ninja mouth wrap
    buf.rect(cx - 5, y + 10, 11, 2, gold);
    buf.rect(cx - 3, y + 10, 7, 1, hi);
  } else if (facing === 'RIGHT') {
    // Side profile face slit facing right
    buf.rect(cx, y + 7, 6, 3, dark);
    buf.rect(cx + 1, y + 7, 5, 3, skin);
    buf.rect(cx + 2, y + 7, 3, 1, sh);
    buf.rect(cx + 3, y + 8, 2, 2, isDragonArmor ? '#ffffff' : eye);
    buf.set(cx + 3, y + 8, '#ffffff');
    buf.rect(cx - 4, y + 10, 10, 2, gold);
    buf.rect(cx, y + 10, 5, 1, hi);
  } else {
    // Back of hood: emerald headband knot
    buf.rect(cx - 2, y + 5, 5, 2, acc);
    buf.rect(cx - 1, y + 7, 3, 3, accDark);
  }
}

export function renderNinja32(
  theme: CharacterTheme,
  facing: Exclude<Direction, 'NONE'>,
  frame: number,
  scale = 2,
): HTMLCanvasElement {
  const buf = new PixelBuffer(36, 36);
  const drawDir = facing === 'LEFT' ? 'RIGHT' : facing;
  drawMinifigBase(buf, theme, 18, 2, drawDir, frame, false);
  buf.addOutline('#0c101b');
  const finalBuf = facing === 'LEFT' ? buf.flipX() : buf;
  return finalBuf.toCanvas(scale);
}

// =============================================================================
// 2. SHOW-ACCURATE 32-BIT GOLDEN DRAGON FORM LLOYD (48x48, 4-frame wings!)
// Translucent crystal sword-blade dragon wings (3 feathered blades per wing),
// sculpted golden dragon horns, radiant emerald energy veins & golden halo!
// =============================================================================

export function renderDragonForm32(
  theme: CharacterTheme,
  frame: number,
  flashWhite: boolean,
  scale = 2,
): HTMLCanvasElement {
  const buf = new PixelBuffer(48, 48);
  const cx = 24;
  const topY = 10;

  const gold = flashWhite ? '#ffffff' : theme.primary;
  const hi = '#fff9c4';
  const sh = flashWhite ? '#e2e8f0' : theme.shadow;
  const vein = flashWhite ? '#fff3a1' : theme.accent;
  const flapY = frame === 0 ? -3 : frame === 1 ? 0 : frame === 2 ? 3 : 0;

  // --- Sweeping 3-Blade Crystal Golden Dragon Wings (Left & Right) ---
  for (const side of [-1, 1] as const) {
    // Upper primary crystal blade-feather
    buf.poly(
      [
        [cx + side * 6, topY + 13],
        [cx + side * 15, topY + 3 + flapY],
        [cx + side * 22, topY + 1 + flapY],
        [cx + side * 18, topY + 11 + flapY],
        [cx + side * 7, topY + 18],
      ],
      gold,
    );
    buf.line(cx + side * 7, topY + 13, cx + side * 21, topY + 2 + flapY, hi, 0);
    buf.line(cx + side * 8, topY + 15, cx + side * 19, topY + 6 + flapY, vein, 0);

    // Middle sword-blade wing feather
    buf.poly(
      [
        [cx + side * 7, topY + 16],
        [cx + side * 20, topY + 11 + Math.round(flapY * 0.7)],
        [cx + side * 22, topY + 16 + Math.round(flapY * 0.7)],
        [cx + side * 15, topY + 20 + Math.round(flapY * 0.5)],
        [cx + side * 7, topY + 21],
      ],
      gold,
    );
    buf.line(cx + side * 8, topY + 17, cx + side * 20, topY + 13 + Math.round(flapY * 0.7), hi, 0);
    buf.line(cx + side * 9, topY + 19, cx + side * 18, topY + 16 + Math.round(flapY * 0.6), sh, 0);

    // Lower crystal wing blade
    buf.poly(
      [
        [cx + side * 7, topY + 20],
        [cx + side * 17, topY + 21 + Math.round(flapY * 0.4)],
        [cx + side * 15, topY + 26 + Math.round(flapY * 0.4)],
        [cx + side * 7, topY + 24],
      ],
      vein,
    );
    buf.line(cx + side * 8, topY + 21, cx + side * 15, topY + 23 + Math.round(flapY * 0.4), hi, 0);
  }

  // --- Draw Golden Lloyd Armored Minifig in the center ---
  const dragonTheme: CharacterTheme = flashWhite
    ? { ...theme, primary: '#ffffff', highlight: '#ffffff', accent: '#fff4a3', eye: '#ffffff' }
    : theme;
  drawMinifigBase(buf, dragonTheme, cx, topY, 'DOWN', frame, true);

  // --- Sculpted Sweeping Golden Dragon Horns / Oni-Dragon Crown! ---
  for (const side of [-1, 1] as const) {
    buf.poly(
      [
        [cx + side * 3, topY + 4],
        [cx + side * 8, topY - 4],
        [cx + side * 10, topY - 6],
        [cx + side * 9, topY],
        [cx + side * 6, topY + 5],
      ],
      hi,
    );
    buf.line(cx + side * 4, topY + 3, cx + side * 9, topY - 5, '#ffffff', 0);
    buf.line(cx + side * 5, topY + 4, cx + side * 8, topY - 1, gold, 0);
  }
  // Glowing crystal diamond horn-crest on forehead
  buf.rect(cx - 1, topY + 3, 3, 3, vein);
  buf.set(cx, topY + 4, '#ffffff');

  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

// =============================================================================
// 3. SHOW-ACCURATE 32-BIT SPINJITZU TORNADO CYCLONE (48x48, 6 frames!)
// Layered spiraling golden & emerald energy funnel with spinning ninja core
// and orbiting brick sparks — straight out of the Ninjago show!
// =============================================================================

export function renderSpinjitzu32(
  theme: CharacterTheme,
  frame: number,
  scale = 2,
): HTMLCanvasElement {
  const buf = new PixelBuffer(48, 48);
  const cx = 24;
  const phase = (frame / 6) * Math.PI * 2;

  const rings = [
    { y: 10, rx: 18, ry: 4.2, color: theme.vortexOuter },
    { y: 14, rx: 16, ry: 3.8, color: theme.accent },
    { y: 18, rx: 14.5, ry: 3.5, color: theme.highlight },
    { y: 22, rx: 12.5, ry: 3.2, color: theme.vortexOuter },
    { y: 26, rx: 10.5, ry: 2.9, color: theme.vortexCore },
    { y: 30, rx: 8.5, ry: 2.5, color: theme.accent },
    { y: 34, rx: 6.5, ry: 2.2, color: theme.vortexOuter },
    { y: 38, rx: 4.5, ry: 1.8, color: theme.highlight },
    { y: 41, rx: 2.6, ry: 1.4, color: '#ffffff' },
  ];

  // Glowing tapered funnel core
  buf.poly(
    [
      [cx - 17, 10],
      [cx + 17, 10],
      [cx + 3, 42],
      [cx - 3, 42],
    ],
    theme.shadow,
  );
  buf.poly(
    [
      [cx - 14, 11],
      [cx + 14, 11],
      [cx + 2, 41],
      [cx - 2, 41],
    ],
    theme.primary,
  );

  // Spinning swirling horizontal energy bands with dynamic phase offset
  rings.forEach((r, idx) => {
    const wobble = Math.round(Math.sin(phase + idx * 1.1) * 2.2);
    buf.ellipse(cx + wobble, r.y, r.rx, r.ry, r.color);
    // White-hot diagonal speed streak
    const streakStart = cx + wobble - Math.round(r.rx * 0.65);
    const streakEnd = cx + wobble + Math.round(r.rx * 0.55);
    if ((idx + frame) % 2 === 0) {
      buf.line(streakStart, r.y - 1, streakEnd, r.y + 1, '#ffffff', 0);
    }
  });

  // Faint silhouette of Lloyd's hood & blazing emerald eyes spinning inside the upper vortex!
  const headX = cx + Math.round(Math.cos(phase) * 2);
  buf.ellipse(headX, 11, 5.5, 4.5, theme.primary);
  buf.rect(headX - 4, 9, 9, 2, theme.accent);
  buf.rect(headX - 3, 11, 2, 2, '#ffffff');
  buf.rect(headX + 2, 11, 2, 2, '#ffffff');

  // Orbiting LEGO energy sparks flying around the tornado!
  for (let i = 0; i < 6; i++) {
    const a = phase + (i * Math.PI) / 3;
    const ry = 10 + i * 5;
    const rad = Math.max(5, 20 - i * 2.3);
    const sx = cx + Math.round(Math.cos(a) * rad);
    const sy = ry + Math.round(Math.sin(a) * 2);
    buf.rect(sx - 1, sy - 1, 2, 2, i % 2 === 0 ? '#ffffff' : theme.accent);
  }

  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

// =============================================================================
// 4. SHOW-ACCURATE 32-BIT LEGO DRAGON HEAD POWER-UP (32x32, 2 frames!)
// Sculpted molded LEGO Golden Dragon / Firstbourne Head dynamically colored
// by the active ninja's theme (Gold+Jade for Lloyd, Orange+Gold for Aaron!)
// =============================================================================

export function renderDragonHead32(
  theme: CharacterTheme,
  frame: number,
  scale = 2,
): HTMLCanvasElement {
  const buf = new PixelBuffer(32, 32);
  const p = theme.primary;
  const hi = theme.highlight;
  const sh = theme.shadow;
  const acc = theme.accent;
  const eye = theme.eye;
  const jawOpen = frame === 1 ? 2 : 0;

  // Sweeping twin molded golden dragon horns curving back
  buf.poly(
    [
      [4, 4],
      [11, 6],
      [14, 11],
      [9, 11],
    ],
    hi,
  );
  buf.line(4, 4, 12, 9, '#ffffff', 0);

  buf.poly(
    [
      [10, 2],
      [16, 5],
      [18, 10],
      [13, 10],
    ],
    p,
  );
  buf.line(10, 2, 16, 7, hi, 0);

  // Back cheek spines / LEGO dragon jaw frills
  buf.poly(
    [
      [4, 14],
      [10, 13],
      [10, 19],
      [5, 20],
    ],
    sh,
  );
  buf.poly(
    [
      [5, 16],
      [11, 15],
      [11, 18],
    ],
    acc,
  );

  // Sculpted Dragon Cranium & Upper Snout
  buf.poly(
    [
      [8, 10],
      [19, 8],
      [28, 13],
      [29, 17],
      [16, 18],
      [8, 17],
    ],
    p,
  );
  // Top metallic ridge highlights (LEGO molded ridge facets)
  buf.poly(
    [
      [10, 10],
      [19, 8],
      [27, 13],
      [17, 13],
    ],
    hi,
  );
  // Snout horn tip & nostril
  buf.poly(
    [
      [25, 11],
      [29, 10],
      [28, 14],
    ],
    hi,
  );
  buf.rect(25, 14, 2, 2, sh);

  // Fierce Glowing Slanted Dragon Eye (emerald jade for Lloyd!)
  buf.poly(
    [
      [13, 11],
      [19, 11],
      [18, 15],
      [14, 14],
    ],
    '#0e1421',
  );
  buf.rect(14, 12, 4, 2, eye);
  buf.set(16, 12, '#ffffff');
  // Molded brow ridge over eye
  buf.line(12, 10, 20, 11, acc, 0);

  // Fiery glowing mouth interior
  buf.poly(
    [
      [13, 18],
      [27, 17],
      [25, 21 + jawOpen],
      [13, 21 + jawOpen],
    ],
    '#141a29',
  );
  buf.rect(15, 19, 6, 2 + Math.floor(jawOpen / 2), acc);

  // Lower Roaring Dragon Jaw
  buf.poly(
    [
      [10, 18],
      [15, 21 + jawOpen],
      [27, 21 + jawOpen],
      [25, 25 + jawOpen],
      [14, 25 + jawOpen],
      [9, 21],
    ],
    sh,
  );
  buf.line(14, 23 + jawOpen, 25, 23 + jawOpen, p, 1);

  // Crisp Sharp White LEGO Dragon Fangs!
  buf.rect(25, 17, 2, 3, '#ffffff');
  buf.rect(21, 17, 2, 2, '#ffffff');
  buf.rect(17, 18, 2, 2, '#ffffff');
  buf.rect(23, 20 + jawOpen, 2, 2, '#ffffff');
  buf.rect(19, 20 + jawOpen, 2, 2, '#ffffff');

  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

// =============================================================================
// 5. SHOW-ACCURATE 32-BIT BONUS ARTIFACT — GOLDEN DRAGON BLADE (32x32)
// =============================================================================

export function renderBonusBlade32(theme: CharacterTheme, scale = 2): HTMLCanvasElement {
  const buf = new PixelBuffer(32, 32);
  // Gleaming diagonal Golden Dragon Sword blade
  buf.poly(
    [
      [25, 4],
      [28, 4],
      [27, 8],
      [14, 21],
      [11, 18],
    ],
    theme.primary,
  );
  buf.line(26, 5, 13, 18, '#ffffff', 0);
  buf.line(27, 6, 14, 19, theme.highlight, 0);

  // Sculpted Dragon Crossguard with Emerald Gem
  buf.poly(
    [
      [7, 14],
      [17, 24],
      [14, 25],
      [6, 17],
    ],
    theme.highlight,
  );
  buf.rect(10, 18, 4, 4, theme.accent);
  buf.set(11, 19, '#ffffff');

  // Wrapped hilt & pommel
  buf.line(10, 21, 5, 26, theme.shadow, 1.5);
  buf.ellipse(5, 26, 2.2, 2.2, theme.primary);
  buf.set(4, 25, '#ffffff');

  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

// =============================================================================
// 6. THE 4 SHOW-ACCURATE 32-BIT ELEMENTAL MONSTERS (36x36, 4 frames each!)
//    - PYRO (Fire Monster)
//    - MUTATION (Dragons Rising S4 Mutation Monster: brown sandogasa hat,
//      mutated organic green LEGO body, writhing tentacles, reptilian yellow eyes
//      + torso cyclops eye!)
//    - FROST (Ice Crystal Monster)
//    - QUAKE (Dragons Rising S4 Earth/Mountain Monster: stone golem with
//      stag-beetle rock horns & glowing orange eyes!)
// =============================================================================

function drawPyro32(buf: PixelBuffer, pal: MonsterPalette, frame: number): void {
  const cx = 18;
  const bob = frame % 2 === 1 ? -1 : 0;
  const flick = frame === 0 ? -1 : frame === 2 ? 1 : 0;
  const y = 3 + bob;

  // Roaring layered pixel flame crown/mane
  buf.poly(
    [
      [cx - 9, y + 10],
      [cx - 11 + flick, y + 3],
      [cx - 6, y + 6],
      [cx - 3 - flick, y - 1],
      [cx + 1, y + 4],
      [cx + 5 + flick, y],
      [cx + 7, y + 6],
      [cx + 11 - flick, y + 3],
      [cx + 9, y + 10],
    ],
    pal.body,
  );
  buf.poly(
    [
      [cx - 7, y + 10],
      [cx - 7 + flick, y + 5],
      [cx - 2, y + 2],
      [cx + 3 + flick, y + 3],
      [cx + 7, y + 6],
      [cx + 6, y + 10],
    ],
    pal.highlight,
  );
  buf.poly(
    [
      [cx - 4, y + 10],
      [cx - 1 + flick, y + 5],
      [cx + 3, y + 6],
      [cx + 4, y + 10],
    ],
    pal.crest,
  );

  // Heavy charred-obsidian & molten LEGO legs
  const lOff = frame === 1 ? -1 : 0;
  const rOff = frame === 3 ? -1 : 0;
  buf.rect(cx - 6, y + 24 + lOff, 5, 7, pal.shadow);
  buf.rect(cx - 5, y + 25 + lOff, 3, 4, pal.body);
  buf.rect(cx + 2, y + 24 + rOff, 5, 7, pal.shadow);
  buf.rect(cx + 3, y + 25 + rOff, 3, 4, pal.body);

  // Armored Lava Torso with glowing magma core cracks
  buf.poly(
    [
      [cx - 7, y + 14],
      [cx + 7, y + 14],
      [cx + 8, y + 24],
      [cx - 8, y + 24],
    ],
    pal.shadow,
  );
  buf.poly(
    [
      [cx - 6, y + 15],
      [cx + 6, y + 15],
      [cx + 6, y + 23],
      [cx - 6, y + 23],
    ],
    pal.body,
  );
  // Glowing molten furnace chest core!
  buf.ellipse(cx, y + 19, 3.6, 3.2, pal.highlight);
  buf.ellipse(cx, y + 19, 2.0, 1.8, pal.crest);
  buf.set(cx, y + 19, '#ffffff');
  buf.line(cx - 5, y + 16, cx - 2, y + 18, pal.highlight, 0);
  buf.line(cx + 5, y + 16, cx + 2, y + 18, pal.highlight, 0);

  // Fiery spiked shoulder armor & claw arms
  for (const side of [-1, 1] as const) {
    buf.poly(
      [
        [cx + side * 6, y + 14],
        [cx + side * 12, y + 12],
        [cx + side * 11, y + 17],
        [cx + side * 7, y + 18],
      ],
      pal.highlight,
    );
    buf.rect(cx + side * 9 - (side < 0 ? 2 : 0), y + 17, 3, 6, pal.body);
    buf.rect(cx + side * 9 - (side < 0 ? 2 : 0), y + 22, 3, 2, pal.crest);
  }

  // Fierce Armored Flame Head
  buf.ellipse(cx, y + 10, 6.2, 4.8, pal.body);
  buf.rect(cx - 5, y + 8, 11, 4, '#240909');
  // Blazing angled fire eyes
  buf.poly(
    [
      [cx - 4, y + 8],
      [cx - 1, y + 10],
      [cx - 4, y + 11],
    ],
    pal.crest,
  );
  buf.poly(
    [
      [cx + 5, y + 8],
      [cx + 2, y + 10],
      [cx + 5, y + 11],
    ],
    pal.crest,
  );
  buf.set(cx - 3, y + 9, '#ffffff');
  buf.set(cx + 3, y + 9, '#ffffff');
  // Jagged lava grin
  buf.rect(cx - 3, y + 12, 7, 1, pal.crest);
}

function drawMutation32(buf: PixelBuffer, pal: MonsterPalette, frame: number): void {
  const cx = 18;
  const bob = frame % 2 === 1 ? -1 : 0;
  const wave = frame === 0 ? -2 : frame === 1 ? 0 : frame === 2 ? 2 : 0;
  const y = 3 + bob;

  const green = pal.body; // #369938
  const lime = pal.highlight; // #84e349
  const darkGreen = pal.shadow; // #1a4f1f
  const hatBase = pal.crest; // #7c4d2b (earthy brown sandogasa hat!)
  const hatLight = '#b57b4a';
  const hatDark = '#472811';
  const eyeYellow = pal.eye; // #ffe838

  // --- Animated Writhing Mutated Tentacles bursting from both sides! ---
  for (const side of [-1, 1] as const) {
    // Upper curling tentacle
    buf.line(cx + side * 6, y + 15, cx + side * 12, y + 12 + wave, darkGreen, 1.8);
    buf.line(cx + side * 12, y + 12 + wave, cx + side * 15, y + 8 - wave, green, 1.3);
    buf.line(cx + side * 7, y + 15, cx + side * 14, y + 9 - wave, lime, 0);
    buf.set(cx + side * 15, y + 7 - wave, lime);
    // Tentacle sucker dots
    buf.set(cx + side * 11, y + 13 + wave, '#c7ff6b');

    // Lower curling tentacle appendage
    buf.line(cx + side * 6, y + 20, cx + side * 12, y + 22 - wave, darkGreen, 1.6);
    buf.line(cx + side * 12, y + 22 - wave, cx + side * 14, y + 26 + wave, green, 1.2);
    buf.line(cx + side * 7, y + 20, cx + side * 13, y + 24, lime, 0);
  }

  // --- Mutated Green LEGO Legs ---
  const lOff = frame === 1 ? -1 : 0;
  const rOff = frame === 3 ? -1 : 0;
  buf.rect(cx - 5, y + 24 + lOff, 4, 7, green);
  buf.rect(cx - 5, y + 24 + lOff, 2, 5, lime);
  buf.rect(cx - 5, y + 29 + lOff, 4, 2, darkGreen);
  buf.rect(cx + 2, y + 24 + rOff, 4, 7, green);
  buf.rect(cx + 2, y + 24 + rOff, 2, 5, lime);
  buf.rect(cx + 2, y + 29 + rOff, 4, 2, darkGreen);

  // --- Organic Mutated Green LEGO Torso with Iconic Single Chest Eye! ---
  buf.poly(
    [
      [cx - 6, y + 14],
      [cx + 6, y + 14],
      [cx + 7, y + 24],
      [cx - 7, y + 24],
    ],
    green,
  );
  // Scaly/corrupted dark green mottling + lime bio-glow rim
  buf.line(cx - 6, y + 15, cx - 6, y + 23, lime, 0);
  buf.line(cx + 6, y + 15, cx + 6, y + 23, darkGreen, 0);
  buf.rect(cx - 5, y + 22, 11, 2, darkGreen);

  // Signature LEGO njo1037 Mutation Monster Torso Eye!
  buf.ellipse(cx, y + 19, 3.6, 2.8, darkGreen);
  buf.ellipse(cx, y + 19, 2.8, 2.1, eyeYellow);
  buf.rect(cx, y + 17, 1, 4, '#0c101b'); // vertical reptilian slit pupil!
  buf.set(cx - 1, y + 18, '#ffffff'); // crescent white glint!

  // --- Monstrous Green Head peering beneath the Sandogasa Hat ---
  buf.ellipse(cx, y + 11, 6.0, 4.5, green);
  buf.rect(cx - 5, y + 9, 11, 5, darkGreen);
  // Fierce Yellow Reptilian Slit Eyes!
  buf.ellipse(cx - 3, y + 10, 2.1, 1.8, eyeYellow);
  buf.ellipse(cx + 3, y + 10, 2.1, 1.8, eyeYellow);
  buf.rect(cx - 3, y + 9, 1, 3, '#0c101b'); // black slit pupil
  buf.rect(cx + 3, y + 9, 1, 3, '#0c101b');
  buf.set(cx - 4, y + 9, '#ffffff');
  buf.set(cx + 2, y + 9, '#ffffff');

  // Sinister wide toothed grin!
  buf.rect(cx - 4, y + 13, 9, 2, '#0c101b');
  buf.set(cx - 3, y + 13, '#ffffff');
  buf.set(cx - 1, y + 14, '#ffffff');
  buf.set(cx + 1, y + 13, '#ffffff');
  buf.set(cx + 3, y + 14, '#ffffff');

  // --- Iconic Wide Earthy-Brown Conical Sandogasa Hat (Show-Accurate!) ---
  buf.poly(
    [
      [cx, y + 1],
      [cx + 13, y + 7],
      [cx + 11, y + 9],
      [cx - 11, y + 9],
      [cx - 13, y + 7],
    ],
    hatBase,
  );
  // Conical dome highlight & woven straw ridge bands
  buf.poly(
    [
      [cx, y + 1],
      [cx - 9, y + 7],
      [cx + 2, y + 7],
    ],
    hatLight,
  );
  buf.line(cx - 11, y + 8, cx + 11, y + 8, hatDark, 0);
  buf.line(cx - 6, y + 5, cx + 6, y + 5, hatDark, 0);
  buf.rect(cx - 2, y + 1, 4, 2, '#d49d6a'); // top hat cap stud
}

function drawFrost32(buf: PixelBuffer, pal: MonsterPalette, frame: number): void {
  const cx = 18;
  const bob = frame % 2 === 1 ? -1 : 0;
  const y = 3 + bob;
  const glint = frame % 2 === 0 ? '#ffffff' : pal.highlight;

  // Jagged Glacial Crystal Spire Crown
  buf.poly(
    [
      [cx - 8, y + 9],
      [cx - 9, y + 2],
      [cx - 4, y + 6],
      [cx, y - 1],
      [cx + 4, y + 6],
      [cx + 9, y + 2],
      [cx + 8, y + 9],
    ],
    pal.body,
  );
  buf.poly(
    [
      [cx - 6, y + 8],
      [cx, y],
      [cx + 3, y + 8],
    ],
    pal.highlight,
  );
  buf.set(cx, y, glint);

  // Frosted Block Legs
  const lOff = frame === 1 ? -1 : 0;
  const rOff = frame === 3 ? -1 : 0;
  buf.rect(cx - 5, y + 24 + lOff, 4, 7, pal.body);
  buf.rect(cx - 5, y + 24 + lOff, 2, 6, pal.highlight);
  buf.rect(cx + 2, y + 24 + rOff, 4, 7, pal.body);
  buf.rect(cx + 2, y + 24 + rOff, 2, 6, pal.highlight);

  // Faceted Ice Crystal Torso
  buf.poly(
    [
      [cx - 7, y + 14],
      [cx + 7, y + 14],
      [cx + 6, y + 24],
      [cx - 6, y + 24],
    ],
    pal.body,
  );
  buf.poly(
    [
      [cx - 6, y + 14],
      [cx, y + 14],
      [cx - 2, y + 23],
      [cx - 5, y + 23],
    ],
    pal.crest,
  );
  // Frozen Diamond Crystal Core on chest
  buf.poly(
    [
      [cx, y + 15],
      [cx + 4, y + 19],
      [cx, y + 23],
      [cx - 4, y + 19],
    ],
    pal.shadow,
  );
  buf.poly(
    [
      [cx, y + 16],
      [cx + 3, y + 19],
      [cx, y + 22],
      [cx - 3, y + 19],
    ],
    glint,
  );

  // Icicle Shoulder Spikes & Crystal Claws
  for (const side of [-1, 1] as const) {
    buf.poly(
      [
        [cx + side * 6, y + 13],
        [cx + side * 13, y + 10],
        [cx + side * 11, y + 17],
        [cx + side * 7, y + 17],
      ],
      pal.highlight,
    );
    buf.line(cx + side * 7, y + 14, cx + side * 12, y + 11, '#ffffff', 0);
    buf.rect(cx + side * 9 - (side < 0 ? 2 : 0), y + 17, 3, 6, pal.body);
    buf.rect(cx + side * 9 - (side < 0 ? 2 : 0), y + 22, 3, 2, pal.highlight);
  }

  // Faceted Ice Head & Sharp Frost Eyes
  buf.poly(
    [
      [cx - 6, y + 7],
      [cx + 6, y + 7],
      [cx + 7, y + 12],
      [cx + 4, y + 14],
      [cx - 4, y + 14],
      [cx - 7, y + 12],
    ],
    pal.body,
  );
  buf.rect(cx - 5, y + 8, 11, 4, pal.shadow);
  buf.rect(cx - 4, y + 9, 3, 2, '#ffffff');
  buf.rect(cx + 2, y + 9, 3, 2, '#ffffff');
  buf.set(cx - 2, y + 10, '#00e5ff');
  buf.set(cx + 2, y + 10, '#00e5ff');
}

function drawQuake32(buf: PixelBuffer, pal: MonsterPalette, frame: number): void {
  const cx = 18;
  const stomp = frame % 2 === 1 ? -1 : 0;
  const y = 3 + stomp;

  // Massive Show-Accurate Stag-Beetle Stone Horns on Brow!
  for (const side of [-1, 1] as const) {
    buf.poly(
      [
        [cx + side * 5, y + 8],
        [cx + side * 11, y + 2],
        [cx + side * 8, y],
        [cx + side * 9, y + 4],
        [cx + side * 4, y + 6],
      ],
      pal.highlight,
    );
    buf.line(cx + side * 5, y + 7, cx + side * 10, y + 2, '#dfd3c8', 0);
  }

  // Heavy Stone-Brick Stomping Legs
  const lOff = frame === 1 ? -1 : 0;
  const rOff = frame === 3 ? -1 : 0;
  buf.rect(cx - 7, y + 24 + lOff, 6, 7, pal.shadow);
  buf.rect(cx - 6, y + 24 + lOff, 4, 5, pal.body);
  buf.rect(cx + 2, y + 24 + rOff, 6, 7, pal.shadow);
  buf.rect(cx + 3, y + 24 + rOff, 4, 5, pal.body);

  // Bulky Mountain-Monster Stone-Brick Torso
  buf.rect(cx - 8, y + 13, 17, 11, pal.body);
  buf.rect(cx - 8, y + 13, 17, 2, pal.highlight);
  buf.rect(cx - 8, y + 22, 17, 2, pal.shadow);
  // Cracked glowing orange earth-energy fissures across stone chest!
  buf.line(cx - 5, y + 16, cx, y + 19, pal.core, 1);
  buf.line(cx + 5, y + 16, cx, y + 19, pal.core, 1);
  buf.line(cx, y + 19, cx, y + 22, pal.core, 1);
  buf.set(cx, y + 19, '#ffe066');

  // Colossal Boulder Shoulders & Horned Stone Fists
  for (const side of [-1, 1] as const) {
    const sx = side < 0 ? cx - 13 : cx + 8;
    buf.rect(sx, y + 13, 6, 6, pal.highlight);
    buf.rect(sx + 1, y + 14, 4, 4, pal.body);
    // Little LEGO rock stud on shoulder
    buf.rect(sx + 2, y + 12, 2, 1, '#dfd3c8');
    // Massive fist with mini beetle-horn claw
    buf.rect(sx, y + 19, 5, 5, pal.shadow);
    buf.rect(sx + 1, y + 19, 3, 3, pal.body);
    buf.set(sx + (side < 0 ? 0 : 4), y + 24, pal.core);
  }

  // Flat-Topped Stone Golem Head with 2 LEGO Rock Studs & Bright Orange Eyes!
  buf.rect(cx - 5, y + 4, 3, 2, pal.highlight);
  buf.rect(cx + 3, y + 4, 3, 2, pal.highlight);
  buf.rect(cx - 6, y + 6, 13, 8, pal.body);
  buf.rect(cx - 6, y + 6, 13, 2, pal.highlight);
  buf.rect(cx - 5, y + 8, 11, 4, pal.shadow);
  // Intense Glowing Orange Eyes (show-accurate Earth Monster!)
  buf.rect(cx - 4, y + 9, 3, 2, pal.eye);
  buf.rect(cx + 2, y + 9, 3, 2, pal.eye);
  buf.set(cx - 3, y + 9, '#fff3a1');
  buf.set(cx + 3, y + 9, '#fff3a1');
}

export function renderMonster32(
  id: MonsterId,
  palette: MonsterPalette,
  frame: number,
  scale = 2,
): HTMLCanvasElement {
  const buf = new PixelBuffer(36, 36);
  switch (id) {
    case 'pyro':
      drawPyro32(buf, palette, frame);
      break;
    case 'mutant':
      drawMutation32(buf, palette, frame);
      break;
    case 'frost':
      drawFrost32(buf, palette, frame);
      break;
    case 'quake':
      drawQuake32(buf, palette, frame);
      break;
  }
  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

// =============================================================================
// 7. FRIGHTENED CRACKED-BRICK MONSTER & RETURNING ELEMENTAL CORE (36x36)
// =============================================================================

export function renderFrightened32(
  frame: number,
  flashWhite: boolean,
  scale = 2,
): HTMLCanvasElement {
  const buf = new PixelBuffer(36, 36);
  const cx = 18;
  const shiver = frame % 2 === 0 ? -1 : 1;
  const body = flashWhite ? '#e2e8f0' : '#1d4ed8';
  const hi = flashWhite ? '#ffffff' : '#60a5fa';
  const sh = flashWhite ? '#94a3b8' : '#1e3a8a';
  const eye = flashWhite ? '#dc2626' : '#fef08a';
  const crack = flashWhite ? '#dc2626' : '#93c5fd';

  // Top LEGO brick studs
  buf.rect(cx - 6 + shiver, 6, 4, 2, hi);
  buf.rect(cx + 3 + shiver, 6, 4, 2, hi);

  // Shivering cracked brick torso/body
  buf.rect(cx - 9 + shiver, 8, 19, 18, body);
  buf.rect(cx - 9 + shiver, 8, 19, 3, hi);
  buf.rect(cx - 9 + shiver, 24, 19, 2, sh);

  // Scalloped pixel skirt/legs
  for (let i = 0; i < 4; i++) {
    const lx = cx - 8 + i * 5 + shiver;
    const lh = (i + frame) % 2 === 0 ? 4 : 2;
    buf.rect(lx, 26, 3, lh, body);
  }

  // Crack lines across frightened LEGO brick
  buf.line(cx - 7 + shiver, 10, cx - 4 + shiver, 13, crack, 0);
  buf.line(cx + 7 + shiver, 10, cx + 4 + shiver, 14, crack, 0);

  // Wide stunned square eyes
  buf.rect(cx - 6 + shiver, 13, 4, 4, '#0c101b');
  buf.rect(cx - 5 + shiver, 14, 2, 2, eye);
  buf.rect(cx + 3 + shiver, 13, 4, 4, '#0c101b');
  buf.rect(cx + 4 + shiver, 14, 2, 2, eye);

  // Trembling zigzag mouth
  for (let i = -5; i <= 5; i++) {
    const my = 21 + ((i + frame) % 2 === 0 ? 0 : 1);
    buf.set(cx + i + shiver, my, eye);
    buf.set(cx + i + shiver, my + 1, eye);
  }

  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

export function renderEatenCore32(palette: MonsterPalette, frame: number, scale = 2): HTMLCanvasElement {
  const buf = new PixelBuffer(36, 36);
  const cx = 18;
  const pulse = frame % 2 === 0 ? 1 : 0;

  // Floating show-style eyes
  buf.ellipse(cx - 5, 13, 3.2, 3.6, '#ffffff');
  buf.ellipse(cx + 5, 13, 3.2, 3.6, '#ffffff');
  buf.rect(cx - 5, 12, 2, 3, '#0e172a');
  buf.rect(cx + 4, 12, 2, 3, '#0e172a');

  // Spinning faceted LEGO elemental crystal core below eyes
  buf.poly(
    [
      [cx, 18 - pulse],
      [cx + 4 + pulse, 23],
      [cx, 28 + pulse],
      [cx - 4 - pulse, 23],
    ],
    palette.core,
  );
  buf.poly(
    [
      [cx, 20],
      [cx + 2, 23],
      [cx, 26],
      [cx - 2, 23],
    ],
    '#ffffff',
  );

  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

// =============================================================================
// 8. MINI 32-BIT GOLDEN LLOYD HEAD ICON FOR HUD LIVES (20x16)
// =============================================================================

export function renderLifeIcon32(theme: CharacterTheme, scale = 2): HTMLCanvasElement {
  const buf = new PixelBuffer(20, 16);
  const cx = 10;
  buf.rect(cx - 3, 1, 7, 2, theme.highlight);
  buf.ellipse(cx, 8, 6.5, 5.5, theme.primary);
  buf.ellipse(cx - 1, 6, 4.5, 2.5, theme.highlight);
  if (theme.hasHoodHorns) {
    buf.poly(
      [
        [cx - 6, 5],
        [cx - 8, 1],
        [cx - 4, 3],
      ],
      theme.highlight,
    );
    buf.poly(
      [
        [cx + 6, 5],
        [cx + 8, 1],
        [cx + 4, 3],
      ],
      theme.highlight,
    );
  }
  buf.rect(cx - 6, 5, 13, 2, theme.accentDark);
  buf.rect(cx - 5, 5, 11, 1, theme.accent);
  buf.rect(cx - 4, 7, 9, 3, theme.skin);
  buf.rect(cx - 3, 8, 2, 2, theme.eye);
  buf.rect(cx + 2, 8, 2, 2, theme.eye);
  buf.set(cx - 3, 8, '#ffffff');
  buf.set(cx + 2, 8, '#ffffff');
  buf.rect(cx - 5, 10, 11, 2, theme.primary);
  buf.rect(cx - 4, 12, 9, 2, theme.shadow);
  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

// =============================================================================
// 9. SHOW-ACCURATE 32-BIT FINAL BOSS — 4-ARMED LORD GARMADON (48x48, 4 frames!)
// Pitch-obsidian Oni body, iconic Samurai Helmet of Shadows with gold tusks,
// blazing crimson eyes, skeletal Oni chest armor, FOUR ARMS wielding glowing
// purple-crimson Destruction Katanas, and Enraged Oni energy flames!
// =============================================================================

export function renderLordGarmadon32(
  frame: number,
  enraged: boolean,
  hitFlash: boolean,
  scale = 2,
): HTMLCanvasElement {
  const buf = new PixelBuffer(48, 48);
  const cx = 24;
  const bob = frame % 2 === 1 ? -1 : 0;
  const slash = frame === 0 ? -2 : frame === 1 ? 0 : frame === 2 ? 2 : 0;
  const y = 5 + bob;

  const skin = hitFlash ? '#ffffff' : '#181b26';
  const skinHi = hitFlash ? '#fff4a3' : '#353a50';
  const armor = hitFlash ? '#fde047' : '#2c1845';
  const purple = hitFlash ? '#ffffff' : enraged ? '#d946ef' : '#9333ea';
  const crimson = hitFlash ? '#ffffff' : '#ff1e3c';
  const gold = '#f2be22';
  const goldHi = '#fff3a1';
  const bone = '#cbd5e1';

  // --- Enraged Oni Flame Aura behind Garmadon ---
  if (enraged && !hitFlash) {
    const fOff = frame % 2 === 0 ? -1 : 1;
    buf.poly(
      [
        [cx - 14, y + 20],
        [cx - 17 + fOff, y + 8],
        [cx - 9, y + 12],
        [cx - 5 - fOff, y + 1],
        [cx, y + 7],
        [cx + 6 + fOff, y + 1],
        [cx + 10, y + 12],
        [cx + 17 - fOff, y + 8],
        [cx + 14, y + 20],
      ],
      '#581c87',
    );
    buf.poly(
      [
        [cx - 11, y + 18],
        [cx - 12 + fOff, y + 10],
        [cx, y + 4],
        [cx + 12 - fOff, y + 10],
        [cx + 11, y + 18],
      ],
      '#a855f7',
    );
  }

  // --- FOUR ARMS WIELDING GLOWING DESTRUCTION KATANAS! ---
  for (const side of [-1, 1] as const) {
    // Upper Arms (raising Destruction Katanas high!)
    const uHandX = cx + side * 14;
    const uHandY = y + 14 + slash * side;
    buf.line(cx + side * 7, y + 17, uHandX, uHandY, skin, 2.0);
    buf.line(cx + side * 7, y + 17, uHandX, uHandY, skinHi, 0.8);
    // Glowing upper blade
    buf.line(uHandX, uHandY, cx + side * 21, uHandY - 9, purple, 1.3);
    buf.line(uHandX, uHandY, cx + side * 21, uHandY - 9, '#f5d0fe', 0);
    buf.rect(uHandX - 1, uHandY - 1, 3, 3, gold);

    // Lower Arms (sweeping Destruction Katanas low!)
    const lHandX = cx + side * 14;
    const lHandY = y + 26 - slash * side;
    buf.line(cx + side * 7, y + 23, lHandX, lHandY, skin, 2.0);
    buf.line(cx + side * 7, y + 23, lHandX, lHandY, skinHi, 0.8);
    // Glowing lower crimson-purple blade
    buf.line(lHandX, lHandY, cx + side * 21, lHandY + 5, crimson, 1.2);
    buf.line(lHandX, lHandY, cx + side * 21, lHandY + 5, '#fda4af', 0);
    buf.rect(lHandX - 1, lHandY - 1, 3, 3, purple);
  }

  // --- Heavy Obsidian Samurai Legs ---
  const lStep = frame === 1 ? -1 : 0;
  const rStep = frame === 3 ? -1 : 0;
  buf.rect(cx - 6, y + 29 + lStep, 5, 9, skin);
  buf.rect(cx - 5, y + 30 + lStep, 3, 5, armor);
  buf.rect(cx - 6, y + 36 + lStep, 5, 2, purple);
  buf.rect(cx + 2, y + 29 + rStep, 5, 9, skin);
  buf.rect(cx + 3, y + 30 + rStep, 3, 5, armor);
  buf.rect(cx + 2, y + 36 + rStep, 5, 2, purple);

  // --- Double-Stacked 4-Arm Oni Samurai Torso & Skeletal Rib Armor ---
  buf.poly(
    [
      [cx - 8, y + 15],
      [cx + 8, y + 15],
      [cx + 9, y + 30],
      [cx - 9, y + 30],
    ],
    armor,
  );
  // Iconic white/violet skeletal Oni ribcage armor print!
  buf.rect(cx - 5, y + 18, 11, 2, bone);
  buf.rect(cx - 4, y + 21, 9, 2, bone);
  buf.rect(cx - 3, y + 24, 7, 2, bone);
  buf.rect(cx - 1, y + 17, 3, 10, purple);
  buf.set(cx, y + 20, crimson);
  // Purple waist sash & gold Oni buckle
  buf.rect(cx - 8, y + 27, 17, 3, '#581c87');
  buf.rect(cx - 2, y + 27, 5, 3, gold);
  // Massive horned Samurai shoulder pauldrons
  for (const side of [-1, 1] as const) {
    buf.poly(
      [
        [cx + side * 6, y + 14],
        [cx + side * 13, y + 12],
        [cx + side * 12, y + 18],
        [cx + side * 6, y + 18],
      ],
      '#3b0764',
    );
    buf.line(cx + side * 7, y + 14, cx + side * 12, y + 13, purple, 0);
  }

  // --- Pitch-Obsidian Oni Head & Blazing Crimson Eyes ---
  buf.ellipse(cx, y + 11, 6.5, 5.2, skin);
  // Fierce glowing crimson eyes!
  buf.poly(
    [
      [cx - 5, y + 9],
      [cx - 1, y + 11],
      [cx - 5, y + 12],
    ],
    crimson,
  );
  buf.poly(
    [
      [cx + 6, y + 9],
      [cx + 2, y + 11],
      [cx + 6, y + 12],
    ],
    crimson,
  );
  buf.set(cx - 4, y + 10, '#ffffff');
  buf.set(cx + 4, y + 10, '#ffffff');
  // Sinister toothed white fang grin
  buf.rect(cx - 4, y + 13, 9, 2, '#090a10');
  buf.set(cx - 3, y + 13, '#ffffff');
  buf.set(cx - 1, y + 14, '#ffffff');
  buf.set(cx + 1, y + 13, '#ffffff');
  buf.set(cx + 3, y + 14, '#ffffff');

  // --- Iconic Wide Samurai Helmet of Shadows with Golden Dragon Crest & Tusks! ---
  buf.poly(
    [
      [cx - 9, y + 8],
      [cx - 12, y + 11],
      [cx - 7, y + 11],
      [cx - 6, y + 5],
      [cx + 6, y + 5],
      [cx + 7, y + 11],
      [cx + 12, y + 11],
      [cx + 9, y + 8],
    ],
    '#272736',
  );
  buf.ellipse(cx, y + 6, 7.5, 4.0, '#1e1b2e');
  buf.rect(cx - 7, y + 6, 15, 2, purple);
  // Sweeping Curved Golden Samurai Helmet Horns!
  for (const side of [-1, 1] as const) {
    buf.poly(
      [
        [cx + side * 3, y + 4],
        [cx + side * 11, y - 4],
        [cx + side * 14, y - 2],
        [cx + side * 10, y + 4],
        [cx + side * 5, y + 6],
      ],
      gold,
    );
    buf.line(cx + side * 4, y + 3, cx + side * 11, y - 3, goldHi, 0);
  }
  // Center crimson Oni jewel crest on helmet!
  buf.poly(
    [
      [cx, y - 2],
      [cx + 3, y + 4],
      [cx, y + 7],
      [cx - 3, y + 4],
    ],
    goldHi,
  );
  buf.rect(cx - 1, y + 2, 3, 3, crimson);
  buf.set(cx, y + 3, '#ffffff');

  buf.addOutline('#08060e');
  return buf.toCanvas(scale);
}

// =============================================================================
// 10. CHRISTMAS EDITION — FESTIVE LEGO GIFT BOX & MONSTER SANTA HAT!
// =============================================================================

export function renderChristmasGift32(scale = 2): HTMLCanvasElement {
  const buf = new PixelBuffer(32, 32);
  // Crimson LEGO Gift Box
  buf.rect(7, 11, 18, 16, '#dc2626');
  buf.rect(7, 11, 18, 3, '#ef4444');
  buf.rect(6, 10, 20, 4, '#b91c1c');
  buf.rect(7, 10, 18, 2, '#f87171');
  // Gleaming Gold Cross Ribbon
  buf.rect(14, 10, 4, 17, '#facc15');
  buf.rect(15, 10, 2, 17, '#fef08a');
  buf.rect(7, 17, 18, 3, '#facc15');
  buf.rect(7, 18, 18, 1, '#fef08a');
  // Festive Gold Bow on Top!
  buf.ellipse(12, 8, 3.5, 2.5, '#facc15');
  buf.ellipse(20, 8, 3.5, 2.5, '#facc15');
  buf.rect(14, 7, 4, 3, '#fef08a');
  buf.set(12, 7, '#ffffff');
  buf.set(20, 7, '#ffffff');
  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}

export function renderSantaHatOverlay32(scale = 2): HTMLCanvasElement {
  const buf = new PixelBuffer(26, 16);
  // Sweeping crimson velvet Santa hat cap
  buf.poly(
    [
      [4, 11],
      [12, 2],
      [19, 4],
      [22, 8],
      [19, 10],
      [17, 7],
      [16, 11],
    ],
    '#dc2626',
  );
  buf.line(6, 10, 12, 3, '#f87171', 0);
  // Fluffy snow-white trim brim
  buf.rect(3, 10, 15, 4, '#f8fafc');
  buf.rect(4, 10, 13, 2, '#ffffff');
  // Fluffy white pom-pom ball at tip
  buf.ellipse(21, 9, 2.6, 2.6, '#ffffff');
  buf.addOutline('#0c101b');
  return buf.toCanvas(scale);
}
