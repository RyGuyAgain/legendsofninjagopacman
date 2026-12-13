import './styles.css';
import { CHARACTER_LIST, ELEMENTAL_MONSTERS } from './config/characters.ts';
import { NinjagoPacmanGame, type HapticEvent } from './engine/game.ts';
import { UsbGamepadManager } from './input/gamepad.ts';
import {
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

const canvas = getEl<HTMLCanvasElement>('game-canvas');
const stageFrame = getEl<HTMLElement>('stage-frame');
const hudScore = getEl<HTMLElement>('hud-score');
const hudHigh = getEl<HTMLElement>('hud-high');
const hudLevelTag = getEl<HTMLElement>('hud-level-tag');
const hudLevelName = getEl<HTMLElement>('hud-level-name');
const hudLives = getEl<HTMLElement>('hud-lives');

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
const btnPlayAgainWin = getEl<HTMLButtonElement>('btn-play-again-win');
const btnTitleWin = getEl<HTMLButtonElement>('btn-title-win');
const btnPlayAgainOver = getEl<HTMLButtonElement>('btn-play-again-over');
const btnTitleOver = getEl<HTMLButtonElement>('btn-title-over');
const btnSpinjitzuHud = getEl<HTMLButtonElement>('btn-spinjitzu-hud');
const btnTouchSpinjitzu = getEl<HTMLButtonElement>('btn-touch-spinjitzu');
const touchControls = getEl<HTMLElement>('touch-controls');
const usbPadBadge = getEl<HTMLElement>('usb-pad-badge');

const overlayTitle = getEl<HTMLElement>('overlay-title');
const overlayPause = getEl<HTMLElement>('overlay-pause');
const overlayWin = getEl<HTMLElement>('overlay-win');
const overlayGameOver = getEl<HTMLElement>('overlay-gameover');

const winScore = getEl<HTMLElement>('win-score');
const winMonsters = getEl<HTMLElement>('win-monsters');
const overScore = getEl<HTMLElement>('over-score');
const overHigh = getEl<HTMLElement>('over-high');

const dragonStatus = getEl<HTMLElement>('dragon-status');
const dragonFill = getEl<HTMLElement>('dragon-fill');
const spinSub = getEl<HTMLElement>('spin-sub');

const characterRoster = getEl<HTMLElement>('character-roster');
const monsterRoster = getEl<HTMLElement>('monster-roster');

const charCardEls = new Map<CharacterId, { card: HTMLButtonElement; tag: HTMLElement }>();

// Populate interactive 32-bit show-accurate character & monster previews on Title Screen
function renderTitlePreviews(onSelectChar: (id: CharacterId) => void): void {
  characterRoster.innerHTML = '';
  charCardEls.clear();

  for (const char of CHARACTER_LIST) {
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.char = char.id;
    card.className = `char-card ${char.unlocked ? '' : 'locked'}`;
    card.disabled = !char.unlocked;

    const spritesRow = document.createElement('div');
    spritesRow.className = 'char-sprites';

    const ninjaCanvas = document.createElement('canvas');
    drawNinjaPreview32(ninjaCanvas, char);

    const dragonCanvas = document.createElement('canvas');
    dragonCanvas.className = 'dragon-preview';
    drawDragonHeadPreview32(dragonCanvas, char);

    spritesRow.append(ninjaCanvas, dragonCanvas);

    const nameEl = document.createElement('div');
    nameEl.className = 'char-name';
    nameEl.textContent = char.name;

    const subEl = document.createElement('div');
    subEl.className = 'char-sub';
    subEl.textContent = char.subtitle;

    const tagEl = document.createElement('div');
    tagEl.className = 'char-tag';
    tagEl.textContent = char.unlocked ? 'CLICK TO PICK' : char.comingSoonLabel ?? 'COMING SOON';

    card.append(spritesRow, nameEl, subEl, tagEl);
    if (char.unlocked) {
      card.addEventListener('click', () => onSelectChar(char.id));
    }

    charCardEls.set(char.id, { card, tag: tagEl });
    characterRoster.appendChild(card);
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
}

let renderedLivesCount = -1;
let renderedCharId = '';

function updateHud(snap: HudSnapshot): void {
  hudScore.textContent = String(snap.score).padStart(6, '0');
  hudHigh.textContent = String(snap.highScore).padStart(6, '0');
  hudLevelTag.textContent = `LEVEL ${snap.levelNumber}`;
  hudLevelName.textContent = snap.levelName.split(' ')[0];

  // Update interactive Character Selection cards
  for (const [id, entry] of charCardEls.entries()) {
    const isSelected = id === snap.character.id;
    entry.card.classList.toggle('selected', isSelected);
    entry.card.setAttribute('aria-pressed', String(isSelected));
    if (!entry.card.disabled) {
      entry.tag.textContent = isSelected ? 'SELECTED' : 'SELECT';
    }
  }

  const isAaron = snap.character.id === 'aaron';
  stageFrame.classList.toggle('aaron-theme', isAaron);
  dragonFill.classList.toggle('aaron-theme', isAaron);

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

  // Stage frame glow
  stageFrame.classList.toggle('dragon-active', snap.dragonFormActive && !snap.spinjitzuActive);
  stageFrame.classList.toggle('spinjitzu-active', snap.spinjitzuActive);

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

  // Spinjitzu HUD & touch button states
  btnSpinjitzuHud.classList.remove('locked', 'ready', 'spinning', 'recharging');
  btnTouchSpinjitzu.classList.remove('locked', 'ready', 'spinning');

  if (snap.spinjitzuActive) {
    btnSpinjitzuHud.classList.add('spinning');
    btnTouchSpinjitzu.classList.add('spinning');
    spinSub.textContent = 'TORNADO DASH!';
  } else if (snap.spinjitzuReady) {
    btnSpinjitzuHud.classList.add('ready');
    btnTouchSpinjitzu.classList.add('ready');
    spinSub.textContent = 'READY! [SPACE/A]';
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
  overlayGameOver.classList.toggle('hidden', snap.phase !== 'GAME_OVER');

  if (snap.phase === 'LEVEL_CLEAR') {
    winScore.textContent = String(snap.score);
    winMonsters.textContent = String(snap.monstersDefeated);
  }
  if (snap.phase === 'GAME_OVER') {
    overScore.textContent = String(snap.score);
    overHigh.textContent = String(snap.highScore);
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
    case 'MONSTER_DEFEAT':
      gamepad.rumble(140, 0.3, 0.7);
      break;
    case 'DEATH':
      gamepad.rumble(320, 0.6, 0.85);
      break;
  }
}

renderTitlePreviews((id) => game.selectCharacter(id));

const game = new NinjagoPacmanGame({
  canvas,
  onHudUpdate: updateHud,
  onHaptic: handleHaptic,
});

// USB Gamepad API Controller Manager (supports Xbox, PlayStation, Switch, Logitech & generic USB pads!)
gamepad = new UsbGamepadManager({
  onDirection: (dir, isNewEdge) => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE') {
      if (!isNewEdge) return;
      if (dir === 'LEFT') game.cycleCharacter(-1);
      else if (dir === 'RIGHT') game.cycleCharacter(1);
      else if (dir === 'UP' || dir === 'DOWN') game.toggleDifficulty();
      return;
    }
    if (phase === 'PLAYING' || phase === 'READY') {
      game.setDirectionInput(dir);
    }
  },
  onSpinjitzu: () => {
    if (game.getSnapshot().phase === 'PLAYING') {
      game.triggerSpinjitzu();
    }
  },
  onConfirm: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE' || phase === 'GAME_OVER' || phase === 'LEVEL_CLEAR') {
      game.startNewGame();
    } else if (phase === 'PAUSED') {
      game.togglePause();
    }
  },
  onCancel: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'PAUSED' || phase === 'GAME_OVER' || phase === 'LEVEL_CLEAR') {
      game.returnToTitle();
    }
  },
  onStart: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE' || phase === 'GAME_OVER' || phase === 'LEVEL_CLEAR') {
      game.startNewGame();
    } else if (phase === 'PLAYING' || phase === 'PAUSED') {
      game.togglePause();
    }
  },
  onSelect: () => {
    const phase = game.getSnapshot().phase;
    if (phase === 'TITLE') {
      game.toggleDifficulty();
    } else if (phase === 'PAUSED' || phase === 'GAME_OVER' || phase === 'LEVEL_CLEAR') {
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
btnRestartPause.addEventListener('click', () => game.startNewGame());
btnTitlePause.addEventListener('click', () => game.returnToTitle());
btnPlayAgainWin.addEventListener('click', () => game.startNewGame());
btnTitleWin.addEventListener('click', () => game.returnToTitle());
btnPlayAgainOver.addEventListener('click', () => game.startNewGame());
btnTitleOver.addEventListener('click', () => game.returnToTitle());
btnMode.addEventListener('click', () => game.toggleDifficulty());
btnDiffNovice.addEventListener('click', () => game.setDifficulty('novice'));
btnDiffNinja.addEventListener('click', () => game.setDifficulty('ninja'));
btnBgm.addEventListener('click', () => game.toggleMusic());
btnMute.addEventListener('click', () => game.toggleMute());
btnPause.addEventListener('click', () => game.togglePause());
btnSpinjitzuHud.addEventListener('click', () => game.triggerSpinjitzu());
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

// Keyboard Controls (Arrows, WASD, Space/Shift for Spinjitzu, Enter to Start, P/Esc Pause, M Mute)
window.addEventListener('keydown', (e) => {
  const key = e.key;
  const phase = game.getSnapshot().phase;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Spacebar'].includes(key)) {
    e.preventDefault();
  }

  if (key === 'Enter') {
    if (phase === 'TITLE' || phase === 'GAME_OVER' || phase === 'LEVEL_CLEAR') {
      game.startNewGame();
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
      game.triggerSpinjitzu();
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

  // Title screen keyboard navigation for Ninja & Difficulty selection
  if (phase === 'TITLE') {
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      game.cycleCharacter(-1);
      return;
    }
    if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      game.cycleCharacter(1);
      return;
    }
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'w' || key === 'W' || key === 's' || key === 'S') {
      game.toggleDifficulty();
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

// Sync initial HUD state (character selection cards + lives) cleanly
updateHud(game.getSnapshot());
game.startLoop();
