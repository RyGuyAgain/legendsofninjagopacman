import assert from 'node:assert/strict';
import { CHARACTERS, ELEMENTAL_MONSTERS } from '../src/config/characters.ts';
import { LEVEL_1 } from '../src/config/levels.ts';
import { CARDINAL_DIRS, DIR_VECTORS, Maze } from '../src/engine/maze.ts';
import { NinjagoPacmanGame } from '../src/engine/game.ts';
import { decodeGamepadState, type GamepadLike } from '../src/input/gamepad.ts';
import { PixelBuffer } from '../src/sprites/ninjago32Sprites.ts';

// 1. Verify 32-Bit PixelBuffer primitives & outline helper
const buf = new PixelBuffer(32, 32);
buf.ellipse(16, 16, 6, 6, '#f2be22');
buf.addOutline('#0c101b');
assert.equal(buf.get(16, 16), '#f2be22');
assert.equal(buf.get(16, 9), '#0c101b', 'Expected crisp 1px silhouette outline around 32-bit sprite');
const flipped = buf.flipX();
assert.equal(flipped.get(15, 16), '#f2be22');
console.log('✓ 32-bit PixelBuffer rasterizer & silhouette outliner verified');

// 2. Verify Monster Roster includes the Mutation Monster
const monsterIds = ELEMENTAL_MONSTERS.map((m) => m.id);
assert.deepEqual(monsterIds, ['pyro', 'mutant', 'frost', 'quake']);
const mutantConfig = ELEMENTAL_MONSTERS.find((m) => m.id === 'mutant')!;
assert.equal(mutantConfig.element, 'MUTATION');
console.log('✓ Elemental Monster roster verified: Pyro, Mutation Monster, Frost, Quake');

// 3. Maze Connectivity, Symmetry, and Dead-End Check
const maze = new Maze(LEVEL_1);
let dragonHeadCount = 0;
let studCount = 0;

for (let r = 0; r < maze.rows; r++) {
  for (let c = 0; c < maze.cols; c++) {
    const mirrored = maze.cols - 1 - c;
    assert.equal(
      maze.isWall(c, r),
      maze.isWall(mirrored, r),
      `Maze symmetry violation at (${c},${r}) vs (${mirrored},${r})`,
    );

    const item = maze.getCollectible(c, r);
    if (item === 'DRAGON_HEAD') dragonHeadCount++;
    if (item === 'STUD') studCount++;

    if (maze.isWalkableForPlayer(c, r)) {
      let neighbors = 0;
      for (const d of CARDINAL_DIRS) {
        const v = DIR_VECTORS[d];
        const nc = maze.wrapCol(c + v.dx);
        const nr = r + v.dy;
        if (maze.isWalkableForPlayer(nc, nr)) neighbors++;
      }
      assert.ok(neighbors >= 2, `Dead end found at (${c},${r}) with only ${neighbors} neighbor(s)`);
    }
  }
}

assert.equal(dragonHeadCount, 4, 'Expected exactly 4 corner Dragon Heads');
assert.ok(studCount > 100, `Expected >100 LEGO studs, got ${studCount}`);

const visited = new Set<string>();
const queue = [maze.playerSpawn];
visited.add(`${maze.playerSpawn.col},${maze.playerSpawn.row}`);
let reachedCollectibles = 0;

while (queue.length > 0) {
  const cur = queue.shift()!;
  if (maze.getCollectible(cur.col, cur.row) !== 'NONE') {
    reachedCollectibles++;
  }
  for (const d of CARDINAL_DIRS) {
    const v = DIR_VECTORS[d];
    const nc = maze.wrapCol(cur.col + v.dx);
    const nr = cur.row + v.dy;
    const key = `${nc},${nr}`;
    if (!visited.has(key) && maze.isWalkableForPlayer(nc, nr)) {
      visited.add(key);
      queue.push({ col: nc, row: nr });
    }
  }
}

assert.equal(
  reachedCollectibles,
  maze.totalCollectibles,
  `BFS reached ${reachedCollectibles}/${maze.totalCollectibles} collectibles`,
);
console.log(
  `✓ Level 1 Maze verified: symmetrical, zero dead-ends, 4 Dragon Heads, ${studCount} LEGO studs (100% reachable)`,
);

// 4. Tunnel wrap-around math
assert.equal(maze.wrapContinuousX(-0.6, LEVEL_1.tunnelRow), LEVEL_1.cols - 0.5);
assert.equal(maze.wrapContinuousX(LEVEL_1.cols - 0.4, LEVEL_1.tunnelRow), -0.5);
console.log('✓ Side tunnel wrap-around verified');

// 5. Headless Simulation: Default Novice Mode slow-monster speed, Music toggle, Dragon Form, Spinjitzu & Level Clear
const game = new NinjagoPacmanGame({ canvas: null });
assert.equal(game.getSnapshot().difficulty, 'novice', 'Game must default to Novice mode');
assert.equal(game.getSnapshot().musicMuted, false);
assert.equal(game.toggleMusic(), true);
assert.equal(game.toggleMusic(), false);

// Compare Pyro path distance in Novice vs Ninja mode over 0.5s
function measurePyroTravel(mode: 'novice' | 'ninja'): number {
  const g = new NinjagoPacmanGame({ canvas: null });
  g.setDifficulty(mode);
  g.startNewGame();
  while (g.getSnapshot().phase === 'READY') g.step(0.05);
  const p = g.getInternalState().monsters.find((m) => m.config.id === 'pyro')!;
  let total = 0;
  for (let i = 0; i < 10; i++) {
    const px = p.x;
    const py = p.y;
    g.step(0.05);
    total += Math.hypot(p.x - px, p.y - py);
  }
  return total;
}

const noviceDist = measurePyroTravel('novice');
const ninjaDist = measurePyroTravel('ninja');

assert.ok(
  noviceDist < ninjaDist * 0.6 && noviceDist > 0.8,
  `Expected Novice monster travel (${noviceDist.toFixed(2)}) to be ~50% of Ninja (${ninjaDist.toFixed(2)})`,
);

// Compare Lloyd travel distance in Novice vs Ninja mode over 0.5s + verify late-turn corner forgiveness
function measureLloydTravel(mode: 'novice' | 'ninja'): number {
  const g = new NinjagoPacmanGame({ canvas: null });
  g.setDifficulty(mode);
  g.startNewGame();
  while (g.getSnapshot().phase === 'READY') g.step(0.05);
  g.setDirectionInput('LEFT');
  const startX = g.getInternalState().player.x;
  for (let i = 0; i < 10; i++) g.step(0.05);
  return Math.abs(g.getInternalState().player.x - startX);
}

const lloydNoviceDist = measureLloydTravel('novice');
const lloydNinjaDist = measureLloydTravel('ninja');
assert.ok(
  lloydNoviceDist < lloydNinjaDist * 0.8 && lloydNoviceDist > 1.5,
  `Expected Novice Lloyd travel (${lloydNoviceDist.toFixed(2)}) to be slower than Ninja (${lloydNinjaDist.toFixed(2)})`,
);

// Late-turn forgiveness check: Lloyd at (4.42, 15) moving RIGHT presses UP -> still catches (4, 14) doorway!
const turnCheck = new NinjagoPacmanGame({ canvas: null });
turnCheck.startNewGame();
while (turnCheck.getSnapshot().phase === 'READY') turnCheck.step(0.05);
const tp = turnCheck.getInternalState().player;
tp.x = 4.42;
tp.y = 15;
tp.dir = 'RIGHT';
turnCheck.setDirectionInput('UP');
turnCheck.step(0.016);
assert.equal(tp.dir, 'UP', 'Forgiving Novice late-turn window should cleanly catch the doorway');
assert.equal(tp.x, 4, 'Late-turn should align cleanly to column 4 center');

console.log(
  `✓ Novice Mode verified: Lloyd ${lloydNoviceDist.toFixed(2)} vs ${lloydNinjaDist.toFixed(2)} tiles/0.5s, Monsters ${noviceDist.toFixed(2)} vs ${ninjaDist.toFixed(2)}, + forgiving late-turn assist`,
);

game.startNewGame();
assert.equal(game.getSnapshot().phase, 'READY');

for (let i = 0; i < 40; i++) game.step(0.05);
assert.equal(game.getSnapshot().phase, 'PLAYING');
assert.equal(game.triggerSpinjitzu(), false, 'Spinjitzu should require Dragon Form');

// Eat bottom-left Golden Dragon Head at (1, 15)
const state = game.getInternalState();
state.player.x = 1;
state.player.y = 15;
state.player.dir = 'LEFT';
game.step(0.016);

const snapAfterDragon = game.getSnapshot();
assert.equal(snapAfterDragon.dragonFormActive, true, 'Eating Dragon Head must activate Dragon Form');
assert.equal(snapAfterDragon.spinjitzuReady, true, 'Spinjitzu must be ready immediately in Dragon Form');
assert.equal(snapAfterDragon.score, 50, 'Dragon Head should award 50 points');

const pyro = state.monsters.find((m) => m.config.id === 'pyro')!;
assert.equal(pyro.mode, 'FRIGHTENED', 'Active Pyro monster should turn FRIGHTENED');

assert.equal(game.triggerSpinjitzu(), true, 'Spinjitzu should activate during Dragon Form');
assert.equal(game.getSnapshot().spinjitzuActive, true);
assert.equal(game.triggerSpinjitzu(), false, 'Cannot double-trigger Spinjitzu mid-spin');

// Defeat Pyro (+200) plus 2 adjacent LEGO studs swept by Spinjitzu tornado (+20)
const scoreBeforePyro = game.getSnapshot().score;
pyro.x = state.player.x;
pyro.y = state.player.y;
game.step(0.016);
assert.equal(pyro.mode, 'EATEN');
assert.equal(game.getSnapshot().score - scoreBeforePyro, 220);

// Defeat Mutation Monster while frightened -> +400 pts (combo escalation!)
const scoreBeforeMutant = game.getSnapshot().score;
const mutant = state.monsters.find((m) => m.config.id === 'mutant')!;
mutant.mode = 'FRIGHTENED';
mutant.x = state.player.x;
mutant.y = state.player.y;
game.step(0.016);
assert.equal(mutant.mode, 'EATEN');
assert.equal(
  game.getSnapshot().score - scoreBeforeMutant,
  400,
  'Second defeated monster (Mutation Monster) should award +400 combo pts',
);

// Verify Spinjitzu burst finishes & recharges during Dragon Form
for (let i = 0; i < 20; i++) game.step(0.05);
assert.equal(game.getSnapshot().spinjitzuActive, false);
assert.equal(game.getSnapshot().spinjitzuReady, false);

for (let i = 0; i < 35; i++) game.step(0.05);
assert.equal(game.getSnapshot().dragonFormActive, true);
assert.equal(game.getSnapshot().spinjitzuReady, true);
console.log('✓ Music toggle, Dragon Form, Spinjitzu burst/cooldown, and Mutation Monster defeat verified');

// 6. Verify LEVEL_CLEAR transition when final collectible is eaten
for (let r = 0; r < state.maze.rows; r++) {
  for (let c = 0; c < state.maze.cols; c++) {
    if (state.maze.getRemainingCollectibles() > 1 && state.maze.getCollectible(c, r) !== 'NONE') {
      state.maze.consumeCollectible(c, r);
    }
  }
}
let lastCol = 1;
let lastRow = 1;
for (let r = 0; r < state.maze.rows; r++) {
  for (let c = 0; c < state.maze.cols; c++) {
    if (state.maze.getCollectible(c, r) !== 'NONE') {
      lastCol = c;
      lastRow = r;
    }
  }
}
const scoreBeforeWin = game.getSnapshot().score;
state.player.x = lastCol;
state.player.y = lastRow;
state.player.dir = 'NONE';
game.step(0.016);
assert.equal(game.getSnapshot().phase, 'LEVEL_CLEAR');
assert.ok(game.getSnapshot().score >= scoreBeforeWin + 1010);
console.log('✓ Level Clear state transition & bonus verified');

// 7. Verify Aaron unlocked & live character selection
assert.equal(CHARACTERS.aaron.unlocked, true, 'Aaron must be unlocked');
assert.equal(CHARACTERS.aaron.theme.hasHoodHorns, true, 'Aaron must have his Dragons Rising hood horns');
const charGame = new NinjagoPacmanGame({ canvas: null });
assert.equal(charGame.getSnapshot().character.id, 'golden_lloyd');
assert.equal(charGame.selectCharacter('aaron'), true);
assert.equal(charGame.getSnapshot().character.id, 'aaron');
assert.equal(charGame.cycleCharacter(1).id, 'golden_lloyd');
assert.equal(charGame.cycleCharacter(-1).id, 'aaron');
console.log('✓ Aaron unlocked & live character switching verified');

// 8. Verify USB Gamepad Decoder (Standard D-Pad, Left Analog Stick, Generic POV Hat, & Action Buttons)
function mockPad(overrides: Partial<GamepadLike> = {}): GamepadLike {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  return {
    id: 'Mock USB Gamepad',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons,
    ...overrides,
  };
}

// D-pad Up + A button (Spinjitzu/Confirm)
const dpadButtons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
dpadButtons[12] = { pressed: true, value: 1 };
dpadButtons[0] = { pressed: true, value: 1 };
dpadButtons[9] = { pressed: true, value: 1 };
const dpadState = decodeGamepadState(mockPad({ buttons: dpadButtons }));
assert.equal(dpadState.dir, 'UP');
assert.equal(dpadState.confirm, true);
assert.equal(dpadState.spinjitzu, true);
assert.equal(dpadState.start, true);

// Analog stick deadzone & dominant axis
assert.equal(decodeGamepadState(mockPad({ axes: [0.2, -0.15] })).dir, 'NONE');
assert.equal(decodeGamepadState(mockPad({ axes: [-0.85, 0.42] })).dir, 'LEFT');
assert.equal(decodeGamepadState(mockPad({ axes: [0.3, 0.9] })).dir, 'DOWN');

// Generic non-standard USB retro gamepad POV hat axis[9]
const povAxes = [0, 0, 0, 0, 0, 0, 0, 0, 0, -1.0];
assert.equal(decodeGamepadState(mockPad({ mapping: '', axes: povAxes })).dir, 'UP');
povAxes[9] = 0.14;
assert.equal(decodeGamepadState(mockPad({ mapping: '', axes: povAxes })).dir, 'DOWN');
console.log('✓ USB Gamepad decoder verified (D-Pad, Analog Stick deadzone, POV Hat, & Action buttons)');
