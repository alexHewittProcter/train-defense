// Pooled projectile system.
// Kinds:
//  'player'  — homing shot fired by a weapon module at an enemy
//  'enemy'   — shot/missile fired by an enemy at a train car
//  'bomb'    — gravity bomb dropped by bombers onto the train
// Lasers are not projectiles; they are drawn as beams by GameScene.

import { dist, CAR_BODY_Y } from '../constants.js';

const POOL_SIZE = 120;

export default class ProjectileManager {
  constructor(scene) {
    this.scene = scene;
    this.live = [];
    this.pool = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const s = scene.add.image(0, 0, 'p_bullet').setDepth(35).setVisible(false).setActive(false);
      this.pool.push(s);
    }
  }

  acquireSprite(tex) {
    const s = this.pool.find((p) => !p.active);
    if (!s) return null;
    s.setTexture(tex).setActive(true).setVisible(true)
      .setAlpha(1).setScale(1).setRotation(0).setFlipX(false);
    return s;
  }

  release(p) {
    p.sprite.setActive(false).setVisible(false);
    p.dead = true;
  }

  // ---- Player weapon shot at an enemy ----
  spawnPlayer({ x, y, target, speed, damage, ap = 0, splash = 0, tex, canAir = true, canGround = true }) {
    const sprite = this.acquireSprite(tex);
    if (!sprite) return;
    sprite.setPosition(x, y);
    this.live.push({
      kind: 'player', sprite, x, y, target, speed, damage, ap, splash,
      canAir, canGround,
      lastX: target.x, lastY: target.y,
      life: 3, dead: false,
      trail: tex === 'p_rocket',
      trailTimer: 0,
    });
  }

  // ---- Enemy shot at a train car ----
  spawnEnemy({ x, y, car, speed, damage, ap = 0, missile = false }) {
    const sprite = this.acquireSprite(missile ? 'p_missile' : 'p_ebullet');
    if (!sprite) return;
    sprite.setPosition(x, y);
    this.live.push({
      kind: 'enemy', sprite, x, y, car, speed, damage, ap, missile,
      life: 5, dead: false, trailTimer: 0,
    });
  }

  // ---- Bomb dropped from above ----
  spawnBomb({ x, y, damage, ap = 0 }) {
    const sprite = this.acquireSprite('p_bomb');
    if (!sprite) return;
    sprite.setPosition(x, y);
    this.live.push({
      kind: 'bomb', sprite, x, y, damage, ap,
      vy: 30, life: 6, dead: false,
    });
  }

  clearAll() {
    for (const p of this.live) this.release(p);
    this.live.length = 0;
  }

  update(dt) {
    const scene = this.scene;
    for (const p of this.live) {
      if (p.dead) continue;
      p.life -= dt;
      if (p.life <= 0) { this.release(p); continue; }

      if (p.kind === 'player') this.updatePlayerShot(p, dt);
      else if (p.kind === 'enemy') this.updateEnemyShot(p, dt);
      else this.updateBomb(p, dt);

      if (!p.dead) p.sprite.setPosition(p.x, p.y);
    }
    // Compact the live list occasionally.
    if (this.live.length > 40) this.live = this.live.filter((p) => !p.dead);
  }

  updatePlayerShot(p, dt) {
    const scene = this.scene;
    const t = p.target;
    const targetAlive = t && !t.dead;
    let tx, ty;
    if (targetAlive) {
      tx = t.x; ty = t.y;
      p.lastX = tx; p.lastY = ty;
    } else {
      tx = p.lastX; ty = p.lastY;
    }
    const d = dist(p.x, p.y, tx, ty);
    const step = p.speed * dt;
    const ang = Math.atan2(ty - p.y, tx - p.x);
    p.sprite.setRotation(ang);

    if (p.trail) {
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.05;
        scene.effects.smokePuff(p.x, p.y);
      }
    }

    if (d <= step + (targetAlive ? t.radius : 8)) {
      // Impact
      if (p.splash > 0) {
        scene.explodeAt(tx, ty, p.splash, p.damage, p.ap, p.canAir, p.canGround);
      } else if (targetAlive) {
        t.takeDamage(p.damage, p.ap);
        scene.effects.burst(tx, ty, { count: 3, tint: 0xffe08a, speed: 90, life: 250, scale: 0.4 });
      }
      this.release(p);
      return;
    }
    p.x += Math.cos(ang) * step;
    p.y += Math.sin(ang) * step;

    // Straight-flying shot with no live target can still clip a passing enemy.
    if (!targetAlive && p.splash === 0) {
      for (const e of scene.enemies) {
        if (e.dead) continue;
        if (e.flying && !p.canAir) continue;
        if (!e.flying && !p.canGround) continue;
        if (dist(p.x, p.y, e.x, e.y) <= e.radius) {
          e.takeDamage(p.damage, p.ap);
          this.release(p);
          return;
        }
      }
    }
  }

  updateEnemyShot(p, dt) {
    const scene = this.scene;
    const car = p.car;
    const tx = car.x;
    const ty = CAR_BODY_Y;
    const ang = Math.atan2(ty - p.y, tx - p.x);
    p.sprite.setRotation(ang);
    const speed = p.missile ? p.speed : p.speed;
    const step = speed * dt;

    if (p.missile) {
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.06;
        scene.effects.smokePuff(p.x, p.y);
      }
    }

    if (dist(p.x, p.y, tx, ty) <= step + 24) {
      if (!car.destroyed && !scene.gameEnded) {
        scene.damageCar(car, p.damage, p.ap);
      }
      scene.effects.burst(tx, ty - 10, { count: 4, tint: 0xff8855, speed: 80, life: 250, scale: 0.4 });
      this.release(p);
      return;
    }
    p.x += Math.cos(ang) * step;
    p.y += Math.sin(ang) * step;
  }

  updateBomb(p, dt) {
    const scene = this.scene;
    p.vy += 420 * dt;
    p.y += p.vy * dt;
    p.x -= scene.curTrainSpeed * 0.25 * dt; // slight drift as the train rushes forward
    p.sprite.setRotation(Math.PI / 2);

    if (p.y >= CAR_BODY_Y - 32) {
      // Did it land on a car?
      let hitCar = null;
      for (const car of scene.train.cars) {
        if (Math.abs(p.x - car.x) <= car.width / 2 + 6) { hitCar = car; break; }
      }
      if (hitCar && p.y >= CAR_BODY_Y - 32) {
        if (!hitCar.destroyed && !scene.gameEnded) scene.damageCar(hitCar, p.damage, p.ap);
        scene.effects.explosion(p.x, CAR_BODY_Y - 26, 46, false);
        this.release(p);
        return;
      }
      if (p.y >= 645) {
        // Hit the dirt — near-miss splash on the closest car.
        scene.effects.explosion(p.x, 645, 40, false);
        let nearest = null, best = 1e9;
        for (const car of scene.train.cars) {
          const d = Math.abs(p.x - car.x);
          if (d < best) { best = d; nearest = car; }
        }
        if (nearest && best < 70 && !nearest.destroyed && !scene.gameEnded) {
          scene.damageCar(nearest, Math.round(p.damage / 2), 0);
        }
        this.release(p);
      }
    }
  }
}
