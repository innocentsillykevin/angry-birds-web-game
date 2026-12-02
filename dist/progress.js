/* 浏览器进度存档。所有函数都可注入 storage，方便测试和离线使用。 */
(function (root) {
  'use strict';
  const STORAGE_KEY = 'angry-birds-progress-v1';
  const createProgress = () => ({ version: 1, unlockedLevel: 0, best: {} });
  function getStorage(host) { try { return host.localStorage; } catch { return null; } }
  const validBest = best => best && typeof best === 'object' && !Array.isArray(best);
  function sanitizeProgress(value) {
    if (!value || value.version !== 1 || !Number.isInteger(value.unlockedLevel) || value.unlockedLevel < 0 || !validBest(value.best)) return createProgress();
    const best = {};
    for (const [id, result] of Object.entries(value.best)) {
      if (!result || !Number.isFinite(result.score) || !Number.isInteger(result.stars)) continue;
      best[id] = { score: Math.max(0, result.score), stars: Math.max(0, Math.min(3, result.stars)) };
    }
    return { version: 1, unlockedLevel: value.unlockedLevel, best };
  }
  function loadProgress(storage) {
    try {
      const raw = storage && storage.getItem(STORAGE_KEY);
      if (!raw) return { progress: createProgress(), available: true };
      try { return { progress: sanitizeProgress(JSON.parse(raw)), available: true }; }
      catch { return { progress: createProgress(), available: true }; }
    } catch { return { progress: createProgress(), available: false }; }
  }
  function saveProgress(progress, storage) {
    try { storage.setItem(STORAGE_KEY, JSON.stringify(sanitizeProgress(progress))); return true; }
    catch { return false; }
  }
  function resetProgress(storage) {
    try { storage.removeItem(STORAGE_KEY); return true; }
    catch { return false; }
  }
  function recordWin(progress, { levelIndex, levelId, score, stars, totalLevels }) {
    const next = sanitizeProgress(progress);
    const previous = next.best[levelId] || { score: 0, stars: 0 };
    next.best[levelId] = { score: Math.max(previous.score, score), stars: Math.max(previous.stars, stars) };
    next.unlockedLevel = Math.max(next.unlockedLevel, Math.min(totalLevels - 1, levelIndex + 1));
    return next;
  }
  const api = { STORAGE_KEY, createProgress, getStorage, sanitizeProgress, loadProgress, saveProgress, resetProgress, recordWin };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BirdProgress = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
