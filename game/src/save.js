// save.js — localStorage records: best combo, match wins/losses, best
// damage in a round. All access is guarded: headless or file:// contexts
// may throw, and the game must never crash over a save.

const KEY = 'kettle-fist-save-v1';

export function loadSave() {
  const fallback = { bestCombo: 0, wins: 0, losses: 0, bestDamage: 0, matchesPlayed: 0 };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed };
  } catch (e) {
    return fallback;
  }
}

export function recordMatch(save, winnerSide, stats) {
  save.matchesPlayed += 1;
  if (winnerSide === 0) save.wins += 1;
  else save.losses += 1;
  const bestCombo = Math.max(stats[0].bestCombo, stats[1].bestCombo);
  if (bestCombo > save.bestCombo) save.bestCombo = bestCombo;
  const bestDamage = Math.max(stats[0].damageDealt, stats[1].damageDealt);
  if (bestDamage > save.bestDamage) save.bestDamage = bestDamage;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(save));
  } catch (e) {
    // Storage unavailable — the record lives in memory for this session.
  }
  return save;
}
