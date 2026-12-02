/* 画面和操作在这里。物理与游戏规则在 game-core.js。 */
(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  if (!window.Matter || !window.BirdGame || !window.BirdProgress || !window.BirdGameInput) { $('status').textContent = '游戏文件没有加载完整，请保留 dist 文件夹中的全部文件。'; return; }
  const { Game, CONFIG: C, LEVELS, BIRD_TYPES, MATERIALS } = BirdGame;
  const { createProgress, getStorage, loadProgress, saveProgress, resetProgress, recordWin } = BirdProgress;
  const { PointerTracker } = BirdGameInput;
  const storage = getStorage(window);
  const loaded = storage ? loadProgress(storage) : { progress: createProgress(), available: false };
  let progress = loaded.progress, storageAvailable = loaded.available;
  const game = new Game(Matter);
  const pointers = new PointerTracker();
  let dragging = false, sound = false, audio, shownResult = false, last = 0, accumulator = 0;
  let lastScore = 0, lastPhase = 'ready', heardEffects = new WeakSet(), previousFocus = null;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sky = document.createElement('canvas'); sky.width = C.width; sky.height = C.height;
  const s = sky.getContext('2d');

  function ellipse(context, x, y, rx, ry, fill) {
    context.beginPath(); context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); context.fillStyle = fill; context.fill();
  }
  function path(context, points, fill, stroke, width = 1) {
    context.beginPath(); points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
    if (fill) { context.closePath(); context.fillStyle = fill; context.fill(); }
    if (stroke) { context.strokeStyle = stroke; context.lineWidth = width; context.lineCap = 'round'; context.lineJoin = 'round'; context.stroke(); }
  }
  function cloud(x, y, scale) {
    s.save(); s.translate(x, y); s.scale(scale, scale);
    [[0, 0, 45, 19], [-28, 0, 24, 18], [-11, -17, 25, 24], [18, -12, 31, 27], [44, 1, 24, 16]].forEach(a => ellipse(s, ...a, '#f2faf1'));
    s.restore();
  }
  function tree(x, y, scale) {
    s.save(); s.translate(x, y); s.scale(scale, scale);
    s.fillStyle = '#8e8d59'; s.fillRect(-5, -82, 10, 92);
    ellipse(s, 0, -110, 41, 64, '#74a77d'); ellipse(s, -16, -93, 34, 44, '#83b286');
    path(s, [[0, -30], [0, -132]], null, '#6a936d', 3);
    path(s, [[0, -65], [-20, -88]], null, '#6a936d', 3); s.restore();
  }
  function makeLandscape() {
    s.fillStyle = '#c9e6e8'; s.fillRect(0, 0, 1200, 660);
    ellipse(s, 1042, 135, 46, 46, '#f6efb9'); ellipse(s, 1042, 135, 61, 61, '#f9f0ba32');
    cloud(190, 140, 1.2); cloud(550, 100, .7); cloud(810, 180, 1.05); cloud(1120, 275, .65);
    path(s, [[0, 465], [120, 330], [210, 391], [345, 260], [465, 405], [620, 325], [800, 440], [980, 295], [1200, 460], [1200, 590], [0, 590]], '#acd0bf');
    path(s, [[267, 352], [345, 260], [413, 342], [365, 323], [345, 298], [319, 326]], '#d4e6d3');
    s.beginPath(); s.moveTo(0, 490); s.bezierCurveTo(240, 330, 430, 570, 700, 456); s.bezierCurveTo(930, 370, 1020, 406, 1200, 446); s.lineTo(1200, 600); s.lineTo(0, 600); s.fillStyle = '#97bf91'; s.fill();
    [50, 460, 680, 1130, 1175].forEach((x, i) => tree(x, 557, [.82, .68, .56, 1.1, .8][i]));
    s.beginPath(); s.moveTo(0, 548); s.bezierCurveTo(200, 520, 400, 557, 620, 539); s.bezierCurveTo(900, 500, 1030, 541, 1200, 532); s.lineTo(1200, 590); s.lineTo(0, 590); s.fillStyle = '#85ad6b'; s.fill();
    s.fillStyle = '#dfc28a'; s.fillRect(0, 575, 1200, 85); s.fillStyle = '#719b51'; s.fillRect(0, 570, 1200, 12); s.fillStyle = '#8db45c'; s.fillRect(0, 568, 1200, 5);
    for (let i = 0; i < 65; i++) ellipse(s, (i * 83 + 19) % 1200, 595 + (i * 31) % 61, 2 + i % 3, 1.5, '#c8a76b');
    for (const x of [35, 85, 330, 490, 650, 1120, 1160]) {
      path(s, [[x - 7, 570], [x - 10, 554], [x, 565], [x + 3, 550], [x + 7, 568]], null, '#658c49', 3);
    }
    ellipse(s, 228, 576, 66, 9, '#5a733f33');
    ellipse(s, 938, 576, 169, 8, '#5a733f22');
  }
  makeLandscape();

  function bird(x, y, r, type = 'red', angle = 0, faded = false) {
    const colors = { red: ['#d84a3e','#b32e30'], yellow: ['#e9b93f','#d28d2d'], blue: ['#4f9fca','#2f749f'] };
    const [bodyColor, crestColor] = colors[type] || colors.red;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.globalAlpha = faded ? .45 : 1;
    path(ctx, [[-r + 3, 5], [-r - 15, -3], [-r - 13, 10], [-r + 2, 13]], '#573d35');
    path(ctx, [[-5, -r + 4], [-12, -r - 10], [-1, -r - 6], [5, -r - 13], [10, -r + 5]], crestColor);
    ellipse(ctx, 0, 0, r, r * .95, bodyColor);
    ellipse(ctx, 2, r * .5, r * .67, r * .42, '#f7d5aa');
    ellipse(ctx, 7, -5, r * .34, r * .36, '#fffbed'); ellipse(ctx, 18, -5, r * .24, r * .31, '#fffbed');
    ellipse(ctx, 11, -4, 2.7, 4, '#303932'); ellipse(ctx, 20, -4, 2.4, 3.5, '#303932');
    path(ctx, [[5, -14], [14, -11]], null, '#50392f', 3.5); path(ctx, [[17, -11], [23, -14]], null, '#50392f', 3);
    path(ctx, [[14, 3], [r + 12, 7], [15, 13]], '#eab348', '#be8031', 1);
    ctx.restore();
  }
  function pig(body) {
    ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(body.angle);
    ellipse(ctx, -13, -21, 8, 10, '#6b9c50'); ellipse(ctx, 12, -21, 8, 10, '#6b9c50');
    ellipse(ctx, -13, -22, 3, 5, '#acc575'); ellipse(ctx, 12, -22, 3, 5, '#acc575');
    ellipse(ctx, 0, 0, 25, 24, '#90b95c'); ellipse(ctx, -7, -6, 7, 8, '#fffce9'); ellipse(ctx, 11, -6, 7, 8, '#fffce9');
    ellipse(ctx, -5, -5, 2.4, 3.3, '#344932'); ellipse(ctx, 9, -5, 2.4, 3.3, '#344932');
    ellipse(ctx, 2, 8, 14, 10, '#b9d67b'); ellipse(ctx, -3, 8, 2.5, 3.5, '#6c954a'); ellipse(ctx, 7, 8, 2.5, 3.5, '#6c954a');
    ctx.restore();
  }
  function block(body) {
    const { w, h } = body.plugin;
    const material = body.plugin.material || 'wood';
    const palette = {
      glass: ['#78bdc6aa','#d9f2efcc','#4d9ea8'], wood: ['#b4763e','#dcaa63','#8c592f'],
      stone: ['#6f7b78','#a7b0ac','#53615e'], tnt: ['#9d302d','#d95a49','#6e2525']
    }[material];
    ctx.save(); ctx.translate(body.position.x, body.position.y); ctx.rotate(body.angle);
    ctx.fillStyle = palette[0]; ctx.strokeStyle = palette[2]; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = palette[1]; ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    ctx.strokeStyle = palette[2]; ctx.lineWidth = 1.5;
    if (h > w) { path(ctx, [[-3, -h / 2 + 9], [-3, h / 2 - 9]], null, '#bd8548', 1); ellipse(ctx, 2, 15, 3, 7, '#c28b4c'); }
    else { path(ctx, [[-w / 2 + 10, 0], [w / 2 - 10, 0]], null, '#bd8548', 1); ellipse(ctx, 20, 0, 7, 3, '#c28b4c'); }
    if (body.plugin.hp < body.plugin.maxHp) path(ctx, [[-w*.25,-h*.28],[0,0],[-w*.12,h*.3],[w*.24,h*.4]], null, palette[2], 2);
    if (material === 'tnt') { ctx.fillStyle = '#fff4d2'; ctx.font = 'bold 15px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TNT', 0, 1); }
    ctx.restore();
  }
  function sling(front) {
    if (!front) path(ctx, [[228, 564], [228, 461], [210, 412], [208, 394]], null, '#74462c', 17);
    else path(ctx, [[228, 563], [229, 464], [250, 419], [251, 393]], null, '#9a6234', 17);
    if (front) path(ctx, [[233, 551], [234, 466], [253, 420]], null, '#bc8a4c', 4);
  }
  function band(x) {
    const p = game.phase === 'ready' ? game.bird.position : C.anchor;
    path(ctx, [[x, 402], [p.x - 5, p.y + 6]], null, '#594237', 7);
  }
  function trajectory() {
    if (game.phase !== 'ready') return;
    const p = game.bird.position, dx = C.anchor.x - p.x, dy = C.anchor.y - p.y;
    if (Math.hypot(dx, dy) < C.minDrag) return;
    // 与引擎一致：每步先应用空气阻力和重力，再移动。
    let x = p.x, y = p.y, vx = dx * C.power, vy = dy * C.power;
    for (let i = 0; i < 80; i++) {
      vx *= .9985; vy = vy * .9985 + C.gravity * (1000 / 60) ** 2 * .001; x += vx; y += vy;
      if (y > C.ground - 22) break;
      if (i % 4 === 0) ellipse(ctx, x, y, 3.5, 3.5, `rgba(255,255,244,${.9 - i / 100})`);
    }
  }
  function render() {
    ctx.save();
    const blast = game.effects.find(e => e.kind === 'explosion' && game.time - e.time < 350);
    if (blast && !reduceMotion) {
      const strength = 1 - (game.time - blast.time) / 350;
      ctx.translate(Math.sin(game.time * .09) * 7 * strength, Math.cos(game.time * .11) * 5 * strength);
    }
    ctx.drawImage(sky, 0, 0);
    game.trail.forEach((p, i) => ellipse(ctx, p.x, p.y, 2.3, 2.3, `rgba(255,255,244,${.15 + i / game.trail.length * .5})`));
    trajectory(); sling(false); band(208);
    for (const b of game.blocks) block(b);
    for (const p of game.targets) pig(p);
    game.remainingBirdTypes.forEach((type, i) => bird(87 + i * 55, 548, 20, type));
    for (const b of game.birds) if (b.position.x > -70 && b.position.x < 1300 && b.position.y < 720) bird(b.position.x, b.position.y, b.plugin.radius || 25, b.plugin.birdType, b.angle);
    band(251); sling(true);
    for (const e of game.effects) {
      const age = (game.time - e.time) / 1100;
      ctx.save(); ctx.globalAlpha = 1 - age;
      const colors = { pig: '#9cba56', glass: '#a9e5e8', wood: '#d99d50', stone: '#85918e', tnt: '#ef6b43', explosion: '#f19a32', ability: '#f5d75f', crack: '#735d4c' };
      if (e.kind === 'explosion') {
        ctx.strokeStyle = '#f3a53e'; ctx.lineWidth = 8 * (1 - age); ctx.beginPath(); ctx.arc(e.x, e.y, age * 140, 0, Math.PI * 2); ctx.stroke();
      }
      for (let i = 0; i < (e.kind === 'explosion' ? 18 : 9); i++) {
        const a = i * Math.PI * 2 / 9, distance = age * 65;
        ellipse(ctx, e.x + Math.cos(a) * distance, e.y + Math.sin(a) * distance + age * age * 40, 3 * (1 - age), 3 * (1 - age), colors[e.kind] || '#d99d50');
      }
      if (e.points) { ctx.fillStyle = '#32573b'; ctx.font = 'bold 23px system-ui'; ctx.textAlign = 'center'; ctx.fillText(`+${e.points}`, e.x, e.y - 30 - age * 45); }
      ctx.restore();
    }
    ctx.restore();
  }
  function beep(frequency, duration = .12) {
    if (!sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), gain = audio.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(frequency, audio.currentTime); o.frequency.exponentialRampToValueAtTime(frequency * .5, audio.currentTime + duration);
      gain.gain.setValueAtTime(.05, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
      o.connect(gain); gain.connect(audio.destination); o.start(); o.stop(audio.currentTime + duration);
    } catch { sound = false; $('sound').textContent = '声音：关'; $('sound').setAttribute('aria-pressed', 'false'); }
  }
  function starsText(stars) { return `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`; }
  function renderLevelGrid() {
    $('level-grid').innerHTML = LEVELS.map((level, index) => {
      const unlocked = index <= progress.unlockedLevel;
      const best = progress.best[level.id] || { score: 0, stars: 0 };
      return `<button class="level-card${unlocked ? '' : ' locked'}" type="button" data-level="${index}" ${unlocked ? '' : 'disabled'} aria-label="第 ${index + 1} 关，${level.name}${unlocked ? `，${best.stars} 星，最高 ${best.score} 分` : '，尚未解锁'}">
        <span class="level-number">${String(index + 1).padStart(2, '0')}</span><strong>${level.name}</strong>
        <span class="level-stars" aria-hidden="true">${unlocked ? starsText(best.stars) : '🔒'}</span><small>${best.score ? `最高 ${best.score.toLocaleString('zh-CN')} 分` : unlocked ? '等待挑战' : '通过上一关解锁'}</small>
      </button>`;
    }).join('');
  }
  function showLevelSelect() {
    previousFocus = document.activeElement; renderLevelGrid(); if (!$('level-select').open) $('level-select').showModal();
    const first = $('level-grid').querySelector('button:not(:disabled)'); if (first) first.focus({ preventScroll: true });
  }
  function hideLevelSelect() {
    if ($('level-select').open) $('level-select').close();
    (previousFocus && document.contains(previousFocus) ? previousFocus : canvas).focus({ preventScroll: true });
  }
  function persistProgress() {
    if (!saveProgress(progress, storage)) storageAvailable = false;
  }
  function updateUI() {
    const levelLabel = `第 ${game.levelIndex + 1} / ${LEVELS.length} 关`;
    $('level-progress').textContent = levelLabel;
    $('level-name').textContent = game.level.name;
    $('level-stamp').textContent = `${levelLabel} · ${game.level.name}`;
    document.title = `Angry Birds · ${levelLabel}`;
    $('score').textContent = game.score.toLocaleString('zh-CN');
    const birdName = BIRD_TYPES[game.currentBirdType]?.name || '';
    $('birds').textContent = `${game.phase === 'ready' || game.phase === 'flying' ? `当前 ${birdName} · ` : ''}剩余 ${game.shots} / ${game.totalShots}`;
    const queue = (game.phase === 'ready' ? [game.currentBirdType, ...game.remainingBirdTypes] : game.remainingBirdTypes);
    $('bird-queue').innerHTML = queue.map(type => `<span class="queue-dot" style="background:${BIRD_TYPES[type].color}" title="${BIRD_TYPES[type].name}"></span>`).join('');
    $('bird-queue').setAttribute('aria-label', `小鸟队列：${queue.map(type => BIRD_TYPES[type].name).join('、') || '空'}`);
    $('targets').textContent = `目标 ${game.targetCount - game.targets.length} / ${game.targetCount}`;
    $('aim-hint').style.opacity = game.shots === game.totalShots && game.phase === 'ready' && !dragging ? '1' : '0';
    if (game.score > lastScore) beep(460);
    for (const effect of game.effects) if (!heardEffects.has(effect)) {
      if (effect.kind === 'explosion') beep(110, .35);
      else if (effect.kind === 'glass') beep(760, .1);
      else if (effect.kind === 'ability') beep(game.currentBirdType === 'blue' ? 920 : 720, .16);
      heardEffects.add(effect);
    }
    lastScore = game.score;
    if (game.phase !== lastPhase) {
      if (game.phase === 'flying') $('status').textContent = BIRD_TYPES[game.currentBirdType].ability ? '小鸟出发！轻点画面或按空格使用技能。' : '小鸟出发！等它落稳，下一只就会准备好。';
      else if (game.phase === 'ready') $('status').textContent = `再来一次！还有 ${game.targets.length} 个目标。试着调整拉伸角度。`;
      lastPhase = game.phase;
    }
    if ((game.phase === 'won' || game.phase === 'lost') && !shownResult) {
      dragging = false; shownResult = true;
      const won = game.phase === 'won';
      const complete = won && !game.hasNextLevel;
      const stars = game.calculateStars();
      if (won) { progress = recordWin(progress, { levelIndex: game.levelIndex, levelId: game.level.id, score: game.score, stars, totalLevels: LEVELS.length }); persistProgress(); }
      $('result-stars').textContent = won ? starsText(stars) : '再试一次';
      $('result-title').textContent = complete ? '恭喜，全部通关！' : won ? `第 ${game.levelIndex + 1} 关通过！` : '就差一点点！';
      const points = `本关 ${game.score.toLocaleString('zh-CN')} 分`;
      $('result-description').textContent = complete ? `${points}。九个关卡全部完成，所有关卡都可以重新挑战！` : won ? `${points}，获得 ${stars} 星。下一关：${LEVELS[game.levelIndex + 1].name}。` : `${points}。往左后方拉，试试不同的高度。`;
      $('play-again').textContent = complete ? '查看全部关卡' : won ? '下一关 →' : '重试本关';
      $('status').textContent = complete ? '九关全部通关！可以从关卡选择中刷新最高分。' : won ? `过关啦，获得 ${stars} 星！` : '这一关结束了，点击“重试本关”再挑战。';
      if (won && !storageAvailable) $('status').textContent += ' 浏览器未保存本次进度，刷新后会消失。';
      $('result').hidden = false; $('play-again').focus({ preventScroll: true });
      if (won) beep(880, .4);
    }
  }
  function prepareLevel() {
    dragging = false; shownResult = false; lastScore = 0; lastPhase = 'ready';
    last = 0; accumulator = 0; heardEffects = new WeakSet(); pointers.cancelDrag(); pointers.cancelTap();
    $('result').hidden = true;
    $('status').textContent = `第 ${game.levelIndex + 1} 关：${game.level.tutorial}`;
    if (!$('level-select').open) canvas.focus({ preventScroll: true }); updateUI(); render();
  }
  function restart() { game.reset(); prepareLevel(); }
  function continueGame() {
    if (game.phase === 'won') {
      if (!game.nextLevel()) { $('result').hidden = true; showLevelSelect(); return; }
    } else if (game.phase === 'lost') game.reset();
    else return;
    prepareLevel();
  }
  function position(event) {
    const r = canvas.getBoundingClientRect();
    return { x: (event.clientX - r.left) * C.width / r.width, y: (event.clientY - r.top) * C.height / r.height };
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (game.phase === 'flying') {
      if (pointers.startTap(event, performance.now())) canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (game.phase !== 'ready') return;
    const p = position(event);
    if (Math.hypot(p.x - game.bird.position.x, p.y - game.bird.position.y) > 80) return;
    if (!pointers.startDrag(event.pointerId)) return;
    event.preventDefault(); canvas.focus({ preventScroll: true }); dragging = true;
    canvas.setPointerCapture(event.pointerId); game.aim(p.x, p.y);
  });
  canvas.addEventListener('pointermove', event => {
    pointers.moveTap(event);
    if (dragging && pointers.ownsDrag(event.pointerId)) { const p = position(event); game.aim(p.x, p.y); }
  });
  canvas.addEventListener('pointerup', event => {
    const ownedTap = pointers.ownsTap(event.pointerId);
    const shortTap = pointers.finishTap(event, performance.now());
    if (ownedTap) {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if (shortTap && game.activateAbility()) beep(720, .16);
      return;
    }
    if (!dragging || !pointers.ownsDrag(event.pointerId)) return;
    const p = position(event); game.aim(p.x, p.y); dragging = false;
    pointers.finishDrag(event.pointerId);
    if (game.launch()) beep(340, .2);
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  });
  const cancel = event => {
    const pointerId = event && Number.isInteger(event.pointerId) ? event.pointerId : undefined;
    pointers.cancelTap(pointerId);
    if (dragging && (pointerId === undefined || pointers.ownsDrag(pointerId))) {
      pointers.cancelDrag(pointerId); dragging = false; game.aim(C.anchor.x, C.anchor.y);
    }
  };
  canvas.addEventListener('pointercancel', cancel); canvas.addEventListener('lostpointercapture', cancel); window.addEventListener('blur', cancel);
  canvas.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'r') { event.preventDefault(); restart(); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) return;
    event.preventDefault();
    if (game.phase === 'flying' && event.key === ' ') { if (game.activateAbility()) beep(720, .16); return; }
    if (game.phase !== 'ready') return;
    if (event.key === ' ') { if (game.launch()) beep(340, .2); return; }
    const p = game.bird.position;
    const delta = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[event.key];
    game.aim(p.x + delta[0], p.y + delta[1]); $('aim-hint').style.opacity = '0';
  });
  $('restart').addEventListener('click', restart); $('play-again').addEventListener('click', continueGame);
  $('choose-level').addEventListener('click', showLevelSelect);
  $('close-level-select').addEventListener('click', hideLevelSelect);
  $('level-grid').addEventListener('click', event => {
    const button = event.target.closest('[data-level]'); if (!button || button.disabled) return;
    const index = Number(button.dataset.level); if (index > progress.unlockedLevel || !game.loadLevel(index)) return;
    hideLevelSelect(); prepareLevel();
  });
  $('reset-progress').addEventListener('click', () => {
    if (!window.confirm('确定要清除所有解锁关卡、最高分和星级吗？')) return;
    progress = createProgress(); storageAvailable = resetProgress(storage); game.loadLevel(0);
    renderLevelGrid(); prepareLevel();
    $('status').textContent = storageAvailable ? '进度已重置，现在从第一关重新开始。' : '进度已在本次游戏中重置，但浏览器存储不可用。';
  });
  $('sound').addEventListener('click', () => { sound = !sound; $('sound').textContent = `声音：${sound ? '开' : '关'}`; $('sound').setAttribute('aria-pressed', String(sound)); if (sound) beep(600); });
  $('help').addEventListener('click', () => { const open = $('instructions').hidden; $('instructions').hidden = !open; $('help').setAttribute('aria-expanded', String(open)); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && $('level-select').open) { event.preventDefault(); hideLevelSelect(); } });
  document.addEventListener('visibilitychange', () => { last = 0; accumulator = 0; cancel(); });
  function frame(timestamp) {
    if ($('level-select').open) { last = timestamp; render(); updateUI(); requestAnimationFrame(frame); return; }
    if (!last) last = timestamp;
    accumulator += Math.min(timestamp - last, 50); last = timestamp;
    while (accumulator >= 1000 / 60) { game.step(1000 / 60); accumulator -= 1000 / 60; }
    render(); updateUI(); requestAnimationFrame(frame);
  }
  prepareLevel(); showLevelSelect(); requestAnimationFrame(frame);
})();
