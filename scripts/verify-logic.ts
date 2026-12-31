import assert from 'node:assert/strict';
import { CHARACTER_LIST, CHARACTERS, ELEMENTAL_MONSTERS } from '../src/config/characters.ts';
import { LEVEL_1, LEVEL_10_CHRISTMAS, LEVEL_11_BOSS, LEVELS } from '../src/config/levels.ts';
import { CARDINAL_DIRS, DIR_VECTORS, Maze } from '../src/engine/maze.ts';
import { NinjagoPacmanGame } from '../src/engine/game.ts';
import { decodeGamepadState, type GamepadLike } from '../src/input/gamepad.ts';
import { PixelBuffer } from '../src/sprites/ninjago32Sprites.ts';
import type { CharacterId } from '../src/types.ts';

// 1. Verify 32-Bit PixelBuffer primitives & outline helper
const buf = new PixelBuffer(32, 32);
buf.ellipse(16, 16, 6, 6, '#f2be22');
buf.addOutline('#0c101b');
assert.equal(buf.get(16, 16), '#f2be22');
assert.equal(buf.get(16, 9), '#0c101b', 'Expected crisp 1px silhouette outline around 32-bit sprite');
const flipped = buf.flipX();
assert.equal(flipped.get(15, 16), '#f2be22');
console.log('✓ 32-bit PixelBuffer rasterizer & silhouette outliner verified');

// 2. Verify 7-Ninja Roster (Golden Lloyd, Aaron, Kai, Jay, Cole, Zane, Nya) & Elemental Weapons
const expectedChars: CharacterId[] = ['golden_lloyd', 'aaron', 'kai', 'jay', 'cole', 'zane', 'nya'];
assert.deepEqual(
  CHARACTER_LIST.map((c) => c.id),
  expectedChars,
);
const weaponKinds = new Set(CHARACTER_LIST.map((c) => c.weapon.kind));
assert.equal(weaponKinds.size, 7, 'Each of the 7 ninjas must have a unique Elemental Special Weapon');
assert.equal(CHARACTERS.aaron.theme.hasHoodHorns, true);
assert.equal(CHARACTERS.zane.theme.isNindroid, true);
console.log('✓ 7-Ninja roster verified: Golden Lloyd, Aaron, Kai, Jay, Cole, Zane, Nya (7 unique Elemental Weapons)');

// 3. Verify Monster Roster
const monsterIds = ELEMENTAL_MONSTERS.map((m) => m.id);
assert.deepEqual(monsterIds, ['pyro', 'mutant', 'frost', 'quake']);
console.log('✓ Elemental Monster roster verified: Pyro, Mutation Monster, Frost, Quake');

// 4. Verify ALL 11 Levels: Growing Map Size, Escalating Difficulty, Exact Symmetry, Zero Dead-Ends, 100% BFS Reachability
assert.equal(LEVELS.length, 11, 'Expected 11 total levels (Level 1 + 10 new levels)');
assert.equal(LEVEL_10_CHRISTMAS.isChristmas, true, 'Level 10 must be the Christmas Edition level');
assert.equal(LEVEL_10_CHRISTMAS.musicTheme, 'christmas');
assert.equal(LEVEL_11_BOSS.isBossLevel, true, 'Level 11 must be the Final Boss Lord Garmadon level');
assert.equal(LEVEL_11_BOSS.bossConfig?.name, 'LORD GARMADON');
assert.equal(LEVEL_11_BOSS.musicTheme, 'boss');

let prevArea = 0;
let prevMonsterSpeed = 0;

for (const lvl of LEVELS) {
  const maze = new Maze(lvl);
  const area = maze.cols * maze.rows;
  assert.ok(
    area > prevArea,
    `Level ${lvl.id} map area (${area}) must strictly exceed previous level (${prevArea})`,
  );
  assert.ok(
    lvl.monsterBaseSpeed > prevMonsterSpeed,
    `Level ${lvl.id} monsterBaseSpeed (${lvl.monsterBaseSpeed}) must strictly exceed previous level (${prevMonsterSpeed})`,
  );
  prevArea = area;
  prevMonsterSpeed = lvl.monsterBaseSpeed;

  let dragonHeadCount = 0;
  let studCount = 0;
  let walkableCount = 0;
  let gateCount = 0;

  for (let r = 0; r < maze.rows; r++) {
    for (let c = 0; c < maze.cols; c++) {
      if (maze.getTile(c, r) === 'GATE') gateCount++;
      const mirrored = maze.cols - 1 - c;
      assert.equal(
        maze.isWall(c, r),
        maze.isWall(mirrored, r),
        `Level ${lvl.id} symmetry violation at (${c},${r}) vs (${mirrored},${r})`,
      );

      const item = maze.getCollectible(c, r);
      if (item === 'DRAGON_HEAD') dragonHeadCount++;
      if (item === 'STUD') studCount++;

      if (maze.isWalkableForPlayer(c, r)) {
        walkableCount++;
        let neighbors = 0;
        for (const d of CARDINAL_DIRS) {
          const v = DIR_VECTORS[d];
          const nc = maze.wrapCol(c + v.dx);
          const nr = r + v.dy;
          if (maze.isWalkableForPlayer(nc, nr)) neighbors++;
        }
        assert.ok(
          neighbors >= 2,
          `Level ${lvl.id} dead end at (${c},${r}) with only ${neighbors} neighbor(s)`,
        );
      }
    }
  }

  assert.equal(dragonHeadCount, 4, `Level ${lvl.id} expected 4 corner Dragon Heads`);
  assert.ok(studCount > 100, `Level ${lvl.id} expected >100 LEGO studs, got ${studCount}`);
  assert.equal(gateCount, 1, `Level ${lvl.id} must have exactly 1 centered monster lair gate`);
  assert.equal(
    maze.gateTile.col,
    Math.floor(maze.cols / 2),
    `Level ${lvl.id} monster lair gate must be horizontally centered`,
  );
  assert.equal(
    maze.isWalkableForPlayer(maze.gateTile.col, maze.gateTile.row - 1),
    true,
    `Level ${lvl.id} tile above monster gate must be walkable`,
  );

  // BFS reachability from playerSpawn
  const visited = new Set<string>([`${maze.playerSpawn.col},${maze.playerSpawn.row}`]);
  const queue = [maze.playerSpawn];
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
    `Level ${lvl.id} BFS reached ${reachedCollectibles}/${maze.totalCollectibles} collectibles`,
  );
  assert.equal(
    visited.size,
    walkableCount,
    `Level ${lvl.id} BFS reached ${visited.size}/${walkableCount} walkable tiles`,
  );
}
console.log(
  `✓ All 11 Levels verified: strictly growing maps (19×21 → 29×31), strictly rising speed, exact symmetry, zero dead-ends, 100% reachability`,
);

// 5. Tunnel wrap-around math (single & dual tunnels)
const maze1 = new Maze(LEVEL_1);
assert.equal(maze1.wrapContinuousX(-0.6, LEVEL_1.tunnelRow), LEVEL_1.cols - 0.5);
assert.equal(maze1.wrapContinuousX(LEVEL_1.cols - 0.4, LEVEL_1.tunnelRow), -0.5);
const maze10 = new Maze(LEVEL_10_CHRISTMAS);
assert.equal(maze10.tunnelRows.length, 2, 'Level 10 Christmas Edition must have dual side tunnels');
assert.equal(maze10.wrapContinuousX(-0.6, maze10.tunnelRows[1]), maze10.cols - 0.5);
console.log('✓ Single & dual side tunnel wrap-around verified');

// 6. Headless Simulation: Novice Mode, Dragon Form, Spinjitzu, Level Progression
const game = new NinjagoPacmanGame({ canvas: null });
assert.equal(game.getSnapshot().difficulty, 'novice', 'Game must default to Novice mode');
assert.equal(game.getSnapshot().musicMuted, false);
assert.equal(game.toggleMusic(), true);
assert.equal(game.toggleMusic(), false);

function measurePyroTravel(mode: 'novice' | 'ninja'): number {
  const g = new NinjagoPacmanGame({ canvas: null });
  g.setDifficulty(mode);
  g.startNewGame(1);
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
  `Expected Novice monster travel (${noviceDist.toFixed(2)}) ~50% of Ninja (${ninjaDist.toFixed(2)})`,
);

// Late-turn forgiveness check
const turnCheck = new NinjagoPacmanGame({ canvas: null });
turnCheck.startNewGame(1);
while (turnCheck.getSnapshot().phase === 'READY') turnCheck.step(0.05);
const tp = turnCheck.getInternalState().player;
tp.x = 4.42;
tp.y = 15;
tp.dir = 'RIGHT';
turnCheck.setDirectionInput('UP');
turnCheck.step(0.016);
assert.equal(tp.dir, 'UP');
assert.equal(tp.x, 4);
console.log('✓ Novice Mode speed & forgiving late-turn assist verified');

// 7. Verify ALL 7 Ninjas' Elemental Power Special Weapons in Live Simulation!
for (const char of CHARACTER_LIST) {
  const wg = new NinjagoPacmanGame({ canvas: null });
  assert.equal(wg.selectCharacter(char.id), true);
  wg.startNewGame(1);
  while (wg.getSnapshot().phase === 'READY') wg.step(0.05);
  assert.equal(wg.getSnapshot().weaponReady, true, `${char.name} weapon must start ready`);

  const ws = wg.getInternalState();
  // Position Pyro 2 tiles ahead in player's facing direction (RIGHT along row 15)
  const pyro = ws.monsters.find((m) => m.config.id === 'pyro')!;
  pyro.mode = 'CHASE';
  pyro.x = ws.player.x + 2;
  pyro.y = ws.player.y;
  ws.player.facing = 'RIGHT';

  assert.equal(wg.triggerElementalWeapon(), true, `${char.name} weapon must fire cleanly`);
  assert.equal(wg.getSnapshot().weaponReady, false, `${char.name} weapon charge must spend on fire`);

  // Step simulation so projectile / area wave hits Pyro
  for (let i = 0; i < 15; i++) wg.step(0.03);
  assert.ok(
    pyro.stunTimer > 0 || pyro.frozenTimer > 0,
    `${char.name}'s ${char.weapon.name} must stun or freeze Pyro`,
  );
  if (char.id === 'zane') {
    assert.ok(pyro.frozenTimer > 0, "Zane's Cryo Beam must freeze Pyro solid!");
  }
}
console.log('✓ All 7 Ninjas Elemental Special Weapons verified (Fireball, Chain Lightning, Quake Slam, Cryo Freeze, Tidal Surge, Energy Orb, Object Disc)');

// 8. Verify Dragon Form, Spinjitzu, Level Clear, and Advancing to Level 2 (Larger Map!)
game.startNewGame(1);
while (game.getSnapshot().phase === 'READY') game.step(0.05);
assert.equal(game.triggerSpinjitzu(), false, 'Spinjitzu should require Dragon Form');

const state = game.getInternalState();
state.player.x = 1;
state.player.y = 15;
state.player.dir = 'LEFT';
game.step(0.016);
assert.equal(game.getSnapshot().dragonFormActive, true);
assert.equal(game.getSnapshot().spinjitzuReady, true);
assert.equal(game.triggerSpinjitzu(), true);

// Clear final collectible on Level 1 -> LEVEL_CLEAR -> advance to Level 2!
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
state.player.x = lastCol;
state.player.y = lastRow;
state.player.dir = 'NONE';
game.step(0.016);
assert.equal(game.getSnapshot().phase, 'LEVEL_CLEAR');
assert.equal(game.startNextLevel(), true);
assert.equal(game.getSnapshot().levelNumber, 2);
assert.equal(game.getInternalState().maze.cols, 21, 'Level 2 map must expand to 21 columns');
console.log('✓ Dragon Form, Spinjitzu, Level Clear, and Level 1 → Level 2 progression verified');

// 9. Verify Christmas Edition Level 10 & Final Boss Level 11 (Lord Garmadon Boss Fight & Victory!)
const xmasGame = new NinjagoPacmanGame({ canvas: null });
xmasGame.startNewGame(10);
assert.equal(xmasGame.getSnapshot().isChristmas, true);
assert.equal(xmasGame.getSnapshot().levelNumber, 10);
assert.equal(xmasGame.getInternalState().maze.cols, 29);

const bossGame = new NinjagoPacmanGame({ canvas: null });
bossGame.selectCharacter('kai');
bossGame.startNewGame(11);
while (bossGame.getSnapshot().phase === 'READY') bossGame.step(0.05);
const bSnap = bossGame.getSnapshot();
assert.equal(bSnap.isBossLevel, true);
assert.equal(bSnap.bossActive, true);
assert.equal(bSnap.bossName, 'LORD GARMADON');
assert.equal(bSnap.bossHp, 8, 'Lord Garmadon should have 8 HP in Novice mode');

const bs = bossGame.getInternalState();
const boss = bs.boss!;
assert.ok(boss, 'Lord Garmadon boss entity must exist on Level 11');

// Fire Kai's Fireball directly into Lord Garmadon -> reduces HP by 2!
boss.x = bs.player.x + 2;
boss.y = bs.player.y;
bs.player.facing = 'RIGHT';
assert.equal(bossGame.triggerElementalWeapon(), true);
for (let i = 0; i < 12; i++) bossGame.step(0.03);
assert.equal(boss.hp, 6, 'Kai Fireball Blast must deal 2 HP damage to Lord Garmadon');

// Finish off Lord Garmadon with Dragon Form Spinjitzu Smashes -> triggers VICTORY!
boss.invulnTimer = 0;
boss.hp = 3;
bs.player.dragonFormTimer = 5;
bs.player.spinjitzuTimer = 0.8;
boss.x = bs.player.x;
boss.y = bs.player.y;
bossGame.step(0.016);
assert.equal(boss.hp, 0, 'Spinjitzu Smash should drop Lord Garmadon from 3 HP to 0 HP');
assert.equal(bossGame.getSnapshot().phase, 'VICTORY', 'Defeating Lord Garmadon must trigger Grand Victory!');
console.log('✓ Christmas Edition (Level 10) & Final Boss Lord Garmadon fight + Grand Victory (Level 11) verified');

// 10. Verify USB Gamepad Decoder (D-Pad, Analog Stick, Generic POV Hat, Weapon & Action Buttons)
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

const dpadButtons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
dpadButtons[12] = { pressed: true, value: 1 };
dpadButtons[0] = { pressed: true, value: 1 };
dpadButtons[2] = { pressed: true, value: 1 };
dpadButtons[9] = { pressed: true, value: 1 };
const dpadState = decodeGamepadState(mockPad({ buttons: dpadButtons }));
assert.equal(dpadState.dir, 'UP');
assert.equal(dpadState.confirm, true);
assert.equal(dpadState.spinjitzu, true);
assert.equal(dpadState.weapon, true);
assert.equal(dpadState.start, true);

assert.equal(decodeGamepadState(mockPad({ axes: [0.2, -0.15] })).dir, 'NONE');
assert.equal(decodeGamepadState(mockPad({ axes: [-0.85, 0.42] })).dir, 'LEFT');
assert.equal(decodeGamepadState(mockPad({ axes: [0.3, 0.9] })).dir, 'DOWN');

const povAxes = [0, 0, 0, 0, 0, 0, 0, 0, 0, -1.0];
assert.equal(decodeGamepadState(mockPad({ mapping: '', axes: povAxes })).dir, 'UP');
povAxes[9] = 0.14;
assert.equal(decodeGamepadState(mockPad({ mapping: '', axes: povAxes })).dir, 'DOWN');
console.log('✓ USB Gamepad decoder verified (D-Pad, Analog Stick deadzone, POV Hat, Weapon & Action buttons)');
