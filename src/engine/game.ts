import type {
  BonusItem,
  CharacterConfig,
  CharacterId,
  DifficultyConfig,
  DifficultyId,
  Direction,
  FloatingText,
  GamePhase,
  HudSnapshot,
  LevelConfig,
  MonsterEntity,
  Particle,
  PlayerState,
} from '../types.ts';
import { CHARACTER_LIST, CHARACTERS, ELEMENTAL_MONSTERS } from '../config/characters.ts';
import { DEFAULT_DIFFICULTY, DIFFICULTIES, LEVEL_1 } from '../config/levels.ts';
import { DIR_VECTORS, Maze, OPPOSITE_DIR } from './maze.ts';
import {
  applyGlobalModeToMonsters,
  createInitialMonsters,
  endMonstersFrightened,
  triggerMonstersFrightened,
  updateMonsters,
} from './monsters.ts';
import { PixelRenderer, TILE_PX } from '../sprites/pixelRenderer.ts';
import { SoundEngine } from '../audio/sfx.ts';
import { MusicEngine } from '../audio/music.ts';

const HIGH_SCORE_KEY = 'ninjago_pacman_high_score_v1';

export type HapticEvent = 'DRAGON_FORM' | 'SPINJITZU' | 'MONSTER_DEFEAT' | 'DEATH';

export class NinjagoPacmanGame {
  private readonly renderer: PixelRenderer | null;
  private readonly audio: SoundEngine;
  private readonly music: MusicEngine;
  private readonly onHudUpdate?: (snapshot: HudSnapshot) => void;
  private readonly onHaptic?: (event: HapticEvent) => void;

  private character: CharacterConfig = CHARACTERS.golden_lloyd;
  private difficulty: DifficultyId = DEFAULT_DIFFICULTY;
  private level: LevelConfig = LEVEL_1;
  private maze: Maze = new Maze(LEVEL_1);
  private player: PlayerState;
  private monsters: MonsterEntity[] = [];
  private bonus: BonusItem;
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private phase: GamePhase = 'TITLE';
  private score = 0;
  private highScore = 0;
  private lives = 3;
  private monstersDefeated = 0;
  private dragonComboCount = 0;
  private triggeredBonusIndex = 0;

  private modeScheduleIndex = 0;
  private modeTimer = 0;
  private globalMode: 'SCATTER' | 'CHASE' = 'SCATTER';

  private phaseTimer = 0;
  private elapsedTime = 0;
  private screenShake = 0;
  private spinjitzuTrailAccum = 0;

  private rafId: number | null = null;
  private lastFrameMs = 0;

  constructor(options: {
    canvas?: HTMLCanvasElement | null;
    onHudUpdate?: (snapshot: HudSnapshot) => void;
    onHaptic?: (event: HapticEvent) => void;
  }) {
    this.renderer = options.canvas ? new PixelRenderer(options.canvas) : null;
    this.audio = new SoundEngine();
    this.music = new MusicEngine(this.audio);
    this.onHudUpdate = options.onHudUpdate;
    this.onHaptic = options.onHaptic;
    this.highScore = this.loadHighScore();
    this.player = this.createInitialPlayer();
    this.bonus = this.createInitialBonus();
    this.resetLevel(false);
    this.renderer?.resizeForMaze(this.maze);
    this.emitHud();
  }

  private loadHighScore(): number {
    try {
      const saved = window.localStorage.getItem(HIGH_SCORE_KEY);
      const parsed = saved ? Number.parseInt(saved, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveHighScore(): void {
    try {
      window.localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
    } catch {
      // Ignore storage errors in private/headless mode
    }
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: this.maze.playerSpawn.col,
      y: this.maze.playerSpawn.row,
      dir: 'NONE',
      facing: 'RIGHT',
      queuedDir: 'NONE',
      animTime: 0,
      dragonFormTimer: 0,
      spinjitzuTimer: 0,
      spinjitzuCooldown: 0,
      invulnFlashTimer: 0,
    };
  }

  private createInitialBonus(): BonusItem {
    return {
      active: false,
      col: this.maze.bonusSpawn.col,
      row: this.maze.bonusSpawn.row,
      timer: 0,
      points: this.level.bonusPoints,
    };
  }

  private resetPositionsOnly(): void {
    this.player = this.createInitialPlayer();
    this.monsters = createInitialMonsters(ELEMENTAL_MONSTERS);
    this.modeScheduleIndex = 0;
    this.globalMode = this.level.modeSchedule[0]?.mode ?? 'SCATTER';
    this.modeTimer = this.level.modeSchedule[0]?.duration ?? 7;
    this.dragonComboCount = 0;
  }

  private resetLevel(enterReady: boolean): void {
    this.maze = new Maze(this.level);
    this.bonus = this.createInitialBonus();
    this.particles = [];
    this.floatingTexts = [];
    this.triggeredBonusIndex = 0;
    this.screenShake = 0;
    this.resetPositionsOnly();
    this.renderer?.resizeForMaze(this.maze);

    if (enterReady) {
      this.phase = 'READY';
      this.phaseTimer = 1.65;
    } else {
      this.phase = 'TITLE';
      this.phaseTimer = 0;
    }
    this.emitHud();
  }

  // ===========================================================================
  // Public Control API
  // ===========================================================================

  startLoop(): void {
    if (this.rafId !== null) return;
    this.lastFrameMs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  startNewGame(): void {
    this.audio.unlock();
    this.music.stop();
    this.music.setDragonMode(false);
    this.score = 0;
    this.lives = 3;
    this.monstersDefeated = 0;
    this.resetLevel(true);
    this.audio.playStart();
  }

  togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.music.stop();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.music.start();
      this.emitHud();
    }
  }

  toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.emitHud();
    return muted;
  }

  toggleMusic(): boolean {
    this.audio.unlock();
    const muted = this.music.toggleMute();
    this.emitHud();
    return muted;
  }

  selectCharacter(id: CharacterId): boolean {
    const candidate = CHARACTERS[id];
    if (!candidate || !candidate.unlocked) return false;
    this.character = candidate;
    this.emitHud();
    return true;
  }

  cycleCharacter(delta: number): CharacterConfig {
    const unlocked = CHARACTER_LIST.filter((c) => c.unlocked);
    const curIdx = unlocked.findIndex((c) => c.id === this.character.id);
    const nextIdx = (curIdx + delta + unlocked.length) % unlocked.length;
    this.character = unlocked[nextIdx] ?? this.character;
    this.emitHud();
    return this.character;
  }

  returnToTitle(): void {
    this.music.stop();
    this.music.setDragonMode(false);
    this.resetLevel(false);
  }

  getDifficultyConfig(): DifficultyConfig {
    return DIFFICULTIES[this.difficulty];
  }

  setDifficulty(id: DifficultyId): void {
    this.difficulty = id;
    this.emitHud();
  }

  toggleDifficulty(): DifficultyId {
    this.difficulty = this.difficulty === 'novice' ? 'ninja' : 'novice';
    this.emitHud();
    return this.difficulty;
  }

  private getEffectiveDragonDuration(): number {
    return this.level.dragonFormDuration * this.getDifficultyConfig().dragonFormDurationMultiplier;
  }

  toggleAllAudio(): void {
    this.audio.unlock();
    const shouldMute = !this.audio.isMuted() || !this.music.isMuted();
    this.audio.setMuted(shouldMute);
    this.music.setMuted(shouldMute);
    this.emitHud();
  }

  setDirectionInput(dir: Exclude<Direction, 'NONE'>): void {
    this.audio.unlock();
    this.player.queuedDir = dir;
    if (this.phase === 'READY') {
      this.player.facing = dir;
    }
  }

  triggerSpinjitzu(): boolean {
    this.audio.unlock();
    if (this.phase !== 'PLAYING') return false;
    if (this.player.dragonFormTimer <= 0) return false;
    if (this.player.spinjitzuTimer > 0) return false;
    if (this.player.spinjitzuCooldown > 0) return false;

    this.player.spinjitzuTimer = this.level.spinjitzuDuration;
    this.player.spinjitzuCooldown = this.level.spinjitzuCooldown;
    this.screenShake = Math.max(this.screenShake, 2.5);

    // If stationary, surge forward in facing direction if clear
    if (this.player.dir === 'NONE') {
      const f = this.player.facing;
      const v = DIR_VECTORS[f];
      if (this.maze.isWalkableForPlayer(Math.round(this.player.x) + v.dx, Math.round(this.player.y) + v.dy)) {
        this.player.dir = f;
      }
    }

    this.audio.playSpinjitzu();
    this.onHaptic?.('SPINJITZU');
    this.spawnFloatingText(
      (this.player.x + 0.5) * TILE_PX,
      (this.player.y + 0.1) * TILE_PX,
      'SPINJITZU!',
      this.character.theme.highlight,
    );
    this.spawnBurstParticles(
      (this.player.x + 0.5) * TILE_PX,
      (this.player.y + 0.5) * TILE_PX,
      14,
      this.character.theme.vortexOuter,
      this.character.theme.accent,
      'STUD',
    );
    this.emitHud();
    return true;
  }

  getSnapshot(): HudSnapshot {
    const dragonActive = this.player.dragonFormTimer > 0;
    const dragonMax = this.getEffectiveDragonDuration();
    const dragonRatio = dragonActive
      ? Math.max(0, Math.min(1, this.player.dragonFormTimer / dragonMax))
      : 0;
    const spinActive = this.player.spinjitzuTimer > 0;
    const spinReady = dragonActive && !spinActive && this.player.spinjitzuCooldown <= 0;
    const spinCooldownRatio = !dragonActive
      ? 0
      : spinActive
        ? 1
        : Math.max(0, Math.min(1, 1 - this.player.spinjitzuCooldown / this.level.spinjitzuCooldown));

    return {
      phase: this.phase,
      score: this.score,
      highScore: this.highScore,
      levelNumber: this.level.id,
      levelName: this.level.name,
      lives: this.lives,
      studsRemaining: this.maze.getRemainingCollectibles(),
      totalStuds: this.maze.totalCollectibles,
      dragonFormRatio: dragonRatio,
      dragonFormActive: dragonActive,
      dragonFormWarning:
        dragonActive && this.player.dragonFormTimer <= this.level.dragonFormWarningTime,
      spinjitzuActive: spinActive,
      spinjitzuReady: spinReady,
      spinjitzuCooldownRatio: spinCooldownRatio,
      muted: this.audio.isMuted(),
      musicMuted: this.music.isMuted(),
      difficulty: this.difficulty,
      character: this.character,
      monstersDefeated: this.monstersDefeated,
    };
  }

  /** Exposed for automated logic testing */
  getInternalState() {
    return {
      phase: this.phase,
      maze: this.maze,
      player: this.player,
      monsters: this.monsters,
      score: this.score,
      lives: this.lives,
      dragonComboCount: this.dragonComboCount,
    };
  }

  // ===========================================================================
  // Simulation Step
  // ===========================================================================

  step(dt: number): void {
    this.elapsedTime += dt;
    this.screenShake = Math.max(0, this.screenShake - dt * 12);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.phase === 'TITLE' || this.phase === 'PAUSED' || this.phase === 'GAME_OVER' || this.phase === 'LEVEL_CLEAR') {
      return;
    }

    if (this.phase === 'READY') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'PLAYING';
        this.music.setDragonMode(false);
        this.music.start();
        // Give Lloyd an initial glide if player already queued a valid turn
        if (this.player.queuedDir !== 'NONE') {
          this.tryApplyQueuedDirection();
        }
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'DYING') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.lives--;
        if (this.lives <= 0) {
          this.phase = 'GAME_OVER';
        } else {
          this.resetPositionsOnly();
          this.phase = 'READY';
          this.phaseTimer = 1.4;
        }
        this.emitHud();
      }
      return;
    }

    // === PLAYING PHASE ===

    // 1. Update Dragon Form & Spinjitzu timers
    this.updatePowerTimers(dt);

    // 2. Advance classic Scatter / Chase schedule (paused while Dragon Form active)
    if (this.player.dragonFormTimer <= 0) {
      this.modeTimer -= dt;
      if (this.modeTimer <= 0 && this.modeScheduleIndex < this.level.modeSchedule.length - 1) {
        this.modeScheduleIndex++;
        const nextPhase = this.level.modeSchedule[this.modeScheduleIndex];
        this.globalMode = nextPhase.mode;
        this.modeTimer = nextPhase.duration;
        applyGlobalModeToMonsters(this.monsters, this.globalMode);
      }
    }

    // 3. Move Golden Lloyd
    this.updatePlayer(dt);

    // 4. Collect LEGO Studs, Dragon Heads, & Bonus Blade
    this.handleCollectibles();

    // 5. Update Bonus Artifact timer
    if (this.bonus.active) {
      this.bonus.timer -= dt;
      if (this.bonus.timer <= 0) {
        this.bonus.active = false;
      }
    }

    // 6. Check Level Clear!
    if (this.maze.getRemainingCollectibles() === 0) {
      this.phase = 'LEVEL_CLEAR';
      this.music.stop();
      this.addScore(1000);
      this.audio.playLevelClear();
      this.spawnBurstParticles(
        (this.player.x + 0.5) * TILE_PX,
        (this.player.y + 0.5) * TILE_PX,
        32,
        this.character.theme.primary,
        this.character.theme.accent,
        'BRICK',
      );
      this.emitHud();
      return;
    }

    // 7. Update Elemental Monsters
    updateMonsters({
      monsters: this.monsters,
      maze: this.maze,
      level: this.level,
      difficulty: this.getDifficultyConfig(),
      player: this.player,
      globalMode: this.globalMode,
      eatenStuds: this.maze.getEatenCount(),
      dt,
    });

    // 8. Check Collisions between Lloyd and Elemental Monsters
    this.checkMonsterCollisions();

    this.emitHud();
  }

  private updatePowerTimers(dt: number): void {
    const p = this.player;

    if (p.spinjitzuTimer > 0) {
      p.spinjitzuTimer = Math.max(0, p.spinjitzuTimer - dt);
      this.spinjitzuTrailAccum += dt;
      if (this.spinjitzuTrailAccum >= 0.03) {
        this.spinjitzuTrailAccum = 0;
        const px = (p.x + 0.5) * TILE_PX;
        const py = (p.y + 0.5) * TILE_PX;
        this.particles.push({
          x: px + (Math.random() - 0.5) * 18,
          y: py + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 85,
          vy: (Math.random() - 0.5) * 85,
          size: 4,
          color: Math.random() < 0.7 ? this.character.theme.vortexOuter : this.character.theme.accent,
          highlight: '#ffffff',
          life: 0.28,
          maxLife: 0.28,
          gravity: 0,
          shape: 'STUD',
        });
      }
    } else if (p.spinjitzuCooldown > 0 && p.dragonFormTimer > 0) {
      p.spinjitzuCooldown = Math.max(0, p.spinjitzuCooldown - dt);
    }

    if (p.dragonFormTimer > 0) {
      p.dragonFormTimer -= dt;
      if (p.dragonFormTimer <= 0) {
        p.dragonFormTimer = 0;
        p.spinjitzuTimer = 0;
        p.spinjitzuCooldown = 0;
        this.dragonComboCount = 0;
        this.music.setDragonMode(false);
        endMonstersFrightened(this.monsters, this.globalMode);
      }
    }
  }

  private tryApplyQueuedDirection(): boolean {
    const p = this.player;
    const q = p.queuedDir;
    if (q === 'NONE' || q === p.dir) return false;

    // 180-degree instant reversal works anywhere in a corridor
    if (p.dir !== 'NONE' && OPPOSITE_DIR[p.dir] === q) {
      p.dir = q;
      p.facing = q;
      return true;
    }

    // 90-degree turn (or starting from standstill):
    // Generous cornering window so pressing a turn slightly early OR slightly late
    // cleanly pulls Lloyd into the doorway without missing the turn.
    const cx = Math.round(p.x);
    const cy = Math.round(p.y);
    const qv = DIR_VECTORS[q];

    if (!this.maze.isWalkableForPlayer(cx + qv.dx, cy + qv.dy)) {
      return false;
    }

    if (p.dir === 'NONE') {
      if (Math.hypot(p.x - cx, p.y - cy) <= 0.45) {
        if (qv.dx !== 0) p.y = cy;
        else p.x = cx;
        p.dir = q;
        p.facing = q;
        return true;
      }
      return false;
    }

    const curVec = DIR_VECTORS[p.dir];
    // Signed distance along current travel axis relative to nearest tile center:
    // negative = approaching center, positive = just passed center (late turn press)
    const signedOffset = (p.x - cx) * curVec.dx + (p.y - cy) * curVec.dy;
    const earlyTol = 0.24;
    const lateTol = this.getDifficultyConfig().lateTurnTolerance;

    if (signedOffset >= -earlyTol && signedOffset <= lateTol) {
      // Snap cleanly to the intersection center so Lloyd never snags on a brick corner
      p.x = cx;
      p.y = cy;
      p.dir = q;
      p.facing = q;
      return true;
    }
    return false;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    this.tryApplyQueuedDirection();

    if (p.dir === 'NONE') return;

    const diff = this.getDifficultyConfig();
    let speed = this.level.playerSpeed * diff.playerSpeedMultiplier;
    if (p.spinjitzuTimer > 0) {
      speed *= this.level.spinjitzuSpeedMultiplier;
    } else if (p.dragonFormTimer > 0) {
      speed *= this.level.dragonFormSpeedMultiplier;
    }

    let remaining = speed * dt;
    let guard = 0;

    while (remaining > 0.0001 && guard < 4) {
      guard++;
      const vec = DIR_VECTORS[p.dir];
      const curCol = Math.round(p.x);
      const curRow = Math.round(p.y);

      const distToCenter =
        vec.dx !== 0 ? (curCol - p.x) * vec.dx : (curRow - p.y) * vec.dy;

      // Check if we're crossing tile center this frame and can execute queued perpendicular turn
      if (
        p.queuedDir !== 'NONE' &&
        p.queuedDir !== p.dir &&
        distToCenter >= -0.001 &&
        distToCenter <= remaining + 0.001
      ) {
        const qv = DIR_VECTORS[p.queuedDir];
        if (this.maze.isWalkableForPlayer(curCol + qv.dx, curRow + qv.dy)) {
          const travel = Math.max(0, distToCenter);
          p.x = curCol;
          p.y = curRow;
          remaining -= travel;
          p.dir = p.queuedDir;
          p.facing = p.queuedDir;
          continue;
        }
      }

      const nextCol = curCol + vec.dx;
      const nextRow = curRow + vec.dy;
      const blocked = !this.maze.isWalkableForPlayer(nextCol, nextRow);

      if (blocked && distToCenter <= remaining) {
        p.x = curCol;
        p.y = curRow;
        p.dir = 'NONE';
        remaining = 0;
        break;
      }

      p.x += vec.dx * remaining;
      p.y += vec.dy * remaining;
      p.animTime += dt;
      remaining = 0;

      // Wrap seamlessly across side tunnels
      p.x = this.maze.wrapContinuousX(p.x, p.y);
    }
  }

  private handleCollectibles(): void {
    const p = this.player;
    const centerCol = this.maze.wrapCol(Math.round(p.x));
    const centerRow = Math.round(p.y);

    // Normal pickup eats tile under Lloyd; active Spinjitzu sweeps a wider radius!
    const tilesToCheck: Array<{ col: number; row: number }> = [{ col: centerCol, row: centerRow }];
    if (p.spinjitzuTimer > 0) {
      for (const offset of [
        { dc: 1, dr: 0 },
        { dc: -1, dr: 0 },
        { dc: 0, dr: 1 },
        { dc: 0, dr: -1 },
      ]) {
        const nc = centerCol + offset.dc;
        const nr = centerRow + offset.dr;
        if (Math.hypot(p.x - nc, p.y - nr) <= 1.05) {
          tilesToCheck.push({ col: nc, row: nr });
        }
      }
    }

    for (const tile of tilesToCheck) {
      const item = this.maze.consumeCollectible(tile.col, tile.row);
      if (item === 'STUD') {
        this.addScore(10);
        this.audio.playStud();
        this.checkBonusSpawnThreshold();
      } else if (item === 'DRAGON_HEAD') {
        this.addScore(50);
        this.activateDragonForm(tile.col, tile.row);
        this.checkBonusSpawnThreshold();
      }
    }

    // Bonus Golden Blade pickup
    if (this.bonus.active) {
      const dist = Math.hypot(p.x - this.bonus.col, p.y - this.bonus.row);
      if (dist <= (p.spinjitzuTimer > 0 ? 1.05 : 0.65)) {
        this.bonus.active = false;
        this.addScore(this.bonus.points);
        this.audio.playBonus();
        this.spawnFloatingText(
          (this.bonus.col + 0.5) * TILE_PX,
          (this.bonus.row + 0.3) * TILE_PX,
          `+${this.bonus.points}`,
          '#59ff9e',
        );
        this.spawnBurstParticles(
          (this.bonus.col + 0.5) * TILE_PX,
          (this.bonus.row + 0.5) * TILE_PX,
          16,
          this.character.theme.primary,
          '#59ff9e',
          'STUD',
        );
      }
    }
  }

  private checkBonusSpawnThreshold(): void {
    const eaten = this.maze.getEatenCount();
    const threshold = this.level.bonusStudThresholds[this.triggeredBonusIndex];
    if (threshold !== undefined && eaten >= threshold) {
      this.triggeredBonusIndex++;
      this.bonus.active = true;
      this.bonus.timer = this.level.bonusDuration;
    }
  }

  private activateDragonForm(col: number, row: number): void {
    this.player.dragonFormTimer = this.getEffectiveDragonDuration();
    this.player.spinjitzuCooldown = 0; // Ready immediately!
    this.dragonComboCount = 0;
    this.screenShake = Math.max(this.screenShake, 2.2);

    triggerMonstersFrightened(this.monsters);
    this.music.setDragonMode(true);
    this.audio.playDragonForm();
    this.onHaptic?.('DRAGON_FORM');

    const px = (col + 0.5) * TILE_PX;
    const py = (row + 0.5) * TILE_PX;
    this.spawnFloatingText(px, py - 12, 'DRAGON FORM!', this.character.theme.highlight);
    this.spawnBurstParticles(
      px,
      py,
      20,
      this.character.theme.primary,
      this.character.theme.accent,
      'BRICK',
    );
  }

  private checkMonsterCollisions(): void {
    const p = this.player;
    const hitRadius = p.spinjitzuTimer > 0 ? 1.05 : 0.62;

    for (const m of this.monsters) {
      if (m.mode === 'IN_LAIR' || m.mode === 'EXITING' || m.mode === 'EATEN') continue;
      if (m.stunTimer > 0) continue;

      const dist = Math.hypot(p.x - m.x, p.y - m.y);
      if (dist > hitRadius) continue;

      if (m.mode === 'FRIGHTENED') {
        // Defeat the Elemental Monster!
        const comboPoints = 200 * Math.pow(2, Math.min(this.dragonComboCount, 3));
        this.audio.playMonsterDefeat(this.dragonComboCount);
        this.onHaptic?.('MONSTER_DEFEAT');
        this.dragonComboCount++;
        this.monstersDefeated++;
        this.addScore(comboPoints);

        m.mode = 'EATEN';
        m.lastDecisionTileKey = '';
        this.screenShake = Math.max(this.screenShake, 3.0);

        const mx = (m.x + 0.5) * TILE_PX;
        const my = (m.y + 0.5) * TILE_PX;
        this.spawnFloatingText(mx, my - 4, `+${comboPoints}`, '#fff4a3');
        this.spawnBurstParticles(
          mx,
          my,
          18,
          m.config.palette.body,
          m.config.palette.highlight,
          'BRICK',
        );
      } else if (p.spinjitzuTimer > 0) {
        // Active Spinjitzu tornado safely knocks back & stuns a freshly respawned monster!
        m.stunTimer = 1.5;
        const rev = OPPOSITE_DIR[m.dir];
        if (rev !== 'NONE') m.dir = rev;
        this.audio.playStun();
        this.spawnFloatingText(
          (m.x + 0.5) * TILE_PX,
          (m.y + 0.2) * TILE_PX,
          'STUN!',
          '#7de8ff',
        );
        this.spawnBurstParticles(
          (m.x + 0.5) * TILE_PX,
          (m.y + 0.5) * TILE_PX,
          10,
          this.character.theme.vortexOuter,
          '#ffffff',
          'SPARK',
        );
      } else {
        // Lloyd takes a hit!
        this.phase = 'DYING';
        this.phaseTimer = 1.15;
        this.player.dragonFormTimer = 0;
        this.player.spinjitzuTimer = 0;
        this.music.stop();
        this.music.setDragonMode(false);
        this.screenShake = 4.0;
        this.audio.playDeath();
        this.onHaptic?.('DEATH');
        this.spawnBurstParticles(
          (p.x + 0.5) * TILE_PX,
          (p.y + 0.5) * TILE_PX,
          22,
          this.character.theme.primary,
          this.character.theme.accent,
          'BRICK',
        );
        this.emitHud();
        return;
      }
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.saveHighScore();
    }
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    count: number,
    primaryColor: string,
    secondaryColor: string,
    shape: Particle['shape'],
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 55 + Math.random() * 125;
      const life = 0.35 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 26,
        size: shape === 'BRICK' ? 5.5 : 3.5,
        color: i % 3 === 0 ? secondaryColor : primaryColor,
        highlight: '#ffffff',
        life,
        maxLife: life,
        gravity: shape === 'BRICK' ? 210 : 48,
        shape,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 34 * dt;
    }
  }

  private emitHud(): void {
    this.onHudUpdate?.(this.getSnapshot());
  }

  render(): void {
    if (!this.renderer) return;
    const dyingProgress =
      this.phase === 'DYING' ? Math.max(0, Math.min(1, 1 - this.phaseTimer / 1.15)) : 0;
    const dragonWarning =
      this.player.dragonFormTimer > 0 &&
      this.player.dragonFormTimer <= this.level.dragonFormWarningTime;

    this.renderer.renderFrame({
      maze: this.maze,
      character: this.character,
      player: this.player,
      monsters: this.monsters,
      bonus: this.bonus,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      time: this.elapsedTime,
      dragonFormWarning: dragonWarning,
      dyingProgress,
      readyText: this.phase === 'READY' ? 'NINJA-GO!' : null,
      screenShake: this.screenShake,
    });
  }
}
