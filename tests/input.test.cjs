const test = require('node:test');
const assert = require('node:assert/strict');

test('pointer tracker ignores unrelated fingers while dragging', () => {
  const { PointerTracker } = require('../dist/game-input.js');
  const tracker = new PointerTracker();
  assert.equal(tracker.startDrag(11), true);
  assert.equal(tracker.finishDrag(22), false);
  assert.equal(tracker.ownsDrag(11), true);
  assert.equal(tracker.finishDrag(11), true);
  assert.equal(tracker.ownsDrag(11), false);
});

test('ability tap validates owner, duration, and release displacement', () => {
  const { PointerTracker } = require('../dist/game-input.js');
  const tracker = new PointerTracker();
  tracker.startTap({ pointerId: 4, clientX: 20, clientY: 30 }, 1000);
  assert.equal(tracker.ownsTap(4), true);
  assert.equal(tracker.finishTap({ pointerId: 8, clientX: 20, clientY: 30 }, 1100), false);
  assert.equal(tracker.finishTap({ pointerId: 4, clientX: 120, clientY: 30 }, 1100), false);
  tracker.startTap({ pointerId: 4, clientX: 20, clientY: 30 }, 1000);
  assert.equal(tracker.finishTap({ pointerId: 4, clientX: 25, clientY: 35 }, 1301), false);
  tracker.startTap({ pointerId: 4, clientX: 20, clientY: 30 }, 1000);
  assert.equal(tracker.finishTap({ pointerId: 4, clientX: 25, clientY: 35 }, 1299), true);
  assert.equal(tracker.ownsTap(4), false);
});
