// Persistent progression via localStorage.

const KEY = 'trainDefenseSave_v1';

const DEFAULTS = {
  bestScore: 0,
  missionsCompleted: 0,
  unlockedWeapons: [],
  settings: { muted: false },
};

class SaveManager {
  constructor() {
    this.data = { ...DEFAULTS, settings: { ...DEFAULTS.settings } };
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = {
          ...DEFAULTS,
          ...parsed,
          settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) },
          unlockedWeapons: Array.isArray(parsed.unlockedWeapons) ? parsed.unlockedWeapons : [],
        };
      }
    } catch (e) {
      this.data = { ...DEFAULTS, settings: { ...DEFAULTS.settings } };
    }
  }

  persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (e) {
      // Storage unavailable (private mode etc.) — game still works, just no saving.
    }
  }

  recordScore(score) {
    if (score > this.data.bestScore) {
      this.data.bestScore = score;
      this.persist();
      return true;
    }
    return false;
  }

  recordVictory() {
    this.data.missionsCompleted += 1;
    this.persist();
  }

  unlockWeapon(key) {
    if (!this.data.unlockedWeapons.includes(key)) {
      this.data.unlockedWeapons.push(key);
      this.persist();
      return true;
    }
    return false;
  }

  isUnlocked(key) {
    return this.data.unlockedWeapons.includes(key);
  }

  setMuted(muted) {
    this.data.settings.muted = muted;
    this.persist();
  }
}

export const Save = new SaveManager();
