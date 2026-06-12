// Pooled visual effects: explosions, smoke, sparks, muzzle flashes,
// floating damage/money text, screen shake.

import { Audio } from '../audio.js';

const IMG_POOL_SIZE = 160;
const TEXT_POOL_SIZE = 40;

export default class Effects {
  constructor(scene) {
    this.scene = scene;
    this.imgPool = [];
    for (let i = 0; i < IMG_POOL_SIZE; i++) {
      const s = scene.add.image(0, 0, 'fx_particle').setDepth(42).setVisible(false).setActive(false);
      this.imgPool.push(s);
    }
    this.textPool = [];
    for (let i = 0; i < TEXT_POOL_SIZE; i++) {
      const t = scene.add.text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      }).setDepth(48).setOrigin(0.5).setVisible(false).setActive(false);
      this.textPool.push(t);
    }
  }

  getImg(texKey) {
    const s = this.imgPool.find((p) => !p.active);
    if (!s) return null;
    s.setTexture(texKey).setActive(true).setVisible(true)
      .setAlpha(1).setScale(1).setRotation(0).setTint(0xffffff).setDepth(42);
    return s;
  }

  releaseImg(s) {
    this.scene.tweens.killTweensOf(s);
    s.setActive(false).setVisible(false);
  }

  releaseText(t) {
    this.scene.tweens.killTweensOf(t);
    t.setActive(false).setVisible(false);
  }

  burst(x, y, { count = 6, tex = 'fx_particle', tint = 0xffffff, speed = 120, life = 450, scale = 1, up = false }) {
    for (let i = 0; i < count; i++) {
      const s = this.getImg(tex);
      if (!s) return;
      s.setTint(tint).setScale(scale * (0.5 + Math.random() * 0.7));
      const ang = up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.4 : Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      s.setPosition(x, y);
      this.scene.tweens.add({
        targets: s,
        x: x + Math.cos(ang) * spd * (life / 1000),
        y: y + Math.sin(ang) * spd * (life / 1000) + (up ? 0 : 18),
        alpha: 0,
        scale: s.scale * 0.3,
        duration: life * (0.7 + Math.random() * 0.6),
        onComplete: () => this.releaseImg(s),
      });
    }
  }

  explosion(x, y, radius = 40, heavy = false) {
    const flash = this.getImg('fx_flash');
    if (flash) {
      flash.setPosition(x, y).setScale(radius / 20).setDepth(43);
      this.scene.tweens.add({
        targets: flash, alpha: 0, scale: flash.scale * 1.5, duration: 220,
        onComplete: () => this.releaseImg(flash),
      });
    }
    this.burst(x, y, { count: heavy ? 14 : 8, tint: 0xffa030, speed: radius * 3, life: 420, scale: radius / 35 });
    this.burst(x, y, { count: heavy ? 8 : 4, tex: 'fx_smoke', tint: 0x555555, speed: radius * 1.6, life: 700, scale: radius / 30 });
    Audio.explosion(heavy);
    if (heavy) this.shake(0.012, 240);
    else if (radius >= 60) this.shake(0.006, 150);
  }

  muzzle(x, y, rotation) {
    const s = this.getImg('fx_muzzle');
    if (!s) return;
    s.setPosition(x, y).setRotation(rotation + Math.PI).setScale(0.9 + Math.random() * 0.4).setDepth(36);
    this.scene.tweens.add({
      targets: s, alpha: 0, duration: 70,
      onComplete: () => this.releaseImg(s),
    });
  }

  smokePuff(x, y, dark = false) {
    const s = this.getImg('fx_smoke');
    if (!s) return;
    s.setPosition(x + (Math.random() - 0.5) * 10, y)
      .setTint(dark ? 0x333333 : 0x777777)
      .setAlpha(0.7).setScale(0.6 + Math.random() * 0.5).setDepth(39);
    this.scene.tweens.add({
      targets: s,
      y: y - 40 - Math.random() * 30,
      x: s.x - 14 - Math.random() * 18,
      alpha: 0,
      scale: s.scale * 2.2,
      duration: 900 + Math.random() * 500,
      onComplete: () => this.releaseImg(s),
    });
  }

  sparks(x, y) {
    this.burst(x, y, { count: 5, tint: 0x9ad6ff, speed: 150, life: 300, scale: 0.4 });
  }

  fireSparks(x, y) {
    this.burst(x, y, { count: 4, tint: 0xffc94d, speed: 110, life: 320, scale: 0.4, up: true });
  }

  floatText(x, y, str, color = '#ffffff', size = 14) {
    const t = this.textPool.find((p) => !p.active);
    if (!t) return;
    t.setText(str).setColor(color).setFontSize(size)
      .setPosition(x + (Math.random() - 0.5) * 14, y)
      .setAlpha(1).setActive(true).setVisible(true);
    this.scene.tweens.add({
      targets: t, y: y - 36, alpha: 0, duration: 850,
      onComplete: () => this.releaseText(t),
    });
  }

  shake(intensity = 0.006, duration = 150) {
    this.scene.cameras.main.shake(duration, intensity);
  }
}
