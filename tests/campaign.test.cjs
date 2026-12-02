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

test('phase two adds stone, blue bird, TNT, and levels four to six', () => {
  const data = require('../dist/game-data.js');
  assert.ok(data.LEVELS.length >= 6);
  assert.deepEqual(data.LEVELS[3].birds, ['red', 'yellow', 'red', 'red']);
  assert.deepEqual(data.LEVELS[4].birds, ['blue', 'yellow', 'red', 'blue']);
  assert.deepEqual(data.LEVELS[5].birds, ['yellow', 'blue', 'red', 'yellow', 'red']);
  assert.deepEqual(data.LEVELS.slice(3, 6).map(level => level.targets.length), [4, 4, 5]);
  assert.ok(data.LEVELS[3].objects.some(object => object.material === 'stone'));
  assert.ok(data.LEVELS[4].objects.some(object => object.material === 'glass'));
  assert.equal(data.LEVELS[5].objects.filter(object => object.material === 'tnt').length, 1);
});

test('blue bird splits into three smaller projectiles exactly once', () => {
  const { Game } = require('../dist/game-core.js');
  const game = new Game(Matter, { levelIndex: 4 });
  game.aim(145, 433);
  game.launch();
  const speed = Math.hypot(game.bird.velocity.x, game.bird.velocity.y);
  assert.equal(game.activateAbility(), true);
  assert.equal(game.activeBirds.length, 3);
  assert.equal(game.birds.length, 3);
  assert.ok(game.activeBirds.every(bird => bird.plugin.radius === 14));
  const angles = game.activeBirds.map(bird => Math.atan2(bird.velocity.y, bird.velocity.x));
  assert.ok(Math.abs((angles[1] - angles[0]) - Math.PI / 15) < 0.001);
  assert.ok(Math.abs((angles[2] - angles[1]) - Math.PI / 15) < 0.001);
  assert.ok(game.activeBirds.every(bird => Math.abs(Math.hypot(bird.velocity.x, bird.velocity.y) - speed) < 0.001));
  assert.equal(game.activateAbility(), false);
  assert.equal(game.shots, 3);
});

test('a split shot remains active while any projectile is moving', () => {
  const { Game } = require('../dist/game-core.js');
  const game = new Game(Matter, { levelIndex: 4 });
  game.aim(145, 433); game.launch(); game.activateAbility();
  game.activeBirds.forEach(bird => Matter.Body.setVelocity(bird, { x: 0, y: 0 }));
  Matter.Body.setVelocity(game.activeBirds[2], { x: 3, y: 0 });
  assert.equal(game.activeProjectilesMoving(), true);
  Matter.Body.setVelocity(game.activeBirds[2], { x: 0, y: 0 });
  assert.equal(game.activeProjectilesMoving(), false);
});

test('TNT explosion defeats nearby pigs, chains once, and never double scores', () => {
  const { Game } = require('../dist/game-core.js');
  const game = new Game(Matter, { levelIndex: 5 });
  const first = game.blocks.find(body => body.label === 'tnt');
  const second = game.addObject({ type: 'tnt', material: 'tnt', x: first.position.x + 70, y: first.position.y, w: 42, h: 42 });
  const nearbyPig = game.targets[0];
  Matter.Body.setPosition(nearbyPig, { x: first.position.x + 50, y: first.position.y });
  assert.equal(game.explodeTnt(first), true);
  assert.equal(game.explodeTnt(first), false);
  game.removePending();
  assert.equal(game.exploded.has(first), true);
  assert.equal(game.exploded.has(second), true);
  assert.equal(game.targets.includes(nearbyPig), false);
  const score = game.score;
  game.explodeTnt(first); game.removePending();
  assert.equal(game.score, score);
  assert.ok(score >= 1500);
});

test('phase two levels stay stable and their deterministic solutions win', () => {
  const { Game, LEVELS, CONFIG } = require('../dist/game-core.js');
  for (let levelIndex = 3; levelIndex < 6; levelIndex++) {
    const game = new Game(Matter, { levelIndex });
    for (let frame = 0; frame < 300; frame++) game.step(1000 / 60);
    assert.equal(game.targets.length, game.targetCount, `level ${levelIndex + 1} must be stable`);
    assert.ok(Array.isArray(LEVELS[levelIndex].solution));
    for (const [x, y, abilityFrame = -1] of LEVELS[levelIndex].solution) {
      game.aim(x, y); assert.equal(game.launch(), true);
      for (let frame = 0; frame < 720 && game.phase === 'flying'; frame++) {
        if (frame === abilityFrame) game.activateAbility();
        game.step(1000 / 60);
      }
    }
    assert.equal(game.phase, 'won', `level ${levelIndex + 1} must be beatable`);
    assert.ok(game.score >= game.targetCount * 1000);
    assert.ok(game.targets.every(target => target.position.y < CONFIG.height + 60));
  }
});

test('phase three completes the nine-level campaign data', () => {
  const data = require('../dist/game-data.js');
  assert.equal(data.LEVELS.length, 9);
  assert.deepEqual(data.LEVELS[6].birds, ['blue', 'yellow', 'red', 'blue', 'red']);
  assert.deepEqual(data.LEVELS[7].birds, ['yellow', 'blue', 'red', 'yellow', 'blue']);
  assert.deepEqual(data.LEVELS[8].birds, ['red', 'yellow', 'blue', 'red', 'yellow', 'blue']);
  assert.deepEqual(data.LEVELS.slice(6).map(level => level.targets.length), [5, 5, 6]);
  assert.deepEqual(data.LEVELS.slice(6).map(level => level.objects.filter(object => object.material === 'tnt').length), [2, 2, 3]);
  assert.equal(new Set(data.LEVELS.map(level => level.id)).size, 9);
});

test('progress unlocks forward and keeps only better score and stars', () => {
  const { createProgress, recordWin } = require('../dist/progress.js');
  let progress = createProgress();
  progress = recordWin(progress, { levelIndex: 0, levelId: 'woodland-01', score: 3200, stars: 2, totalLevels: 9 });
  assert.equal(progress.unlockedLevel, 1);
  assert.deepEqual(progress.best['woodland-01'], { score: 3200, stars: 2 });
  progress = recordWin(progress, { levelIndex: 0, levelId: 'woodland-01', score: 2500, stars: 1, totalLevels: 9 });
  assert.deepEqual(progress.best['woodland-01'], { score: 3200, stars: 2 });
  progress = recordWin(progress, { levelIndex: 0, levelId: 'woodland-01', score: 4100, stars: 3, totalLevels: 9 });
  assert.deepEqual(progress.best['woodland-01'], { score: 4100, stars: 3 });
  assert.equal(progress.unlockedLevel, 1);
});

test('progress recovers from corrupt data and storage failures', () => {
  const { STORAGE_KEY, createProgress, getStorage, loadProgress, saveProgress, resetProgress } = require('../dist/progress.js');
  const values = new Map([[STORAGE_KEY, '{broken']]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  assert.deepEqual(loadProgress(storage), { progress: createProgress(), available: true });
  const progress = { version: 1, unlockedLevel: 4, best: { 'woodland-01': { score: 100, stars: 1 } } };
  assert.equal(saveProgress(progress, storage), true);
  assert.deepEqual(loadProgress(storage), { progress, available: true });
  assert.equal(resetProgress(storage), true);
  assert.equal(values.has(STORAGE_KEY), false);
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadProgress(broken), { progress: createProgress(), available: false });
  assert.equal(saveProgress(progress, broken), false);
  assert.equal(resetProgress(broken), false);
  const host = {}; Object.defineProperty(host, 'localStorage', { get() { throw new Error('SecurityError'); } });
  assert.equal(getStorage(host), null);
});

test('winning calculates one to three stars from unused birds', () => {
  const { Game } = require('../dist/game-core.js');
  const game = new Game(Matter);
  game.phase = 'won';
  game.shots = 0; assert.equal(game.calculateStars(), 1);
  game.shots = 1; assert.equal(game.calculateStars(), 2);
  game.shots = 2; assert.equal(game.calculateStars(), 3);
  game.phase = 'lost'; assert.equal(game.calculateStars(), 0);
});

test('level picker markup loads progress before the game and exposes accessible controls', () => {
  const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
  assert.ok(html.indexOf('progress.js') < html.indexOf('game-core.js'));
  assert.match(html, /id="level-select"/);
  assert.match(html, /id="level-grid"/);
  assert.match(html, /id="choose-level"/);
  assert.match(html, /id="reset-progress"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<dialog[^>]+id="level-select"/);
});

test('browser entry does not shadow the saved progress object', () => {
  const source = fs.readFileSync(path.join(__dirname, '../dist/game.js'), 'utf8');
  assert.doesNotMatch(source, /const progress = `第/);
  assert.match(source, /startTap\(event, performance\.now\(\)\)[\s\S]{0,120}setPointerCapture\(event\.pointerId\)/);
});

test('moving blue projectiles prevent the ten-second watchdog from advancing', () => {
  const { Game } = require('../dist/game-core.js');
  const game = new Game(Matter, { levelIndex: 4 });
  game.aim(145, 433); game.launch(); game.activateAbility();
  game.flightTime = 10001; game.quiet = 0;
  game.activeBirds.forEach((bird, index) => {
    Matter.Body.setPosition(bird, { x: 350 + index * 25, y: 250 });
    Matter.Body.setVelocity(bird, { x: 16 + index, y: 0 });
  });
  game.step(1000 / 60);
  assert.equal(game.phase, 'flying');
});

test('all nine levels stay stable for five seconds and have a real winning solution', () => {
  const { Game, LEVELS } = require('../dist/game-core.js');
  for (let levelIndex = 0; levelIndex < LEVELS.length; levelIndex++) {
    const game = new Game(Matter, { levelIndex });
    for (let frame = 0; frame < 300; frame++) game.step(1000 / 60);
    assert.equal(game.targets.length, game.targetCount, `level ${levelIndex + 1} moved or lost targets before launch`);
    assert.ok(LEVELS[levelIndex].solution.length > 0, `level ${levelIndex + 1} needs a deterministic solution`);
    for (const [x, y, abilityFrame = -1] of LEVELS[levelIndex].solution) {
      game.aim(x, y); assert.equal(game.launch(), true);
      for (let frame = 0; frame < 720 && game.phase === 'flying'; frame++) {
        if (frame === abilityFrame) game.activateAbility();
        game.step(1000 / 60);
      }
    }
    assert.equal(game.phase, 'won', `level ${levelIndex + 1} solution must win`);
  }
});
