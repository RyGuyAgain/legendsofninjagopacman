import type {
  BonusItem,
  BossEntity,
  BossProjectile,
  CharacterConfig,
  CharacterId,
  DifficultyConfig,
  DifficultyId,
  Direction,
  ElementalEffect,
  ElementalProjectile,
  FloatingText,
  GamePhase,
  HudSnapshot,
  LevelConfig,
  MonsterEntity,
  Particle,
  PlayerState,
} from '../types.ts';
import { CHARACTER_LIST, CHARACTERS, ELEMENTAL_MONSTERS } from '../config/characters.ts';
import { DEFAULT_DIFFICULTY, DIFFICULTIES, getLevelByNumber, LEVEL_1, LEVELS } from '../config/levels.ts';
import { DIR_VECTORS, Maze, OPPOSITE_DIR } from './maze.ts';
import {
  applyGlobalModeToMonsters,
  createInitialMonsters,
  endMonstersFrightened,
  triggerMonstersFrightened,
  updateMonsters,
} from './monsters.ts';
import { createLordGarmadonBoss, updateLordGarmadon } from './boss.ts';
import { PixelRenderer, TILE_PX } from '../sprites/pixelRenderer.ts';
import { SoundEngine } from '../audio/sfx.ts';
import { MusicEngine } from '../audio/music.ts';

const HIGH_SCORE_KEY = 'ninjago_pacman_high_score_v1';

export type HapticEvent =
  | 'DRAGON_FORM'
  | 'SPINJITZU'
  | 'ELEMENTAL_WEAPON'
  | 'MONSTER_DEFEAT'
  | 'BOSS_HIT'
  | 'DEATH';

export class NinjagoPacmanGame {
  private readonly renderer: PixelRenderer | null;
  private readonly audio: SoundEngine;
  private readonly music: MusicEngine;
  private readonly onHudUpdate?: (snapshot: HudSnapshot) => void;
  private readonly onHaptic?: (event: HapticEvent) => void;

  private character: CharacterConfig = CHARACTERS.golden_lloyd;
  private difficulty: DifficultyId = DEFAULT_DIFFICULTY;
  private selectedStartLevel = 1;
  private level: LevelConfig = LEVEL_1;
  private maze: Maze = new Maze(LEVEL_1);
  private player: PlayerState;
  private monsters: MonsterEntity[] = [];
  private boss: BossEntity | null = null;
  private elementalProjectiles: ElementalProjectile[] = [];
  private elementalEffects: ElementalEffect[] = [];
  private bossProjectiles: BossProjectile[] = [];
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
  private dragonHeadRespawnTimer = 0;
  private nextProjId = 1;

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
      weaponCharge: 1.0, // Elemental weapon starts charged & ready!
      weaponCastTimer: 0,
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
    this.monsters = createInitialMonsters(ELEMENTAL_MONSTERS, this.maze);
    this.elementalProjectiles = [];
    this.elementalEffects = [];
    this.bossProjectiles = [];
    if (this.boss && this.boss.hp > 0) {
      this.boss.x = this.maze.gateTile.col;
      this.boss.y = this.maze.gateTile.row - 1;
      this.boss.dir = 'LEFT';
      this.boss.stunTimer = 0;
      this.boss.frozenTimer = 0;
      this.boss.telegraphTimer = 0;
      this.boss.attackCooldown = (this.level.bossConfig?.attackInterval ?? 4.4) * 0.9;
      this.boss.lastDecisionTileKey = '';
    }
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
    this.elementalProjectiles = [];
    this.elementalEffects = [];
    this.bossProjectiles = [];
    this.triggeredBonusIndex = 0;
    this.dragonHeadRespawnTimer = 0;
    this.screenShake = 0;
    this.boss = createLordGarmadonBoss(this.level, this.maze, this.getDifficultyConfig());
    this.resetPositionsOnly();
    this.renderer?.resizeForMaze(this.maze);
    this.music.setTheme(this.level.musicTheme);

    if (enterReady) {
      this.phase = 'READY';
      this.phaseTimer = this.level.isBossLevel ? 2.0 : 1.65;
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

  selectStartLevel(levelNumber: number): LevelConfig {
    const target = getLevelByNumber(levelNumber);
    this.selectedStartLevel = target.id;
    if (this.phase === 'TITLE') {
      this.level = target;
      this.resetLevel(false);
    } else {
      this.emitHud();
    }
    return target;
  }

  cycleStartLevel(delta: number): LevelConfig {
    const nextNum = ((this.selectedStartLevel - 1 + delta + LEVELS.length) % LEVELS.length) + 1;
    return this.selectStartLevel(nextNum);
  }

  startNewGame(startLevelNumber?: number): void {
    this.audio.unlock();
    this.music.stop();
    this.music.setDragonMode(false);
    if (typeof startLevelNumber === 'number') {
      this.selectedStartLevel = getLevelByNumber(startLevelNumber).id;
    }
    this.level = getLevelByNumber(this.selectedStartLevel);
    this.score = 0;
    this.lives = 3;
    this.monstersDefeated = 0;
    this.resetLevel(true);
    this.audio.playStart();
  }

  startNextLevel(): boolean {
    if (this.level.id >= LEVELS.length) {
      this.startNewGame(1);
      return false;
    }
    this.audio.unlock();
    this.music.stop();
    this.music.setDragonMode(false);
    this.level = getLevelByNumber(this.level.id + 1);
    // Grant +1 bonus life every 3 levels or when entering the Final Boss arena (max 5 lives)
    if (this.level.id % 3 === 1 || this.level.isBossLevel) {
      this.lives = Math.min(5, this.lives + 1);
    }
    this.resetLevel(true);
    this.audio.playStart();
    return true;
  }

  retryCurrentLevel(): void {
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
    this.level = getLevelByNumber(this.selectedStartLevel);
    this.resetLevel(false);
  }

  getDifficultyConfig(): DifficultyConfig {
    return DIFFICULTIES[this.difficulty];
  }

  setDifficulty(id: DifficultyId): void {
    this.difficulty = id;
    if (this.phase === 'TITLE') {
      this.boss = createLordGarmadonBoss(this.level, this.maze, this.getDifficultyConfig());
    }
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

  /**
   * Fires the selected Ninja's signature Elemental Power Special Weapon!
   */
  triggerElementalWeapon(): boolean {
    this.audio.unlock();
    if (this.phase !== 'PLAYING') return false;
    if (this.player.weaponCharge < 0.999) return false;

    const weapon = this.character.weapon;
    const p = this.player;
    p.weaponCharge = 0;
    p.weaponCastTimer = 0.25;

    const vec = DIR_VECTORS[p.facing];
    const px = (p.x + 0.5) * TILE_PX;
    const py = (p.y + 0.5) * TILE_PX;

    this.audio.playElementalWeapon(weapon.kind);
    this.onHaptic?.('ELEMENTAL_WEAPON');
    this.spawnFloatingText(px, py - 10, `${weapon.shortName}!`, weapon.highlight);

    // Clear nearby incoming Lord Garmadon Dark Bolts on cast!
    this.clearBossProjectilesNear(p.x, p.y, 2.2);

    switch (weapon.kind) {
      case 'FIREBALL': {
        // Kai: Blazing Fireball Wave piercing straight down the corridor + impact explosion
        this.elementalProjectiles.push({
          id: this.nextProjId++,
          kind: 'FIREBALL',
          x: p.x + vec.dx * 0.35,
          y: p.y + vec.dy * 0.35,
          vx: vec.dx * 13.5,
          vy: vec.dy * 13.5,
          color: weapon.color,
          highlight: weapon.highlight,
          life: 1.8,
          maxLife: 1.8,
          radius: 0.95,
          hitTargets: new Set<string>(),
        });
        this.screenShake = Math.max(this.screenShake, 2.0);
        this.spawnBurstParticles(px, py, 14, weapon.color, weapon.highlight, 'SPARK');
        break;
      }

      case 'CHAIN_LIGHTNING': {
        // Jay: Chain Lightning arcs across up to 3 active targets (Boss + Monsters)!
        const struck = this.executeChainLightning();
        this.screenShake = Math.max(this.screenShake, 2.2);
        if (!struck) {
          // If no enemy was in immediate chain range, send an electric bolt down the corridor!
          this.elementalProjectiles.push({
            id: this.nextProjId++,
            kind: 'CHAIN_LIGHTNING',
            x: p.x + vec.dx * 0.35,
            y: p.y + vec.dy * 0.35,
            vx: vec.dx * 15.0,
            vy: vec.dy * 15.0,
            color: weapon.color,
            highlight: weapon.highlight,
            life: 1.2,
            maxLife: 1.2,
            radius: 1.0,
            hitTargets: new Set<string>(),
          });
        }
        this.spawnBurstParticles(px, py, 16, weapon.color, weapon.highlight, 'SPARK');
        break;
      }

      case 'QUAKE_SLAM': {
        // Cole: 360° Earth Quake Shockwave — stuns & knocks back nearby enemies + sweeps studs!
        const radius = 3.8;
        this.elementalEffects.push({
          kind: 'RING',
          x: p.x,
          y: p.y,
          radius: 0.5,
          maxRadius: radius,
          color: weapon.color,
          highlight: weapon.highlight,
          life: 0.45,
          maxLife: 0.45,
        });
        this.screenShake = Math.max(this.screenShake, 4.0);
        this.sweepStudsInRadius(p.x, p.y, 2.3);
        this.clearBossProjectilesNear(p.x, p.y, radius);
        this.applyAreaElementalHit(p.x, p.y, radius, weapon.stunDuration, weapon.bossDamage, false, true);
        this.spawnBurstParticles(px, py, 22, '#9a5827', weapon.color, 'BRICK');
        break;
      }

      case 'CRYO_BEAM': {
        // Zane: Piercing Glacial Cryo Beam that freezes monsters solid in LEGO ice blocks!
        this.elementalProjectiles.push({
          id: this.nextProjId++,
          kind: 'CRYO_BEAM',
          x: p.x + vec.dx * 0.35,
          y: p.y + vec.dy * 0.35,
          vx: vec.dx * 14.2,
          vy: vec.dy * 14.2,
          color: weapon.color,
          highlight: weapon.highlight,
          life: 1.8,
          maxLife: 1.8,
          radius: 0.95,
          hitTargets: new Set<string>(),
        });
        this.screenShake = Math.max(this.screenShake, 1.8);
        this.spawnBurstParticles(px, py, 16, weapon.color, '#ffffff', 'SPARK');
        break;
      }

      case 'TIDAL_SURGE': {
        // Nya: Expanding Water Surge + forward Tidal Wave that pushes monsters back & sweeps studs!
        this.elementalEffects.push({
          kind: 'RING',
          x: p.x,
          y: p.y,
          radius: 0.4,
          maxRadius: 2.9,
          color: weapon.color,
          highlight: weapon.highlight,
          life: 0.42,
          maxLife: 0.42,
        });
        this.sweepStudsInRadius(p.x, p.y, 2.1);
        this.applyAreaElementalHit(p.x, p.y, 2.9, weapon.stunDuration, weapon.bossDamage, false, true);
        this.elementalProjectiles.push({
          id: this.nextProjId++,
          kind: 'TIDAL_SURGE',
          x: p.x + vec.dx * 0.35,
          y: p.y + vec.dy * 0.35,
          vx: vec.dx * 11.5,
          vy: vec.dy * 11.5,
          color: weapon.color,
          highlight: weapon.highlight,
          life: 1.5,
          maxLife: 1.5,
          radius: 1.15,
          hitTargets: new Set<string>(),
        });
        this.screenShake = Math.max(this.screenShake, 2.2);
        this.spawnBurstParticles(px, py, 18, weapon.color, weapon.highlight, 'STUD');
        break;
      }

      case 'ENERGY_ORB': {
        // Golden Lloyd: Radiant Golden Energy Orb + emerald starburst on impact!
        this.elementalProjectiles.push({
          id: this.nextProjId++,
          kind: 'ENERGY_ORB',
          x: p.x + vec.dx * 0.35,
          y: p.y + vec.dy * 0.35,
          vx: vec.dx * 13.0,
          vy: vec.dy * 13.0,
          color: weapon.color,
          highlight: weapon.highlight,
          life: 1.9,
          maxLife: 1.9,
          radius: 1.0,
          hitTargets: new Set<string>(),
        });
        this.screenShake = Math.max(this.screenShake, 2.4);
        this.spawnBurstParticles(px, py, 18, this.character.theme.primary, weapon.color, 'STUD');
        break;
      }

      case 'OBJECT_DISC': {
        // Aaron: Returning Object Spinjitzu Boomerang that sweeps studs and hits twice!
        this.elementalProjectiles.push({
          id: this.nextProjId++,
          kind: 'OBJECT_DISC',
          x: p.x + vec.dx * 0.35,
          y: p.y + vec.dy * 0.35,
          vx: vec.dx * 12.8,
          vy: vec.dy * 12.8,
          color: weapon.color,
          highlight: weapon.highlight,
          life: 1.9,
          maxLife: 1.9,
          radius: 1.0,
          returning: false,
          hitTargets: new Set<string>(),
        });
        this.screenShake = Math.max(this.screenShake, 2.0);
        this.spawnBurstParticles(px, py, 14, weapon.color, this.character.theme.accent, 'STUD');
        break;
      }
    }

    this.emitHud();
    return true;
  }

  /**
   * Smart primary action helper (e.g. Space bar):
   * - During Dragon Form: triggers Spinjitzu Dash!
   * - Otherwise: triggers Elemental Power Special Weapon if charged!
   */
  triggerPrimaryPower(): boolean {
    if (this.player.dragonFormTimer > 0) {
      if (this.triggerSpinjitzu()) return true;
      return this.triggerElementalWeapon();
    }
    return this.triggerElementalWeapon();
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

    const weaponRatio = Math.max(0, Math.min(1, this.player.weaponCharge));

    return {
      phase: this.phase,
      score: this.score,
      highScore: this.highScore,
      levelNumber: this.level.id,
      totalLevels: LEVELS.length,
      selectedStartLevel: this.selectedStartLevel,
      levelName: this.level.name,
      levelBadge: this.level.badge,
      levelTheme: this.level.theme,
      isChristmas: Boolean(this.level.isChristmas),
      isBossLevel: Boolean(this.level.isBossLevel),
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
      weaponChargeRatio: weaponRatio,
      weaponReady: weaponRatio >= 0.999,
      bossActive: Boolean(this.boss && this.boss.hp > 0),
      bossName: this.boss?.name ?? 'LORD GARMADON',
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 0,
      bossEnraged: Boolean(this.boss?.enraged),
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
      level: this.level,
      maze: this.maze,
      player: this.player,
      monsters: this.monsters,
      boss: this.boss,
      elementalProjectiles: this.elementalProjectiles,
      elementalEffects: this.elementalEffects,
      bossProjectiles: this.bossProjectiles,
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
    this.updateElementalEffects(dt);

    if (
      this.phase === 'TITLE' ||
      this.phase === 'PAUSED' ||
      this.phase === 'GAME_OVER' ||
      this.phase === 'LEVEL_CLEAR' ||
      this.phase === 'VICTORY'
    ) {
      return;
    }

    if (this.phase === 'READY') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'PLAYING';
        this.music.setTheme(this.level.musicTheme);
        this.music.setDragonMode(false);
        this.music.start();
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

    // 1. Update Dragon Form, Spinjitzu & Elemental Weapon recharge timers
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

    // 3. Move Active Ninja
    this.updatePlayer(dt);

    // 4. Collect LEGO Studs, Dragon Heads, & Bonus Artifact
    this.handleCollectibles();

    // 5. Update Elemental Weapon Projectiles
    this.updateElementalProjectiles(dt);

    // 6. Update Bonus Artifact timer
    if (this.bonus.active) {
      this.bonus.timer -= dt;
      if (this.bonus.timer <= 0) {
        this.bonus.active = false;
      }
    }

    // 7. Boss Level Dragon Head Respawn Timer (prevents softlock during Lord Garmadon fight)
    if (this.level.isBossLevel && this.boss && this.boss.hp > 0 && this.level.bossConfig) {
      if (this.maze.getRemainingDragonHeads() === 0) {
        this.dragonHeadRespawnTimer += dt;
        if (this.dragonHeadRespawnTimer >= this.level.bossConfig.dragonHeadRespawnSec) {
          this.dragonHeadRespawnTimer = 0;
          const restored = this.maze.respawnDragonHeads();
          if (restored > 0) {
            this.audio.playBonus();
            this.spawnFloatingText(
              (this.maze.cols * 0.5) * TILE_PX,
              (this.maze.bonusSpawn.row) * TILE_PX,
              'DRAGON HEADS RECHARGED!',
              this.character.theme.highlight,
            );
          }
        }
      } else {
        this.dragonHeadRespawnTimer = 0;
      }
    }

    // 8. Check Level Clear (standard levels clear on 0 collectibles; Boss level clears when Lord Garmadon reaches 0 HP!)
    if (!this.level.isBossLevel && this.maze.getRemainingCollectibles() === 0) {
      this.completeLevel();
      return;
    }

    // 9. Update Elemental Monsters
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

    // 10. Update Lord Garmadon Final Boss & Dark Bolts
    if (this.boss && this.boss.hp > 0) {
      updateLordGarmadon({
        boss: this.boss,
        maze: this.maze,
        level: this.level,
        difficulty: this.getDifficultyConfig(),
        player: this.player,
        dt,
        nextProjectileId: () => this.nextProjId++,
        onFireProjectiles: (bolts) => {
          this.bossProjectiles.push(...bolts);
          this.audio.playBossAttack();
        },
      });
    }
    this.updateBossProjectiles(dt);

    // 11. Check Collisions (Monsters + Lord Garmadon + Boss Bolts)
    this.checkMonsterCollisions();
    if (this.phase === 'PLAYING') {
      this.checkBossCollisions();
    }

    this.emitHud();
  }

  private completeLevel(): void {
    const clearBonus = 1000 + (this.level.id - 1) * 250;
    this.music.stop();
    this.addScore(clearBonus);
    this.audio.playLevelClear();
    this.spawnBurstParticles(
      (this.player.x + 0.5) * TILE_PX,
      (this.player.y + 0.5) * TILE_PX,
      36,
      this.character.theme.primary,
      this.character.theme.accent,
      'BRICK',
    );
    this.phase = this.level.id >= LEVELS.length ? 'VICTORY' : 'LEVEL_CLEAR';
    this.emitHud();
  }

  private updatePowerTimers(dt: number): void {
    const p = this.player;

    // Passive Elemental Special Weapon charge
    if (p.weaponCharge < 1) {
      const rate = 1 / this.character.weapon.cooldownSec;
      p.weaponCharge = Math.min(1, p.weaponCharge + rate * dt);
    }
    if (p.weaponCastTimer > 0) {
      p.weaponCastTimer = Math.max(0, p.weaponCastTimer - dt);
    }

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

    if (p.dir !== 'NONE' && OPPOSITE_DIR[p.dir] === q) {
      p.dir = q;
      p.facing = q;
      return true;
    }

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
    const signedOffset = (p.x - cx) * curVec.dx + (p.y - cy) * curVec.dy;
    const earlyTol = 0.24;
    const lateTol = this.getDifficultyConfig().lateTurnTolerance;

    if (signedOffset >= -earlyTol && signedOffset <= lateTol) {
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

      p.x = this.maze.wrapContinuousX(p.x, p.y);
    }
  }

  private handleCollectibles(): void {
    const p = this.player;
    const centerCol = this.maze.wrapCol(Math.round(p.x));
    const centerRow = Math.round(p.y);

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
        this.player.weaponCharge = Math.min(1, this.player.weaponCharge + 0.055);
        this.audio.playStud();
        this.checkBonusSpawnThreshold();
      } else if (item === 'DRAGON_HEAD') {
        this.addScore(50);
        this.player.weaponCharge = Math.min(1, this.player.weaponCharge + 0.25);
        this.activateDragonForm(tile.col, tile.row);
        this.checkBonusSpawnThreshold();
      }
    }

    if (this.bonus.active) {
      const dist = Math.hypot(p.x - this.bonus.col, p.y - this.bonus.row);
      if (dist <= (p.spinjitzuTimer > 0 ? 1.05 : 0.65)) {
        this.bonus.active = false;
        this.addScore(this.bonus.points);
        this.player.weaponCharge = 1.0;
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

  private sweepStudsInRadius(cx: number, cy: number, radius: number): void {
    const minC = Math.max(0, Math.floor(cx - radius));
    const maxC = Math.min(this.maze.cols - 1, Math.ceil(cx + radius));
    const minR = Math.max(0, Math.floor(cy - radius));
    const maxR = Math.min(this.maze.rows - 1, Math.ceil(cy + radius));
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (Math.hypot(c - cx, r - cy) <= radius && this.maze.getCollectible(c, r) === 'STUD') {
          this.maze.consumeCollectible(c, r);
          this.addScore(10);
          this.checkBonusSpawnThreshold();
        }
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
    this.player.spinjitzuCooldown = 0;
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

  // ===========================================================================
  // Elemental Weapon Resolution & Projectiles
  // ===========================================================================

  private executeChainLightning(): boolean {
    const weapon = this.character.weapon;
    const p = this.player;
    const hitIds = new Set<string>();
    const chainPoints: Array<{ x: number; y: number }> = [{ x: p.x, y: p.y }];
    let curX = p.x;
    let curY = p.y;
    let maxRange = 7.5;

    for (let bounce = 0; bounce < 3; bounce++) {
      let bestDist = maxRange;
      let bestTarget:
        | { type: 'boss'; entity: BossEntity }
        | { type: 'monster'; entity: MonsterEntity }
        | null = null;

      if (this.boss && this.boss.hp > 0 && !hitIds.has('boss')) {
        const d = Math.hypot(this.boss.x - curX, this.boss.y - curY);
        if (d <= bestDist) {
          bestDist = d;
          bestTarget = { type: 'boss', entity: this.boss };
        }
      }

      for (const m of this.monsters) {
        if (m.mode === 'IN_LAIR' || m.mode === 'EXITING' || m.mode === 'EATEN') continue;
        if (hitIds.has(m.config.id)) continue;
        const d = Math.hypot(m.x - curX, m.y - curY);
        if (d <= bestDist) {
          bestDist = d;
          bestTarget = { type: 'monster', entity: m };
        }
      }

      if (!bestTarget) break;

      if (bestTarget.type === 'boss') {
        hitIds.add('boss');
        curX = bestTarget.entity.x;
        curY = bestTarget.entity.y;
        chainPoints.push({ x: curX, y: curY });
        this.damageLordGarmadon(weapon.bossDamage, 2.0, false, 'ZAPPED!');
      } else {
        hitIds.add(bestTarget.entity.config.id);
        curX = bestTarget.entity.x;
        curY = bestTarget.entity.y;
        chainPoints.push({ x: curX, y: curY });
        this.hitMonsterWithElement(bestTarget.entity, weapon.stunDuration, false, false, 'ZAP!');
      }
      maxRange = 5.5;
    }

    if (chainPoints.length > 1) {
      this.elementalEffects.push({
        kind: 'LIGHTNING_ARC',
        x: p.x,
        y: p.y,
        points: chainPoints,
        radius: 0,
        maxRadius: 0,
        color: weapon.color,
        highlight: weapon.highlight,
        life: 0.42,
        maxLife: 0.42,
      });
      return true;
    }
    return false;
  }

  private hitMonsterWithElement(
    m: MonsterEntity,
    stunSec: number,
    freeze: boolean,
    knockback: boolean,
    label: string,
  ): void {
    const mx = (m.x + 0.5) * TILE_PX;
    const my = (m.y + 0.5) * TILE_PX;

    if (m.mode === 'FRIGHTENED') {
      // Defeat frightened monster outright for full Dragon combo points!
      const comboPoints = 200 * Math.pow(2, Math.min(this.dragonComboCount, 3));
      this.audio.playMonsterDefeat(this.dragonComboCount);
      this.onHaptic?.('MONSTER_DEFEAT');
      this.dragonComboCount++;
      this.monstersDefeated++;
      this.addScore(comboPoints);
      m.mode = 'EATEN';
      m.stunTimer = 0;
      m.frozenTimer = 0;
      m.lastDecisionTileKey = '';
      this.spawnFloatingText(mx, my - 4, `+${comboPoints}`, '#fff4a3');
      this.spawnBurstParticles(mx, my, 16, m.config.palette.body, m.config.palette.highlight, 'BRICK');
      return;
    }

    if (freeze) {
      m.frozenTimer = Math.max(m.frozenTimer, stunSec);
      m.stunTimer = Math.max(m.stunTimer, stunSec);
    } else {
      m.stunTimer = Math.max(m.stunTimer, stunSec);
    }

    if (knockback) {
      // Nudge monster away from player along open axis if safe
      const dx = m.x - this.player.x;
      const dy = m.y - this.player.y;
      const pushDir: Exclude<Direction, 'NONE'> =
        Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'RIGHT' : 'LEFT') : dy >= 0 ? 'DOWN' : 'UP';
      const pv = DIR_VECTORS[pushDir];
      const nc = Math.round(m.x) + pv.dx;
      const nr = Math.round(m.y) + pv.dy;
      if (this.maze.isWalkableForPlayer(nc, nr)) {
        m.x = nc;
        m.y = nr;
        m.dir = pushDir;
        m.lastDecisionTileKey = '';
      }
    } else {
      const rev = OPPOSITE_DIR[m.dir];
      if (rev !== 'NONE') m.dir = rev;
    }

    this.addScore(50);
    this.audio.playStun();
    this.spawnFloatingText(mx, my - 6, label, this.character.weapon.highlight);
    this.spawnBurstParticles(mx, my, 10, this.character.weapon.color, '#ffffff', 'SPARK');
  }

  private applyAreaElementalHit(
    cx: number,
    cy: number,
    radius: number,
    stunSec: number,
    bossDamage: number,
    freeze: boolean,
    knockback: boolean,
  ): void {
    const label = freeze ? 'FROZEN!' : knockback ? 'BLAST!' : 'STUN!';
    for (const m of this.monsters) {
      if (m.mode === 'IN_LAIR' || m.mode === 'EXITING' || m.mode === 'EATEN') continue;
      if (Math.hypot(m.x - cx, m.y - cy) <= radius) {
        this.hitMonsterWithElement(m, stunSec, freeze, knockback, label);
      }
    }
    if (this.boss && this.boss.hp > 0 && Math.hypot(this.boss.x - cx, this.boss.y - cy) <= radius + 0.4) {
      this.damageLordGarmadon(bossDamage, freeze ? 2.6 : 1.8, freeze, label);
    }
  }

  private clearBossProjectilesNear(cx: number, cy: number, radius: number): void {
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const bp = this.bossProjectiles[i];
      if (Math.hypot(bp.x - cx, bp.y - cy) <= radius) {
        this.spawnBurstParticles(
          (bp.x + 0.5) * TILE_PX,
          (bp.y + 0.5) * TILE_PX,
          6,
          '#c084fc',
          '#ffffff',
          'SPARK',
        );
        this.bossProjectiles.splice(i, 1);
      }
    }
  }

  private updateElementalProjectiles(dt: number): void {
    const weapon = this.character.weapon;

    for (let i = this.elementalProjectiles.length - 1; i >= 0; i--) {
      const proj = this.elementalProjectiles[i];
      proj.life -= dt;
      if (proj.life <= 0) {
        this.elementalProjectiles.splice(i, 1);
        continue;
      }

      // Aaron's Object Spinjitzu Disc homes smoothly back to Aaron on the return leg!
      if (proj.kind === 'OBJECT_DISC' && proj.returning) {
        const dx = this.player.x - proj.x;
        const dy = this.player.y - proj.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.65) {
          this.elementalProjectiles.splice(i, 1);
          continue;
        }
        proj.vx = (dx / dist) * 14.5;
        proj.vy = (dy / dist) * 14.5;
      }

      const nextX = proj.x + proj.vx * dt;
      const nextY = proj.y + proj.vy * dt;
      const nextCol = Math.round(nextX);
      const nextRow = Math.round(nextY);

      // Deflect any Lord Garmadon Dark Bolts along the way!
      this.clearBossProjectilesNear(nextX, nextY, 1.15);

      // Sweep studs for Aaron's Disc and Nya's Tidal Wave!
      if (proj.kind === 'OBJECT_DISC' || proj.kind === 'TIDAL_SURGE') {
        if (this.maze.getCollectible(nextCol, nextRow) === 'STUD') {
          this.maze.consumeCollectible(nextCol, nextRow);
          this.addScore(10);
          this.checkBonusSpawnThreshold();
        }
      }

      // Wall impact handling (Boomerang reverses instead of dying; Fireball / Cryo / Energy burst!)
      if (!proj.returning && this.maze.isWall(nextCol, nextRow)) {
        if (proj.kind === 'OBJECT_DISC') {
          proj.returning = true;
          proj.hitTargets.clear(); // Can strike again on the return sweep!
          proj.life = Math.max(proj.life, 0.9);
          this.spawnBurstParticles(
            (proj.x + 0.5) * TILE_PX,
            (proj.y + 0.5) * TILE_PX,
            8,
            proj.color,
            proj.highlight,
            'SPARK',
          );
          continue;
        }

        // Splash burst on wall hit
        const burstRadius =
          proj.kind === 'ENERGY_ORB' ? 2.6 : proj.kind === 'CRYO_BEAM' ? 2.3 : 1.9;
        this.elementalEffects.push({
          kind: 'RING',
          x: proj.x,
          y: proj.y,
          radius: 0.35,
          maxRadius: burstRadius,
          color: proj.color,
          highlight: proj.highlight,
          life: 0.34,
          maxLife: 0.34,
        });
        this.applyAreaElementalHit(
          proj.x,
          proj.y,
          burstRadius,
          weapon.stunDuration,
          weapon.bossDamage,
          proj.kind === 'CRYO_BEAM',
          proj.kind === 'TIDAL_SURGE',
        );
        this.spawnBurstParticles(
          (proj.x + 0.5) * TILE_PX,
          (proj.y + 0.5) * TILE_PX,
          14,
          proj.color,
          proj.highlight,
          'SPARK',
        );
        this.elementalProjectiles.splice(i, 1);
        continue;
      }

      proj.x = this.maze.wrapContinuousX(nextX, nextY);
      proj.y = nextY;

      // Also reverse Aaron's boomerang halfway through its life if traveling down a long corridor
      if (proj.kind === 'OBJECT_DISC' && !proj.returning && proj.life < proj.maxLife * 0.52) {
        proj.returning = true;
        proj.hitTargets.clear();
      }

      // Check collision with Monsters
      for (const m of this.monsters) {
        if (m.mode === 'IN_LAIR' || m.mode === 'EXITING' || m.mode === 'EATEN') continue;
        if (proj.hitTargets.has(m.config.id)) continue;
        if (Math.hypot(m.x - proj.x, m.y - proj.y) <= proj.radius) {
          proj.hitTargets.add(m.config.id);
          const freeze = proj.kind === 'CRYO_BEAM';
          const label =
            proj.kind === 'FIREBALL'
              ? 'BURN!'
              : freeze
                ? 'FROZEN!'
                : proj.kind === 'TIDAL_SURGE'
                  ? 'SPLASH!'
                  : 'HIT!';
          this.hitMonsterWithElement(
            m,
            weapon.stunDuration,
            freeze,
            proj.kind === 'TIDAL_SURGE',
            label,
          );
        }
      }

      // Check collision with Lord Garmadon!
      if (this.boss && this.boss.hp > 0 && !proj.hitTargets.has('boss')) {
        if (Math.hypot(this.boss.x - proj.x, this.boss.y - proj.y) <= proj.radius + 0.35) {
          proj.hitTargets.add('boss');
          const freeze = proj.kind === 'CRYO_BEAM';
          this.damageLordGarmadon(
            weapon.bossDamage,
            freeze ? 2.5 : 1.7,
            freeze,
            freeze ? 'FROZEN!' : 'CRITICAL!',
          );
          if (proj.kind !== 'OBJECT_DISC') {
            this.elementalEffects.push({
              kind: 'RING',
              x: proj.x,
              y: proj.y,
              radius: 0.3,
              maxRadius: 2.0,
              color: proj.color,
              highlight: proj.highlight,
              life: 0.32,
              maxLife: 0.32,
            });
            this.elementalProjectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private updateBossProjectiles(dt: number): void {
    const p = this.player;

    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const bp = this.bossProjectiles[i];
      bp.life -= dt;
      if (bp.life <= 0) {
        this.bossProjectiles.splice(i, 1);
        continue;
      }

      const nextX = bp.x + bp.vx * dt;
      const nextY = bp.y + bp.vy * dt;
      if (this.maze.isWall(Math.round(nextX), Math.round(nextY))) {
        this.spawnBurstParticles(
          (bp.x + 0.5) * TILE_PX,
          (bp.y + 0.5) * TILE_PX,
          7,
          '#a855f7',
          '#ef4444',
          'SPARK',
        );
        this.bossProjectiles.splice(i, 1);
        continue;
      }

      bp.x = this.maze.wrapContinuousX(nextX, nextY);
      bp.y = nextY;

      // Hit check against player
      const dist = Math.hypot(bp.x - p.x, bp.y - p.y);
      if (dist <= 0.62) {
        this.bossProjectiles.splice(i, 1);
        if (p.spinjitzuTimer > 0 || p.dragonFormTimer > 0) {
          // Dragon Form / Spinjitzu shrugs off Dark Bolts!
          this.audio.playStun();
          this.spawnFloatingText(
            (p.x + 0.5) * TILE_PX,
            (p.y + 0.1) * TILE_PX,
            'DEFLECT!',
            this.character.theme.highlight,
          );
          this.spawnBurstParticles(
            (p.x + 0.5) * TILE_PX,
            (p.y + 0.5) * TILE_PX,
            10,
            '#c084fc',
            '#ffffff',
            'SPARK',
          );
        } else {
          this.triggerPlayerDeath();
          return;
        }
      }
    }
  }

  private damageLordGarmadon(
    amount: number,
    stunSec: number,
    freeze: boolean,
    label: string,
  ): boolean {
    const boss = this.boss;
    if (!boss || boss.hp <= 0 || boss.invulnTimer > 0) return false;

    boss.hp = Math.max(0, boss.hp - amount);
    boss.invulnTimer = 0.85;
    boss.hitFlashTimer = 0.45;
    boss.telegraphTimer = 0;
    boss.stunTimer = Math.max(boss.stunTimer, stunSec);
    if (freeze) {
      boss.frozenTimer = Math.max(boss.frozenTimer, stunSec);
    }

    const bx = (boss.x + 0.5) * TILE_PX;
    const by = (boss.y + 0.5) * TILE_PX;
    this.screenShake = Math.max(this.screenShake, 4.2);
    this.onHaptic?.('BOSS_HIT');

    if (boss.hp <= 0) {
      // LORD GARMADON DEFEATED! GRAND VICTORY!
      this.addScore(5000);
      this.monstersDefeated++;
      this.audio.playBossDefeat();
      this.spawnFloatingText(bx, by - 12, 'GARMADON DEFEATED! +5000', '#fff4a3');
      this.spawnBurstParticles(bx, by, 45, '#9333ea', '#ef4444', 'BRICK');
      this.spawnBurstParticles(bx, by, 30, '#f2be22', '#ffffff', 'STUD');
      this.bossProjectiles = [];
      this.completeLevel();
      return true;
    }

    this.addScore(amount * 500);
    this.audio.playBossHit();
    this.spawnFloatingText(bx, by - 10, `${label} -${amount} HP`, '#fde047');
    this.spawnBurstParticles(bx, by, 20, '#9333ea', '#f43f5e', 'BRICK');
    return true;
  }

  private checkBossCollisions(): void {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    const p = this.player;
    const hitRadius = p.spinjitzuTimer > 0 ? 1.2 : 0.78;
    const dist = Math.hypot(p.x - boss.x, p.y - boss.y);
    if (dist > hitRadius) return;

    if (p.spinjitzuTimer > 0) {
      this.damageLordGarmadon(3, 2.4, false, 'SPINJITZU SMASH!');
    } else if (p.dragonFormTimer > 0) {
      this.damageLordGarmadon(2, 2.0, false, 'DRAGON STRIKE!');
    } else if (boss.stunTimer <= 0 && boss.frozenTimer <= 0) {
      this.triggerPlayerDeath();
    }
  }

  private checkMonsterCollisions(): void {
    const p = this.player;
    const hitRadius = p.spinjitzuTimer > 0 ? 1.05 : 0.62;

    for (const m of this.monsters) {
      if (m.mode === 'IN_LAIR' || m.mode === 'EXITING' || m.mode === 'EATEN') continue;
      if (m.stunTimer > 0 || m.frozenTimer > 0) continue;

      const dist = Math.hypot(p.x - m.x, p.y - m.y);
      if (dist > hitRadius) continue;

      if (m.mode === 'FRIGHTENED') {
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
        this.triggerPlayerDeath();
        return;
      }
    }
  }

  private triggerPlayerDeath(): void {
    const p = this.player;
    this.phase = 'DYING';
    this.phaseTimer = 1.15;
    p.dragonFormTimer = 0;
    p.spinjitzuTimer = 0;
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
      life: 1.05,
      maxLife: 1.05,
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

  private updateElementalEffects(dt: number): void {
    for (let i = this.elementalEffects.length - 1; i >= 0; i--) {
      const fx = this.elementalEffects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.elementalEffects.splice(i, 1);
        continue;
      }
      if (fx.kind === 'RING') {
        const progress = 1 - fx.life / fx.maxLife;
        fx.radius = fx.maxRadius * progress;
      }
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

    const readyText =
      this.phase !== 'READY'
        ? null
        : this.level.isBossLevel
          ? 'DEFEAT GARMADON!'
          : this.level.isChristmas
            ? 'MERRY NINJA-GO!'
            : `LEVEL ${this.level.id}: NINJA-GO!`;

    this.renderer.renderFrame({
      maze: this.maze,
      character: this.character,
      player: this.player,
      monsters: this.monsters,
      boss: this.boss,
      elementalProjectiles: this.elementalProjectiles,
      elementalEffects: this.elementalEffects,
      bossProjectiles: this.bossProjectiles,
      bonus: this.bonus,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      time: this.elapsedTime,
      dragonFormWarning: dragonWarning,
      dyingProgress,
      readyText,
      screenShake: this.screenShake,
    });
  }
}
