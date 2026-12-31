import './styles.css';
import { CHARACTER_LIST, ELEMENTAL_MONSTERS } from './config/characters.ts';
import { getLevelByNumber, LEVELS } from './config/levels.ts';
import { NinjagoPacmanGame, type HapticEvent } from './engine/game.ts';
import { UsbGamepadManager } from './input/gamepad.ts';
import {
  drawBossPreview32,
  drawDragonHeadPreview32,
  drawLifeIcon,
  drawMonsterPreview32,
  drawNinjaPreview32,
} from './sprites/pixelRenderer.ts';
import type { CharacterId, Direction, HudSnapshot } from './types.ts';

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

const rootEl = document.documentElement;
const canvas = getEl<HTMLCanvasElement>('game-canvas');
const stageFrame = getEl<HTMLElement>('stage-frame');
const hudScore = getEl<HTMLElement>('hud-score');
const hudHigh = getEl<HTMLElement>('hud-high');
const hudLevelTag = getEl<HTMLElement>('hud-level-tag');
const hudLevelName = getEl<HTMLElement>('hud-level-name');
const hudLives = getEl<HTMLElement>('hud-lives');

const bossHud = getEl<HTMLElement>('boss-hud');
const bossNameLabel = getEl<HTMLElement>('boss-name-label');
const bossHpText = getEl<HTMLElement>('boss-hp-text');
const bossHpFill = getEl<HTMLElement>('boss-hp-fill');

const btnMode = getEl<HTMLButtonElement>('btn-mode');
const btnDiffNovice = getEl<HTMLButtonElement>('btn-diff-novice');
const btnDiffNinja = getEl<HTMLButtonElement>('btn-diff-ninja');
const btnBgm = getEl<HTMLButtonElement>('btn-bgm');
const btnMute = getEl<HTMLButtonElement>('btn-mute');
const btnPause = getEl<HTMLButtonElement>('btn-pause');
const btnPad = getEl<HTMLButtonElement>('btn-pad');
const btnStart = getEl<HTMLButtonElement>('btn-start');
const btnResume = getEl<HTMLButtonElement>('btn-resume');
const btnRestartPause = getEl<HTMLButtonElement>('btn-restart-pause');
const btnTitlePause = getEl<HTMLButtonElement>('btn-title-pause');
const btnNextLevel = getEl<HTMLButtonElement>('btn-next-level');
const btnTitleWin = getEl<HTMLButtonElement>('btn-title-win');
const btnPlayAgainVictory = getEl<HTMLButtonElement>('btn-play-again-victory');
const btnTitleVictory = getEl<HTMLButtonElement>('btn-title-victory');
const btnPlayAgainOver = getEl<HTMLButtonElement>('btn-play-again-over');
const btnTitleOver = getEl<HTMLButtonElement>('btn-title-over');
const btnWeaponHud = getEl<HTMLButtonElement>('btn-weapon-hud');
const btnSpinjitzuHud = getEl<HTMLButtonElement>('btn-spinjitzu-hud');
const btnTouchWeapon = getEl<HTMLButtonElement>('btn-touch-weapon');
const btnTouchSpinjitzu = getEl<HTMLButtonElement>('btn-touch-spinjitzu');
const touchControls = getEl<HTMLElement>('touch-controls');
const usbPadBadge = getEl<HTMLElement>('usb-pad-badge');

const overlayTitle = getEl<HTMLElement>('overlay-title');
const overlayPause = getEl<HTMLElement>('overlay-pause');
const overlayWin = getEl<HTMLElement>('overlay-win');
const overlayVictory = getEl<HTMLElement>('overlay-victory');
const overlayGameOver = getEl<HTMLElement>('overlay-gameover');

const winBadge = getEl<HTMLElement>('win-badge');
const winHeading = getEl<HTMLElement>('win-heading');
const winScore = getEl<HTMLElement>('win-score');
const winMonsters = getEl<HTMLElement>('win-monsters');
const winNextInfo = getEl<HTMLElement>('win-next-info');
const victoryScore = getEl<HTMLElement>('victory-score');
const victoryHigh = getEl<HTMLElement>('victory-high');
const overScore = getEl<HTMLElement>('over-score');
const overHigh = getEl<HTMLElement>('over-high');
const overSub = getEl<HTMLElement>('over-sub');

const dragonStatus = getEl<HTMLElement>('dragon-status');
const dragonFill = getEl<HTMLElement>('dragon-fill');
const weaponHudTitle = getEl<HTMLElement>('weapon-hud-title');
const weaponHudSub = getEl<HTMLElement>('weapon-hud-sub');
const weaponHudFill = getEl<HTMLElement>('weapon-hud-fill');
const touchWeaponLabel = getEl<HTMLElement>('touch-weapon-label');
const spinSub = getEl<HTMLElement>('spin-sub');

const characterRoster = getEl<HTMLElement>('character-roster');
const selectedDragonPreview = getEl<HTMLCanvasElement>('selected-dragon-preview');
const selectedWeaponTitle = getEl<HTMLElement>('selected-weapon-title');
const selectedWeaponDesc = getEl<HTMLElement>('selected-weapon-desc');
const levelPicker = getEl<HTMLElement>('level-picker');
const selectedLevelMeta = getEl<HTMLElement>('selected-level-meta');
const monsterRoster = getEl<HTMLElement>('monster-roster');

const charCardEls = new Map<CharacterId, HTMLButtonElement>();
const levelBtnEls = new Map<number, HTMLButtonElement>();

// Populate 7-Ninja Roster, 11-Level Picker, and Monster + Lord Garmadon Strip
function renderTitlePreviews(
  onSelectChar: (id: CharacterId) => void,
  onSelectLevel: (levelNum: number) => void,
): void {
  characterRoster.innerHTML = '';
  charCardEls.clear();

  for (const char of CHARACTER_LIST) {
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.char = char.id;
    card.className = 'char-card';
    card.style.setProperty('--card-primary', char.theme.primary);
    card.style.setProperty('--card-highlight', char.theme.highlight);
    card.style.setProperty('--card-accent', char.theme.accent);

    const ninjaCanvas = document.createElement('canvas');
    drawNinjaPreview32(ninjaCanvas, char);

    const nameEl = document.createElement('div');
    nameEl.className = 'char-name';
    nameEl.textContent = char.name;

    const wepEl = document.createElement('div');
    wepEl.className = 'char-weapon-badge';
    wepEl.textContent = char.weapon.shortName;

    card.append(ninjaCanvas, nameEl, wepEl);
    card.addEventListener('click', () => onSelectChar(char.id));

    charCardEls.set(char.id, card);
    characterRoster.appendChild(card);
  }

  levelPicker.innerHTML = '';
  levelBtnEls.clear();
  for (const lvl of LEVELS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.level = String(lvl.id);
    btn.className = `lvl-btn ${lvl.isChristmas ? 'xmas-btn' : ''} ${lvl.isBossLevel ? 'boss-btn' : ''}`.trim();
    if (lvl.isChristmas) {
      btn.textContent = '10 XMAS';
    } else if (lvl.isBossLevel) {
      btn.textContent = '11 BOSS';
    } else {
      btn.textContent = `L${lvl.id}`;
    }
    btn.title = `Level ${lvl.id}: ${lvl.name} (${lvl.cols}×${lvl.rows})`;
    btn.addEventListener('click', () => onSelectLevel(lvl.id));
    levelBtnEls.set(lvl.id, btn);
    levelPicker.appendChild(btn);
  }

  monsterRoster.innerHTML = '';
  for (const m of ELEMENTAL_MONSTERS) {
    const chip = document.createElement('div');
    chip.className = 'monster-chip';
    const preview = document.createElement('canvas');
    drawMonsterPreview32(preview, m);
    const nameEl = document.createElement('div');
    nameEl.className = 'monster-name';
    nameEl.textContent = m.name;
    const elemEl = document.createElement('div');
    elemEl.className = 'monster-elem';
    elemEl.textContent = m.element;
    chip.append(preview, nameEl, elemEl);
    monsterRoster.appendChild(chip);
  }

  // Final Boss: Lord Garmadon Preview Chip!
  const bossChip = document.createElement('div');
  bossChip.className = 'monster-chip boss-chip';
  const bossCanvas = document.createElement('canvas');
  drawBossPreview32(bossCanvas);
  const bossName = document.createElement('div');
  bossName.className = 'monster-name';
  bossName.textContent = 'GARMADON';
  const bossTag = document.createElement('div');
  bossTag.className = 'monster-elem';
  bossTag.textContent = 'L11 BOSS';
  bossChip.append(bossCanvas, bossName, bossTag);
  monsterRoster.appendChild(bossChip);
}

let renderedLivesCount = -1;
let renderedCharId = '';

function updateHud(snap: HudSnapshot): void {
  hudScore.textContent = String(snap.score).padStart(6, '0');
  hudHigh.textContent = String(snap.highScore).padStart(6, '0');
  hudLevelTag.textContent = `LVL ${snap.levelNumber}/${snap.totalLevels}`;
  hudLevelName.textContent = snap.isBossLevel
    ? 'GARMADON'
    : snap.isChristmas
      ? 'XMAS'
      : snap.levelName.split(' ')[0];

  // Dynamic ninja CSS color variables for instant visual feedback across HUD & gauges
  rootEl.style.setProperty('--ninja-primary', snap.character.theme.primary);
  rootEl.style.setProperty('--ninja-highlight', snap.character.theme.highlight);
  rootEl.style.setProperty('--ninja-accent', snap.character.theme.accent);
  rootEl.style.setProperty('--weapon-color', snap.character.weapon.color);
  rootEl.style.setProperty('--weapon-highlight', snap.character.weapon.highlight);

  // Sync Character Cards & Selected Ninja Elemental Weapon Preview
  for (const [id, card] of charCardEls.entries()) {
    const isSelected = id === snap.character.id;
    card.classList.toggle('selected', isSelected);
    card.setAttribute('aria-pressed', String(isSelected));
  }

  if (renderedCharId !== snap.character.id) {
    drawDragonHeadPreview32(selectedDragonPreview, snap.character);
    selectedWeaponTitle.textContent = `${snap.character.name} · ${snap.character.weapon.name}`;
    selectedWeaponDesc.textContent = snap.character.weapon.description;
  }

  // Sync 11-Level Picker & Start Button text
  for (const [num, btn] of levelBtnEls.entries()) {
    const isSelected = num === snap.selectedStartLevel;
    btn.classList.toggle('selected', isSelected);
    btn.setAttribute('aria-pressed', String(isSelected));
  }
  const startLvl = getLevelByNumber(snap.selectedStartLevel);
  const badgeText = startLvl.badge ? ` · ${startLvl.badge}` : '';
  selectedLevelMeta.textContent = `LEVEL ${startLvl.id} · ${startLvl.name} · ${startLvl.cols}×${startLvl.rows}${badgeText}`;
  btnStart.textContent = startLvl.isBossLevel
    ? 'FIGHT LORD GARMADON (L11)'
    : startLvl.isChristmas
      ? 'PLAY CHRISTMAS EDITION (L10)'
      : `PLAY LEVEL ${startLvl.id}`;

  // Boss HP Bar
  const showBossBar =
    snap.bossActive &&
    (snap.phase === 'READY' || snap.phase === 'PLAYING' || snap.phase === 'PAUSED' || snap.phase === 'DYING');
  bossHud.classList.toggle('hidden', !showBossBar);
  bossHud.classList.toggle('enraged', snap.bossEnraged);
  if (showBossBar) {
    bossNameLabel.textContent = snap.bossEnraged
      ? `ENRAGED ${snap.bossName}!`
      : `FINAL BOSS: ${snap.bossName}`;
    bossHpText.textContent = `HP ${snap.bossHp}/${snap.bossMaxHp}`;
    const hpPct = Math.max(0, Math.min(100, Math.round((snap.bossHp / Math.max(1, snap.bossMaxHp)) * 100)));
    bossHpFill.style.width = `${hpPct}%`;
  }

  // Lives icons
  if (renderedLivesCount !== snap.lives || renderedCharId !== snap.character.id) {
    renderedLivesCount = snap.lives;
    renderedCharId = snap.character.id;
    hudLives.innerHTML = '';
    for (let i = 0; i < Math.max(0, snap.lives); i++) {
      const lifeCanvas = document.createElement('canvas');
      drawLifeIcon(lifeCanvas, snap.character);
      hudLives.appendChild(lifeCanvas);
    }
  }

  // Difficulty Mode / BGM / SFX / Pause buttons
  const isNovice = snap.difficulty === 'novice';
  btnMode.textContent = isNovice ? 'NOVICE' : 'NINJA';
  btnMode.classList.toggle('novice', isNovice);
  btnMode.classList.toggle('ninja', !isNovice);
  btnDiffNovice.classList.toggle('selected', isNovice);
  btnDiffNinja.classList.toggle('selected', !isNovice);

  btnBgm.textContent = snap.musicMuted ? 'BGM OFF' : 'BGM';
  btnBgm.classList.toggle('active', !snap.musicMuted);
  btnMute.textContent = snap.muted ? 'MUTE' : 'SFX';
  btnMute.classList.toggle('active', !snap.muted);
  btnPause.textContent = snap.phase === 'PAUSED' ? '▶' : '||';
  btnPause.classList.toggle('active', snap.phase === 'PAUSED');

  // Stage frame themes & power glow
  stageFrame.classList.toggle('dragon-active', snap.dragonFormActive && !snap.spinjitzuActive);
  stageFrame.classList.toggle('spinjitzu-active', snap.spinjitzuActive);
  stageFrame.classList.toggle('christmas-theme', snap.isChristmas && !snap.dragonFormActive);
  stageFrame.classList.toggle('boss-theme', snap.isBossLevel && !snap.dragonFormActive);

  // Dragon Form gauge
  dragonFill.style.width = `${Math.round(snap.dragonFormRatio * 100)}%`;
  dragonFill.classList.toggle('warning', snap.dragonFormWarning);

  if (snap.spinjitzuActive) {
    dragonStatus.textContent = 'SPINJITZU!';
    dragonStatus.className = 'status-tag active';
  } else if (snap.dragonFormWarning) {
    dragonStatus.textContent = 'FADING!';
    dragonStatus.className = 'status-tag warning';
  } else if (snap.dragonFormActive) {
    dragonStatus.textContent = 'ACTIVE!';
    dragonStatus.className = 'status-tag active';
  } else {
    dragonStatus.textContent = 'NORMAL';
    dragonStatus.className = 'status-tag';
  }

  // Elemental Special Weapon HUD & Touch Button
  const wepPct = Math.round(snap.weaponChargeRatio * 100);
  weaponHudTitle.textContent = snap.character.weapon.shortName;
  touchWeaponLabel.textContent = snap.character.weapon.shortName;
  weaponHudFill.style.width = `${wepPct}%`;
  btnWeaponHud.classList.toggle('ready', snap.weaponReady);
  btnWeaponHud.classList.toggle('recharging', !snap.weaponReady);
  btnTouchWeapon.classList.toggle('ready', snap.weaponReady);
  weaponHudSub.textContent = snap.weaponReady ? 'READY! [E/SPC]' : `CHARGING ${wepPct}%`;

  // Spinjitzu HUD & Touch Button
  btnSpinjitzuHud.classList.remove('locked', 'ready', 'spinning', 'recharging');
  btnTouchSpinjitzu.classList.remove('locked', 'ready', 'spinning');

  if (snap.spinjitzuActive) {
    btnSpinjitzuHud.classList.add('spinning');
    btnTouchSpinjitzu.classList.add('spinning');
    spinSub.textContent = 'TORNADO DASH!';
  } else if (snap.spinjitzuReady) {
    btnSpinjitzuHud.classList.add('ready');
    btnTouchSpinjitzu.classList.add('ready');
    spinSub.textContent = 'READY! [SPACE]';
  } else if (snap.dragonFormActive) {
    btnSpinjitzuHud.classList.add('recharging');
    btnTouchSpinjitzu.classList.add('locked');
    const pct = Math.round(snap.spinjitzuCooldownRatio * 100);
    spinSub.textContent = `CHARGING ${pct}%`;
  } else {
    btnSpinjitzuHud.classList.add('locked');
    btnTouchSpinjitzu.classList.add('locked');
    spinSub.textContent = 'EAT DRAGON HEAD';
  }

  // Overlays visibility
  overlayTitle.classList.toggle('hidden', snap.phase !== 'TITLE');
  overlayPause.classList.toggle('hidden', snap.phase !== 'PAUSED');
  overlayWin.classList.toggle('hidden', snap.phase !== 'LEVEL_CLEAR');
  overlayVictory.classList.toggle('hidden', snap.phase !== 'VICTORY');
  overlayGameOver.classList.toggle('hidden', snap.phase !== 'GAME_OVER');

  if (snap.phase === 'LEVEL_CLEAR') {
    winBadge.textContent = snap.isChristmas
      ? 'CHRISTMAS EDITION COMPLETE!'
      : `LEVEL ${snap.levelNumber} COMPLETE!`;
    winBadge.className = `title-badge ${snap.isChristmas ? 'xmas-badge' : 'jade-badge'}`;
    winHeading.textContent = `${snap.levelName} CLEARED!`;
    winScore.textContent = String(snap.score);
    winMonsters.textContent = String(snap.monstersDefeated);
    const nextLvl = getLevelByNumber(snap.levelNumber + 1);
    const nextTag = nextLvl.isBossLevel
      ? ' · FINAL BOSS: LORD GARMADON!'
      : nextLvl.isChristmas
        ? ' · CHRISTMAS EDITION!'
        : '';
    winNextInfo.textContent = `NEXT: LEVEL ${nextLvl.id} · ${nextLvl.name} (${nextLvl.cols}×${nextLvl.rows})${nextTag}`;
    btnNextLevel.textContent = nextLvl.isBossLevel
      ? 'FIGHT LORD GARMADON ▶'
      : nextLvl.isChristmas
        ? 'PLAY CHRISTMAS LEVEL ▶'
        : `NEXT: LEVEL ${nextLvl.id} ▶`;
  }

  if (snap.phase === 'VICTORY') {
    victoryScore.textContent = String(snap.score);
    victoryHigh.textContent = String(snap.highScore);
  }

  if (snap.phase === 'GAME_OVER') {
    overScore.textContent = String(snap.score);
    overHigh.textContent = String(snap.highScore);
    overSub.textContent = snap.isBossLevel
      ? 'Lord Garmadon prevailed! Use Dragon Form & Elemental Powers to strike him down.'
      : `Overrun on Level ${snap.levelNumber} (${snap.levelName}).`;
    btnPlayAgainOver.textContent = `RETRY LEVEL ${snap.levelNumber}`;
  }
}

let gamepad: UsbGamepadManager | null = null;

function handleHaptic(event: HapticEvent): void {
  if (!gamepad) return;
  switch (event) {
    case 'DRAGON_FORM':
      gamepad.rumble(220, 0.4, 0.65);
      break;
    case 'SPINJITZU':
      gamepad.rumble(180, 0.55, 0.35);
      break;
    case 'ELEMENTAL_WEAPON':
      gamepad.rumble(150, 0.45, 0.55);
      break;
    case 'MONSTER_DEFEAT':
      gamepad.rumble(140, 0.3, 0.7);
      break;
    case 'BOSS_HIT':
      gamepad.rumble(240, 0.6, 0.85);
      break;
    case 'DEATH':
      gamepad.rumble(320, 0.6, 0.85);
      break;
  }
}

renderTitlePreviews(
  (id) => game.selectCharacter(id),
  (lvlNum) => game.selectStartLevel(lvlNum),
);

const game = new NinjagoPacmanGame({
  canvas,
  onHudUpdate: updateHud,
  onHaptic: handleHaptic,
});

// USB Gamepad API Controller Manager
gamepad = new UsbGamepadManager({
  onDirection: (dir, isNewEdge) => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE') {
      if (!isNewEdge) return;
      if (dir === 'LEFT') game.cycleCharacter(-1);
      else if (dir === 'RIGHT') game.cycleCharacter(1);
      else if (dir === 'UP') game.cycleStartLevel(-1);
      else if (dir === 'DOWN') game.cycleStartLevel(1);
      return;
    }
    if (phase === 'PLAYING' || phase === 'READY') {
      game.setDirectionInput(dir);
    }
  },
  onSpinjitzu: () => {
    if (game.getSnapshot().phase === 'PLAYING') {
      game.triggerPrimaryPower();
    }
  },
  onWeapon: () => {
    if (game.getSnapshot().phase === 'PLAYING') {
      game.triggerElementalWeapon();
    }
  },
  onConfirm: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE') {
      game.startNewGame();
    } else if (phase === 'LEVEL_CLEAR') {
      game.startNextLevel();
    } else if (phase === 'VICTORY') {
      game.startNewGame(1);
    } else if (phase === 'GAME_OVER') {
      game.retryCurrentLevel();
    } else if (phase === 'PAUSED') {
      game.togglePause();
    }
  },
  onCancel: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'PAUSED' || phase === 'GAME_OVER' || phase === 'LEVEL_CLEAR' || phase === 'VICTORY') {
      game.returnToTitle();
    }
  },
  onStart: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE') {
      game.startNewGame();
    } else if (phase === 'LEVEL_CLEAR') {
      game.startNextLevel();
    } else if (phase === 'VICTORY') {
      game.startNewGame(1);
    } else if (phase === 'GAME_OVER') {
      game.retryCurrentLevel();
    } else if (phase === 'PLAYING' || phase === 'PAUSED') {
      game.togglePause();
    }
  },
  onSelect: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE') {
      game.toggleDifficulty();
    } else if (phase === 'PAUSED' || phase === 'GAME_OVER' || phase === 'LEVEL_CLEAR' || phase === 'VICTORY') {
      game.returnToTitle();
    }
  },
  onPrevChar: () => {
    if (game.getSnapshot().phase === 'TITLE') game.cycleCharacter(-1);
  },
  onNextChar: () => {
    if (game.getSnapshot().phase === 'TITLE') game.cycleCharacter(1);
  },
  onConnectionChange: (connected, padName) => {
    usbPadBadge.classList.toggle('connected', connected);
    usbPadBadge.title = connected && padName ? `Connected: ${padName}` : 'USB Gamepad';
  },
});

gamepad.start();

// Expose handles for debugging
(window as unknown as { __ninjagoGame?: NinjagoPacmanGame }).__ninjagoGame = game;

// Wire UI buttons
btnStart.addEventListener('click', () => game.startNewGame());
btnResume.addEventListener('click', () => game.togglePause());
btnRestartPause.addEventListener('click', () => game.retryCurrentLevel());
btnTitlePause.addEventListener('click', () => game.returnToTitle());
btnNextLevel.addEventListener('click', () => game.startNextLevel());
btnTitleWin.addEventListener('click', () => game.returnToTitle());
btnPlayAgainVictory.addEventListener('click', () => game.startNewGame(1));
btnTitleVictory.addEventListener('click', () => game.returnToTitle());
btnPlayAgainOver.addEventListener('click', () => game.retryCurrentLevel());
btnTitleOver.addEventListener('click', () => game.returnToTitle());
btnMode.addEventListener('click', () => game.toggleDifficulty());
btnDiffNovice.addEventListener('click', () => game.setDifficulty('novice'));
btnDiffNinja.addEventListener('click', () => game.setDifficulty('ninja'));
btnBgm.addEventListener('click', () => game.toggleMusic());
btnMute.addEventListener('click', () => game.toggleMute());
btnPause.addEventListener('click', () => game.togglePause());
btnWeaponHud.addEventListener('click', () => game.triggerElementalWeapon());
btnSpinjitzuHud.addEventListener('click', () => game.triggerSpinjitzu());
btnTouchWeapon.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.triggerElementalWeapon();
});
btnTouchSpinjitzu.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.triggerSpinjitzu();
});

// Toggle on-screen touch controls on any device
let manualPadState: boolean | null = null;
btnPad.addEventListener('click', () => {
  const currentlyVisible = window.getComputedStyle(touchControls).display !== 'none';
  manualPadState = !currentlyVisible;
  touchControls.classList.toggle('visible', manualPadState);
  touchControls.classList.toggle('force-hidden', !manualPadState);
  btnPad.classList.toggle('active', manualPadState);
});

// Touch D-Pad buttons
document.querySelectorAll<HTMLButtonElement>('.dpad-btn').forEach((btn) => {
  const dir = btn.dataset.dir as Exclude<Direction, 'NONE'> | undefined;
  if (!dir) return;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    game.setDirectionInput(dir);
  });
});

// Keyboard Controls (Arrows, WASD, E/F/X/Q Elemental Power, Space Primary Power/Spinjitzu, Enter, P/Esc, M)
window.addEventListener('keydown', (e) => {
  const key = e.key;
  const phase = game.getSnapshot().phase;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Spacebar'].includes(key)) {
    e.preventDefault();
  }

  if (key === 'Enter') {
    if (phase === 'TITLE') {
      game.startNewGame();
      return;
    }
    if (phase === 'LEVEL_CLEAR') {
      game.startNextLevel();
      return;
    }
    if (phase === 'VICTORY') {
      game.startNewGame(1);
      return;
    }
    if (phase === 'GAME_OVER') {
      game.retryCurrentLevel();
      return;
    }
    if (phase === 'PAUSED') {
      game.togglePause();
      return;
    }
  }

  if (key === ' ' || key === 'Shift') {
    if (phase === 'TITLE') {
      game.startNewGame();
    } else if (phase === 'PLAYING') {
      game.triggerPrimaryPower();
    }
    return;
  }

  if (key === 'e' || key === 'E' || key === 'f' || key === 'F' || key === 'x' || key === 'X' || key === 'q' || key === 'Q') {
    if (phase === 'PLAYING') {
      game.triggerElementalWeapon();
    }
    return;
  }

  if (key === 'p' || key === 'P' || key === 'Escape') {
    if (phase === 'PLAYING' || phase === 'PAUSED') {
      game.togglePause();
    }
    return;
  }

  if (key === 'm' || key === 'M') {
    game.toggleAllAudio();
    return;
  }

  // Title screen keyboard navigation for Ninja & Level selection
  if (phase === 'TITLE') {
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      game.cycleCharacter(-1);
      return;
    }
    if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      game.cycleCharacter(1);
      return;
    }
    if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      game.cycleStartLevel(-1);
      return;
    }
    if (key === 'ArrowDown' || key === 's' || key === 'S') {
      game.cycleStartLevel(1);
      return;
    }
  }

  switch (key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      game.setDirectionInput('UP');
      break;
    case 'ArrowDown':
    case 's':
    case 'S':
      game.setDirectionInput('DOWN');
      break;
    case 'ArrowLeft':
    case 'a':
    case 'A':
      game.setDirectionInput('LEFT');
      break;
    case 'ArrowRight':
    case 'd':
    case 'D':
      game.setDirectionInput('RIGHT');
      break;
  }
});

// Sync initial HUD state cleanly
updateHud(game.getSnapshot());
game.startLoop();
