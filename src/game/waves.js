// Wave manager: builds a timed spawn queue from the wave tables.

import { WAVES } from '../constants.js';

export default class WaveManager {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.queue = [];
    this.timer = 0;
  }

  startWave(waveNumber) {
    const def = WAVES[waveNumber - 1];
    this.active = true;
    this.timer = 0;
    this.queue = [];
    for (const grp of def.enemies) {
      for (let i = 0; i < grp.count; i++) {
        this.queue.push({
          type: grp.type,
          t: (grp.delay || 0) + i * (grp.interval || 1),
          side: grp.side || 'mixed',
        });
      }
    }
    this.queue.sort((a, b) => a.t - b.t);
  }

  update(dt) {
    if (!this.active) return;
    this.timer += dt;
    while (this.queue.length && this.queue[0].t <= this.timer) {
      const s = this.queue.shift();
      this.scene.spawnEnemy(s.type, s.side);
    }
  }

  get cleared() {
    return this.active && this.queue.length === 0 && this.scene.enemies.length === 0;
  }

  reset() {
    this.active = false;
    this.queue = [];
  }
}
