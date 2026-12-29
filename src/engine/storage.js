import { STORAGE_KEYS } from '../config.js';

let memoryFallbackHighScore = 0;

/**
 * Reads persisted high score safely from localStorage with in-memory fallback.
 * @returns {number}
 */
export function getHighScore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.HIGH_SCORE);
    if (raw === null) return memoryFallbackHighScore;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      memoryFallbackHighScore = Math.max(memoryFallbackHighScore, parsed);
      return memoryFallbackHighScore;
    }
  } catch {
    // Storage unavailable (private mode / quota / security policy)
  }
  return memoryFallbackHighScore;
}

/**
 * Persists a new high score if it beats the existing record.
 * @param {number} score
 * @returns {number} The resulting high score
 */
export function updateHighScore(score) {
  const sanitized = Math.max(0, Math.floor(Number(score) || 0));
  const current = getHighScore();
  if (sanitized <= current) return current;

  memoryFallbackHighScore = sanitized;
  try {
    window.localStorage.setItem(STORAGE_KEYS.HIGH_SCORE, String(sanitized));
  } catch {
    // Keep in-memory fallback silently
  }
  return sanitized;
}
