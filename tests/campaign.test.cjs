const test = require('node:test');
const assert = require('node:assert/strict');
const Matter = require('../dist/vendor/matter.min.js');
const fs = require('node:fs');
const path = require('node:path');

test('phase one exposes birds, materials, and three queue-driven levels', () => {
  const data = require('../dist/game-data.js');
  assert.deepEqual(Object.keys(data.BIRD_TYPES), ['red', 'yellow', 'blue']);
  assert.equal(data.MATERIALS.glass.hp, 1);
  assert.equal(data.MATERIALS.wood.hp, 2);
  assert.equal(data.MATERIALS.stone.hp, 3);
  assert.equal(data.MATERIALS.tnt.score, 250);
  assert.ok(data.LEVELS.length >= 3);
  assert.deepEqual(data.LEVELS[0].birds, ['red', 'red', 'red']);
  assert.deepEqual(data.LEVELS[1].birds, ['yellow', 'red', 'red']);
  assert.deepEqual(data.LEVELS[2].birds, ['yellow', 'red', 'yellow', 'red']);
  assert.deepEqual(data.LEVELS.slice(0, 3).map(level => level.targets.length), [3, 3, 4]);
});

test('game loads its bird queue and yellow ability accelerates exactly once', () => {
  const { Game } = require('../dist/game-core.js');
  const game = new Game(Matter, { levelIndex: 1 });
  assert.equal(game.currentBirdType, 'yellow');
  assert.equal(game.totalShots, 3);
  assert.deepEqual(game.remainingBirdTypes, ['red', 'red']);
  game.aim(145, 433);
  assert.equal(game.launch(), true);
  const before = Math.hypot(game.bird.velocity.x, game.bird.velocity.y);
  assert.equal(game.activateAbility(), true);
  const after = Math.hypot(game.bird.velocity.x, game.bird.velocity.y);
  assert.ok(Math.abs(after / before - 1.8) < 0.001);
  assert.equal(game.activateAbility(), false);
  assert.equal(game.shots, 2);
});

test('red bird ignores active ability and material damage uses durability', () => {
  const { Game } = require('../dist/game-core.js');
  const game = new Game(Matter);
  game.aim(145, 433);
  game.launch();
  assert.equal(game.activateAbility(), false);
  const wood = game.blocks.find(block => block.label === 'wood');
  assert.equal(wood.plugin.hp, 2);
  assert.equal(game.damageBody(wood, 2.55, game.bird), false);
  assert.equal(game.damageBody(wood, 2.56, game.bird), false);
  assert.equal(wood.plugin.hp, 1);
  assert.equal(game.damageBody(wood, 2.56, game.bird), true);
  assert.equal(game.damageBody(wood, 99, game.bird), false);
});

test('GitHub Pages deploys dist as the single runtime source', () => {
  const root = path.join(__dirname, '..');
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/pages.yml'), 'utf8');
  assert.match(workflow, /path:\s*dist/);
  for (const file of ['index.html', 'game.js', 'game-core.js', 'style.css']) {
    assert.equal(fs.existsSync(path.join(root, file)), false, `${file} must not duplicate dist`);
  }
});
