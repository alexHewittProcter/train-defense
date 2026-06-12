// Weapon and utility modules placed on train build slots.

import Phaser from 'phaser';
import { MODULE_DEFS, MAX_MODULE_LEVEL, SELL_REFUND, dist } from '../constants.js';
import { Audio } from '../audio.js';

const LEVEL_TINTS = { 2: 0xb8d4ff, 3: 0xffd24d };

export default class Module {
  constructor(scene, slot, key) {
    this.scene = scene;
    this.slot = slot;
    this.key = key;
    this.def = MODULE_DEFS[key];
    this.id = `${slot.id}_${key}`;
    this.type = key;
    this.level = 1;
    this.totalSpent = this.def.cost;
    this.upgradeCost = Math.round(this.def.cost * 0.7);

    // Live stats (scaled by upgrades).
    this.damage = this.def.damage || 0;
    this.dps = this.def.dps || 0;
    this.range = this.def.range || 0;
    this.fireRate = this.def.fireRate || 0;
    this.projectileSpeed = this.def.projectileSpeed || 0;
    this.ap = this.def.ap || 0;
    this.splash = this.def.splash || 0;
    this.repairRate = this.def.repairRate || 0;
    this.shieldAmount = this.def.shieldAmount || 0;
    this.rechargeRate = this.def.rechargeRate || 0;

    this.targetMode = 'First';
    this.cooldown = 0;
    this.laserTarget = null;
    this.repairAccum = 0;
    this.repairFeedback = 0;

    this.x = slot.x;
    this.y = slot.y;

    if (this.def.utility) {
      this.base = scene.add.image(slot.x, slot.y + 2, this.def.barrelTex).setDepth(21);
      this.barrel = null;
    } else {
      this.base = scene.add.image(slot.x, slot.y + 6, 'turret_base').setDepth(21);
      this.barrel = scene.add.image(slot.x, slot.y, this.def.barrelTex)
        .setOrigin(0.15, 0.5).setDepth(22).setRotation(Math.PI); // face rear by default
    }
  }

  get isWeapon() { return !this.def.utility; }
  get disabled() { return this.slot.car.destroyed; }

  barrelTip() {
    if (!this.barrel) return { x: this.x, y: this.y };
    const len = this.barrel.width * 0.8;
    return {
      x: this.x + Math.cos(this.barrel.rotation) * len,
      y: this.y + Math.sin(this.barrel.rotation) * len,
    };
  }

  // Spec-correct target filtering.
  validTargets() {
    return this.scene.enemies.filter((enemy) => {
      if (enemy.dead) return false;
      const inRange = dist(this.x, this.y, enemy.x, enemy.y) <= this.range;
      const canHitAir = enemy.flying && this.def.air;
      const canHitGround = !enemy.flying && this.def.ground;
      return inRange && (canHitAir || canHitGround);
    });
  }

  pickTarget(valid) {
    if (!valid.length) return null;
    const byClosest = (list) =>
      list.reduce((best, e) => (dist(this.x, this.y, e.x, e.y) < dist(this.x, this.y, best.x, best.y) ? e : best));
    switch (this.targetMode) {
      case 'First':
        // Enemy closest to reaching its attack point on the train.
        return valid.reduce((best, e) => (e.distToAttack() < best.distToAttack() ? e : best));
      case 'Closest':
        return byClosest(valid);
      case 'Strongest':
        return valid.reduce((best, e) => (e.health > best.health ? e : best));
      case 'Weakest':
        return valid.reduce((best, e) => (e.health < best.health ? e : best));
      case 'Air Priority': {
        const air = valid.filter((e) => e.flying);
        return air.length ? byClosest(air) : byClosest(valid);
      }
      case 'Ground Priority': {
        const ground = valid.filter((e) => !e.flying);
        return ground.length ? byClosest(ground) : byClosest(valid);
      }
      default:
        return byClosest(valid);
    }
  }

  update(dt) {
    if (this.disabled) {
      this.laserTarget = null;
      this.base.setAlpha(0.35);
      if (this.barrel) this.barrel.setAlpha(0.35);
      return;
    }
    this.base.setAlpha(1);
    if (this.barrel) this.barrel.setAlpha(1);

    if (this.def.utility) {
      this.updateUtility(dt);
      return;
    }

    this.cooldown -= dt;
    const target = this.pickTarget(this.validTargets());
    this.laserTarget = null;
    if (!target) return;

    // Track the target with the barrel.
    const ang = Math.atan2(target.y - this.y, target.x - this.x);
    this.barrel.rotation = Phaser.Math.Angle.RotateTo(this.barrel.rotation, ang, 7 * dt);

    if (this.def.beam) {
      this.laserTarget = target;
      target.takeBeamDamage(this.dps, this.ap, dt);
      Audio.laser();
      return;
    }

    if (this.cooldown <= 0) {
      this.cooldown = 1 / this.fireRate;
      this.fire(target);
    }
  }

  fire(target) {
    const tip = this.barrelTip();
    this.scene.projectiles.spawnPlayer({
      x: tip.x, y: tip.y,
      target,
      speed: this.projectileSpeed,
      damage: this.damage,
      ap: this.ap,
      splash: this.splash,
      tex: this.def.projectileTex,
      canAir: this.def.air,
      canGround: this.def.ground,
    });
    this.scene.effects.muzzle(tip.x, tip.y, this.barrel.rotation);
    this.scene.tweens.add({ targets: this.barrel, scaleX: 0.8, duration: 40, yoyo: true });
    if (this.key === 'machinegun') Audio.shoot();
    else if (this.key === 'cannon') Audio.cannon();
    else if (this.key === 'flak') Audio.flak();
    else if (this.key === 'rocket') Audio.rocket();
  }

  updateUtility(dt) {
    if (this.key !== 'repair') return; // shield generators are aggregated by the scene

    const cars = this.scene.train.cars;
    const i = this.slot.car.index;
    const candidates = [cars[i - 1], cars[i], cars[i + 1]]
      .filter((c) => c && !c.destroyed && c.health < c.maxHealth);
    if (!candidates.length) return;

    const target = candidates.reduce((worst, c) =>
      (c.health / c.maxHealth < worst.health / worst.maxHealth ? c : worst));
    const healed = Math.min(this.repairRate * dt, target.maxHealth - target.health);
    target.health += healed;
    this.repairAccum += healed;

    this.repairFeedback -= dt;
    if (this.repairFeedback <= 0 && this.repairAccum >= 1) {
      this.repairFeedback = 1.6;
      this.scene.effects.floatText(target.x, target.body.y - 44, `+${Math.round(this.repairAccum)}`, '#6fe06f', 13);
      this.scene.effects.burst(target.x, target.body.y - 20, { count: 3, tint: 0x6fe06f, speed: 50, life: 400, scale: 0.35, up: true });
      this.repairAccum = 0;
      Audio.repair();
    }
  }

  canUpgrade() { return this.level < MAX_MODULE_LEVEL; }

  upgrade() {
    if (!this.canUpgrade()) return 0;
    const cost = this.upgradeCost;
    this.level += 1;
    this.totalSpent += cost;
    this.upgradeCost = Math.round(this.upgradeCost * 1.5);

    // Weapon upgrade effects.
    this.damage *= 1.25;
    this.dps *= 1.25;
    this.range *= 1.1;
    this.fireRate *= 1.12;
    if (this.isWeapon) this.ap += 1;
    // Utility upgrade effects.
    this.repairRate *= 1.25;
    this.shieldAmount *= 1.25;
    this.rechargeRate *= 1.15;

    // Visual feedback: tint + slight growth.
    const tint = LEVEL_TINTS[this.level];
    const scale = 1 + (this.level - 1) * 0.1;
    this.base.setScale(scale);
    if (this.barrel) {
      this.barrel.setScale(scale);
      if (tint) this.barrel.setTint(tint);
    } else if (tint) {
      this.base.setTint(tint);
    }
    return cost;
  }

  sellValue() {
    return Math.floor(this.totalSpent * SELL_REFUND);
  }

  destroySprites() {
    this.base.destroy();
    if (this.barrel) this.barrel.destroy();
  }
}
