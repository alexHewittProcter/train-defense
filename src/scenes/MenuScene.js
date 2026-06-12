// MAIN_MENU state: animated wasteland backdrop with the idle train,
// while the DOM menu overlay handles Start / mute.

import Phaser from 'phaser';
import { GAME_W, GAME_H, CAR_DEFS, CAR_BODY_Y } from '../constants.js';
import { UI } from '../ui.js';
import { Audio } from '../audio.js';
import { Save } from '../save.js';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    this.add.image(0, 0, 'bg_sky').setOrigin(0).setDisplaySize(GAME_W, GAME_H);
    this.add.circle(1040, 105, 48, 0xffeec0, 0.9);
    this.bgMountains = this.add.tileSprite(0, 252, GAME_W, 180, 'bg_mountains').setOrigin(0);
    this.bgDunes = this.add.tileSprite(0, 358, GAME_W, 110, 'bg_dunes').setOrigin(0);
    this.bgGround = this.add.tileSprite(0, 460, GAME_W, 260, 'bg_ground').setOrigin(0);
    this.bgTrack = this.add.tileSprite(0, 548, GAME_W, 34, 'bg_track').setOrigin(0);

    // Decorative train rolling through the menu.
    this.wheels = [];
    this.bodies = [];
    const GAP = 14;
    const total = CAR_DEFS.reduce((s, d) => s + d.width, 0) + GAP * (CAR_DEFS.length - 1);
    let rightEdge = (GAME_W + total) / 2;
    CAR_DEFS.forEach((def) => {
      const x = rightEdge - def.width / 2;
      this.bodies.push(this.add.image(x, CAR_BODY_Y, def.tex));
      this.wheels.push(this.add.image(x - def.width * 0.3, 564, 'wheel'));
      this.wheels.push(this.add.image(x + def.width * 0.3, 564, 'wheel'));
      rightEdge -= def.width + GAP;
    });

    this.t = 0;

    UI.showMenu(Save.data.bestScore, Audio.muted);
    UI.bindMenu({
      onStart: () => {
        Audio.unlock();
        Audio.click();
        UI.hideMenu();
        this.scene.start('GameScene');
      },
      onToggleMute: () => {
        Audio.unlock();
        Audio.setMuted(!Audio.muted);
        UI.setMuteLabel(Audio.muted);
        Audio.click();
      },
    });
  }

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.t += dt;
    const speed = 70;
    this.bgMountains.tilePositionX += speed * 0.15 * dt;
    this.bgDunes.tilePositionX += speed * 0.45 * dt;
    this.bgGround.tilePositionX += speed * dt;
    this.bgTrack.tilePositionX += speed * dt;
    for (const w of this.wheels) w.rotation += (speed / 9) * dt;
    this.bodies.forEach((b, i) => {
      b.y = CAR_BODY_Y + Math.sin(this.t * 7 + i * 1.3) * 1.2;
    });
  }
}
