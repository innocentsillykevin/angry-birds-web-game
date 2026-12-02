/* 游戏规则和物理模拟。浏览器和自动测试共用这一个文件。 */
(function (root) {
  'use strict';

  const data = typeof module !== 'undefined' && module.exports ? require('./game-data.js') : root.BirdGameData;
  const { BIRD_TYPES, MATERIALS, LEVELS } = data;
  const CONFIG = { gravity: 1, power: 0.19, minDrag: 28, maxDrag: 88, anchor: { x: 228, y: 405 }, width: 1200, height: 660, ground: 570 };

  class Game {
    constructor(Matter, options = {}) {
      this.M = Matter;
      this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, options.levelIndex || 0));
      this.reset();
    }
    get level() { return LEVELS[this.levelIndex]; }
    get hasNextLevel() { return this.levelIndex < LEVELS.length - 1; }
    get remainingBirdTypes() {
      const index = this.totalShots - this.shots;
      return this.level.birds.slice(index + (this.phase === 'ready' ? 1 : 0));
    }
    loadLevel(index) {
      if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) return false;
      this.levelIndex = index; this.reset(); return true;
    }
    nextLevel() {
      if (this.phase !== 'won' || !this.hasNextLevel) return false;
      this.levelIndex++; this.reset(); return true;
    }
    restartCampaign() { this.levelIndex = 0; this.reset(); }
    calculateStars() {
      if (this.phase !== 'won') return 0;
      if (this.shots >= 2) return 3;
      if (this.shots >= 1) return 2;
      return 1;
    }
    reset() {
      const M = this.M;
      if (this.engine) { M.Events.off(this.engine); M.Engine.clear(this.engine); }
      this.engine = M.Engine.create({ enableSleeping: true });
      this.engine.gravity.y = CONFIG.gravity;
      this.totalShots = this.level.birds.length;
      this.targetCount = this.level.targets.length;
      this.phase = 'ready'; this.shots = this.totalShots; this.score = 0;
      this.time = 0; this.flightTime = 0; this.quiet = 0; this.abilityUsed = false;
      this.effects = []; this.trail = []; this.pending = new Set(); this.destroyed = new Set(); this.exploded = new Set();
      this.blocks = []; this.targets = []; this.birds = []; this.activeBirds = [];
      const ground = M.Bodies.rectangle(600, 610, 2600, 80, { isStatic: true, label: 'ground', friction: 0.8 });
      M.Composite.add(this.engine.world, ground);
      for (const object of this.level.objects) this.addObject(object);
      for (const [x, y] of this.level.targets) {
        const pig = M.Bodies.circle(x, y, 24, { label: 'pig', density: 0.0012, friction: 0.7, restitution: 0.05 });
        this.targets.push(pig); M.Composite.add(this.engine.world, pig);
      }
      for (let i = 0; i < 100; i++) M.Engine.update(this.engine, 1000 / 60);
      this.spawnBird();
      M.Events.on(this.engine, 'collisionStart', event => this.handleCollisions(event));
    }
    addObject(object) {
      const M = this.M, material = MATERIALS[object.material];
      const body = M.Bodies.rectangle(object.x, object.y, object.w, object.h, {
        label: object.material, density: material.density, friction: material.friction,
        restitution: material.restitution, chamfer: { radius: 2 }
      });
      body.plugin = { w: object.w, h: object.h, material: object.material, hp: material.hp, maxHp: material.hp, objectType: object.type };
      this.blocks.push(body); M.Composite.add(this.engine.world, body); return body;
    }
    createBirdBody(typeName, x, y, radius = BIRD_TYPES[typeName].radius) {
      const M = this.M, type = BIRD_TYPES[typeName];
      const body = M.Bodies.circle(x, y, radius, {
        label: `bird:${typeName}`, density: type.density, restitution: 0.28, friction: 0.6, frictionAir: 0.0015
      });
      body.plugin = { birdType: typeName, radius };
      return body;
    }
    spawnBird() {
      const M = this.M;
      const queueIndex = this.totalShots - this.shots;
      this.currentBirdType = this.level.birds[queueIndex];
      this.bird = this.createBirdBody(this.currentBirdType, CONFIG.anchor.x, CONFIG.anchor.y);
      M.Body.setStatic(this.bird, true);
      this.birds.push(this.bird); this.activeBirds = [this.bird]; M.Composite.add(this.engine.world, this.bird);
      this.trail = []; this.phase = 'ready'; this.flightTime = 0; this.quiet = 0; this.abilityUsed = false;
    }
    aim(x, y) {
      if (this.phase !== 'ready') return;
      let dx = x - CONFIG.anchor.x, dy = y - CONFIG.anchor.y;
      const scale = Math.min(1, CONFIG.maxDrag / (Math.hypot(dx, dy) || 1));
      this.M.Body.setPosition(this.bird, { x: CONFIG.anchor.x + dx * scale, y: CONFIG.anchor.y + dy * scale });
    }
    launch() {
      if (this.phase !== 'ready') return false;
      const dx = CONFIG.anchor.x - this.bird.position.x, dy = CONFIG.anchor.y - this.bird.position.y;
      if (Math.hypot(dx, dy) < CONFIG.minDrag) { this.aim(CONFIG.anchor.x, CONFIG.anchor.y); return false; }
      this.M.Body.setStatic(this.bird, false);
      this.M.Body.setVelocity(this.bird, { x: dx * CONFIG.power, y: dy * CONFIG.power });
      this.M.Sleeping.set(this.bird, false);
      this.shots--; this.phase = 'flying'; this.flightTime = 0; return true;
    }
    activateAbility() {
      if (this.phase !== 'flying' || this.abilityUsed) return false;
      const ability = BIRD_TYPES[this.currentBirdType].ability;
      if (!ability) return false;
      if (ability === 'boost') this.M.Body.setVelocity(this.bird, { x: this.bird.velocity.x * 1.8, y: this.bird.velocity.y * 1.8 });
      if (ability === 'split') {
        const M = this.M, original = this.bird;
        const speed = Math.hypot(original.velocity.x, original.velocity.y);
        const baseAngle = Math.atan2(original.velocity.y, original.velocity.x);
        const clones = [-Math.PI / 15, 0, Math.PI / 15].map(offset => {
          const clone = this.createBirdBody('blue', original.position.x, original.position.y, 14);
          M.Body.setVelocity(clone, { x: Math.cos(baseAngle + offset) * speed, y: Math.sin(baseAngle + offset) * speed });
          M.Composite.add(this.engine.world, clone); return clone;
        });
        M.Composite.remove(this.engine.world, original);
        this.birds = this.birds.filter(body => body !== original).concat(clones);
        this.activeBirds = clones; this.bird = clones[1];
      }
      this.abilityUsed = true;
      this.effects.push({ x: this.bird.position.x, y: this.bird.position.y, time: this.time, kind: 'ability', points: 0 });
      return true;
    }
    activeProjectilesMoving() {
      const out = body => body.position.x < -80 || body.position.x > 1350 || body.position.y > 720;
      return this.activeBirds.some(body => !out(body) && body.speed > 0.45);
    }
    damageBody(body, relativeSpeed, source) {
      if (!body || !body.plugin || !MATERIALS[body.plugin.material] || this.destroyed.has(body) || this.pending.has(body)) return false;
      const material = MATERIALS[body.plugin.material];
      const birdType = source && source.plugin && source.plugin.birdType;
      const multiplier = birdType ? BIRD_TYPES[birdType].multipliers[body.plugin.material] : 1;
      const impact = relativeSpeed * (multiplier || 1);
      if (impact < material.threshold) return false;
      body.plugin.hp -= Math.max(1, Math.floor(impact / material.threshold));
      if (body.plugin.hp <= 0) { this.pending.add(body); return true; }
      this.effects.push({ x: body.position.x, y: body.position.y, time: this.time, kind: 'crack', points: 0 });
      return false;
    }
    applyExplosionDamage(body, amount) {
      if (!body || !body.plugin || !MATERIALS[body.plugin.material] || this.destroyed.has(body) || this.pending.has(body)) return;
      body.plugin.hp -= amount;
      if (body.plugin.hp <= 0) this.pending.add(body);
      else this.effects.push({ x: body.position.x, y: body.position.y, time: this.time, kind: 'crack', points: 0 });
    }
    explodeTnt(body) {
      if (!body || body.label !== 'tnt' || this.exploded.has(body) || this.destroyed.has(body)) return false;
      const M = this.M, center = body.position;
      this.exploded.add(body); this.pending.add(body);
      this.effects.push({ x: center.x, y: center.y, time: this.time, kind: 'explosion', points: 0 });
      for (const other of [...this.blocks]) {
        if (other === body || this.destroyed.has(other)) continue;
        const distance = Math.hypot(other.position.x - center.x, other.position.y - center.y);
        if (distance <= 140) {
          if (other.label === 'tnt') this.explodeTnt(other);
          else this.applyExplosionDamage(other, 2);
        }
      }
      for (const pig of this.targets) if (Math.hypot(pig.position.x - center.x, pig.position.y - center.y) <= 95) this.pending.add(pig);
      for (const other of [...this.blocks, ...this.targets, ...this.activeBirds]) {
        if (other === body || other.isStatic) continue;
        const dx = other.position.x - center.x, dy = other.position.y - center.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance > 140) continue;
        const falloff = 1 - distance / 140;
        M.Body.applyForce(other, other.position, { x: dx / distance * 0.02 * other.mass * falloff, y: dy / distance * 0.02 * other.mass * falloff });
      }
      return true;
    }
    handleCollisions(event) {
      if (this.phase !== 'flying') return;
      for (const { bodyA: a, bodyB: b } of event.pairs) {
        const speed = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
        for (const [body, other] of [[a, b], [b, a]]) {
          if (body.label === 'pig' && speed > 1.7 && other.label !== 'pig') this.pending.add(body);
          if (body.plugin && body.plugin.material && other.label !== 'ground') this.damageBody(body, speed, other);
        }
      }
    }
    removePending() {
      const M = this.M;
      for (const body of this.pending) {
        if (this.destroyed.has(body)) continue;
        if (body.label === 'tnt' && !this.exploded.has(body)) this.explodeTnt(body);
        this.destroyed.add(body);
        const pig = body.label === 'pig';
        const points = pig ? 1000 : MATERIALS[body.plugin.material].score;
        this.effects.push({ x: body.position.x, y: body.position.y, time: this.time, kind: pig ? 'pig' : body.plugin.material, pig, points });
        this.score += points;
        M.Composite.remove(this.engine.world, body);
        this.targets = this.targets.filter(item => item !== body);
        this.blocks = this.blocks.filter(item => item !== body);
      }
      this.pending.clear();
    }
    step(delta) {
      const M = this.M;
      this.time += delta; M.Engine.update(this.engine, delta);
      this.effects = this.effects.filter(effect => this.time - effect.time < 1100);
      this.removePending();
      if (this.phase !== 'flying') return;
      this.flightTime += delta;
      if (this.trail.length === 0 || Math.hypot(this.bird.position.x - this.trail.at(-1).x, this.bird.position.y - this.trail.at(-1).y) > 17) {
        this.trail.push({ ...this.bird.position }); if (this.trail.length > 90) this.trail.shift();
      }
      for (const pig of this.targets) if (pig.position.y > 700 || pig.position.x > 1280 || pig.position.x < -80) this.pending.add(pig);
      if (!this.targets.length) { this.score += this.shots * 500; this.phase = 'won'; return; }
      const moving = [...this.targets, ...this.blocks].some(body => body.speed > 0.45) || this.activeProjectilesMoving();
      this.quiet = moving ? 0 : this.quiet + delta;
      if ((this.flightTime > 1600 && this.quiet > 650) || (this.flightTime > 10000 && !this.activeProjectilesMoving())) {
        if (this.shots > 0) this.spawnBird(); else this.phase = 'lost';
      }
    }
  }

  const api = { Game, CONFIG, LEVELS, BIRD_TYPES, MATERIALS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BirdGame = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
