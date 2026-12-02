/* 把多指触控状态独立出来，避免第二根手指误发射或滑动误触技能。 */
(function (root) {
  'use strict';
  class PointerTracker {
    constructor() { this.dragId = null; this.tap = null; }
    startDrag(pointerId) {
      if (this.dragId !== null) return false;
      this.dragId = pointerId; return true;
    }
    ownsDrag(pointerId) { return this.dragId === pointerId; }
    finishDrag(pointerId) {
      if (!this.ownsDrag(pointerId)) return false;
      this.dragId = null; return true;
    }
    cancelDrag(pointerId) {
      if (pointerId !== undefined && pointerId !== null && !this.ownsDrag(pointerId)) return false;
      const hadDrag = this.dragId !== null; this.dragId = null; return hadDrag;
    }
    startTap(event, now) {
      if (this.tap) return false;
      this.tap = { id: event.pointerId, x: event.clientX, y: event.clientY, started: now, moved: false };
      return true;
    }
    ownsTap(pointerId) { return Boolean(this.tap && this.tap.id === pointerId); }
    moveTap(event) {
      if (!this.tap || this.tap.id !== event.pointerId) return;
      if (Math.hypot(event.clientX - this.tap.x, event.clientY - this.tap.y) > 10) this.tap.moved = true;
    }
    finishTap(event, now) {
      if (!this.tap || this.tap.id !== event.pointerId) return false;
      const tap = this.tap; this.tap = null;
      const distance = Math.hypot(event.clientX - tap.x, event.clientY - tap.y);
      return !tap.moved && distance <= 10 && now - tap.started <= 300;
    }
    cancelTap(pointerId) {
      if (!this.tap || (pointerId !== undefined && pointerId !== null && this.tap.id !== pointerId)) return false;
      this.tap = null; return true;
    }
  }
  const api = { PointerTracker };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BirdGameInput = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
