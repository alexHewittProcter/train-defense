// Enemies: 8 regular types plus the Armoured War Rig boss.
// Ground textures are drawn facing left (approaching from ahead/right);
// left-side spawns are flipped.

import {
  ENEMY_DEFS, CAR_BODY_Y, GROUND_MIN_Y, GROUND_MAX_Y, GAME_W,
  MIN_DAMAGE, dist,
} from '../constants.js';
import { Audio } from '../audio.js';

let nextId = 0;

export default class Enemy {
  constructor(scene, typeKey, side, mults) {
    const def = ENEMY_DEFS[typeKey];
    this.scene = scene;
    this.def = def;
    this.type = typeKey;
    this.id = `enemy_${nextId++}`;
    this.isBoss = typeKey === 'boss';
    this.flying = !!def.flying;
    this.behaviour = def.behaviour;

    this.maxHealth = Math.round(def.health * mults.hp);
    this.health = this.maxHealth;
    this.speed = def.speed * mults.spd;
    this.damage = Math.round(def.damage * mults.dmg);
    this.armor = def.armor;
    this.reward = Math.round(def.reward * mults.reward);
    this.attackRange = def.attackRange;
    this.radius = def.radius;

    this.dead = false;
    this.stunned = 0;
    this.flashTimer = 0;
    this.time = Math.random() * 10;
    this.fireTimer = def.fireInterval * (0.6 + Math.random() * 0.8);
    this.beamAccum = 0;
    this.beamFloatTimer = 0;

    // ---- Spawn position ----
    if (this.isBoss) {
      this.fromLeft = false;
      this.x = GAME_W + 160;
      this.y = 612;
      this.holdX = 1070;
      this.phase = 1;
      this.summonTimer = 7;
      this.missileTimer = 4;
      this.ramTimer = 6;
      this.ramState = null;
    } else if (this.flying) {
      this.fromLeft = side === 'left' ? true : side === 'right' ? false : Math.random() < 0.5;
      this.dir = this.fromLeft ? 1 : -1;
      this.x = this.fromLeft ? -70 : GAME_W + 70;
      this.laneY = this.behaviour === 'dropBombs' ? 115 + Math.random() * 35 : 155 + Math.random() * 115;
      this.y = this.laneY;
      this.hoverSide = Math.random() < 0.5 ? -1 : 1;
    } else {
      this.fromLeft = side === 'left';
      this.x = this.fromLeft ? -60 : GAME_W + 60;
      this.y = GROUND_MIN_Y + Math.random() * (GROUND_MAX_Y - GROUND_MIN_Y);
    }

    this.sprite = scene.add.image(this.x, this.y, def.tex);
    if (this.isBoss) this.sprite.setDepth(31);
    else if (this.flying) this.sprite.setDepth(12);
    else this.sprite.setDepth(30 + (this.y - GROUND_MIN_Y) * 0.02);
    if (!this.flying && this.fromLeft) this.sprite.setFlipX(true);

    if (typeKey === 'heli') {
      this.rotor = scene.add.image(this.x, this.y - 16, 'rotor').setDepth(12);
    }

    this.target = null;
    this.retarget(true);
  }

  // ---- Target car selection ----
  retarget(initial = false) {
    const alive = this.scene.train.aliveCars();
    if (!alive.length) { this.target = null; return; }
    if (initial) {
      this.target = alive[Math.floor(Math.random() * alive.length)];
    } else {
      // Spec: when the target is destroyed, retarget prioritising the engine.
      const engine = alive.find((c) => c.critical);
      this.target = engine || alive[Math.floor(Math.random() * alive.length)];
    }
  }

  distToAttack() {
    if (!this.target) return 9999;
    if (this.flying) {
      return Math.max(0, dist(this.x, this.y, this.target.x, CAR_BODY_Y) - this.attackRange);
    }
    return Math.max(0, Math.abs(this.x - this.target.x) - this.attackRange);
  }

  // ---- Damage ----
  takeDamage(dmg, ap = 0) {
    if (this.dead) return;
    const final = Math.max(Math.round(dmg + ap - this.armor), MIN_DAMAGE);
    this.health -= final;
    this.hurtFlash();
    this.scene.effects.floatText(this.x, this.y - this.radius - 12, `${final}`, '#ffffff', 12);
    if (this.health <= 0) this.die(true);
  }

  takeBeamDamage(dps, ap, dt) {
    if (this.dead) return;
    const perSec = Math.max(dps + ap - this.armor, MIN_DAMAGE);
    this.health -= perSec * dt;
    this.beamAccum += perSec * dt;
    this.beamFloatTimer -= dt;
    if (this.beamFloatTimer <= 0 && this.beamAccum >= 1) {
      this.beamFloatTimer = 0.45;
      this.scene.effects.floatText(this.x, this.y - this.radius - 12, `${Math.round(this.beamAccum)}`, '#e8c8ff', 12);
      this.beamAccum = 0;
    }
    if (this.health <= 0) this.die(true);
  }

  hurtFlash() {
    this.sprite.setTint(0xff9999);
    this.flashTimer = 0.07;
  }

  stun(seconds) {
    if (this.isBoss || this.type === 'raider') return; // foot soldiers and the rig shrug off EMP
    this.stunned = Math.max(this.stunned, seconds);
    this.sprite.setTint(0x77aaff);
    this.scene.effects.sparks(this.x, this.y - 10);
  }

  die(killedByPlayer) {
    if (this.dead) return;
    this.dead = true;
    this.scene.effects.explosion(this.x, this.y, this.isBoss ? 110 : Math.max(26, this.radius * 1.8), this.isBoss || this.radius >= 26);
    Audio.enemyDeath();
    if (killedByPlayer) this.scene.onEnemyKilled(this);
    if (this.isBoss) this.scene.onBossDown(this.x, this.y);
    this.sprite.destroy();
    if (this.rotor) this.rotor.destroy();
  }

  // ---- Per-frame update ----
  update(dt) {
    if (this.dead) return;
    this.time += dt;

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        if (this.stunned > 0) this.sprite.setTint(0x77aaff);
        else this.sprite.clearTint();
      }
    }

    if (!this.target || this.target.destroyed) this.retarget(false);

    if (this.stunned > 0) {
      this.stunned -= dt;
      if (this.stunned <= 0 && this.flashTimer <= 0) this.sprite.clearTint();
      // Stunned = stopped in the world; the train leaves it behind.
      if (!this.isBoss) {
        if (this.flying) this.y += Math.sin(this.time * 10) * 12 * dt;
        this.x -= this.scene.curTrainSpeed * dt;
      }
      this.syncSprite();
      return;
    }

    switch (this.behaviour) {
      case 'runToTrain': this.updateMelee(dt, false); break;
      case 'ramTrain': this.updateMelee(dt, true); break;
      case 'rideAlongsideAndShoot': this.updateRanged(dt, 0.72, 320); break;
      case 'chaseAndFire': this.updateRanged(dt, 0.85, 300); break;
      case 'heavyCannonAttack': this.updateRanged(dt, 0.9, 280); break;
      case 'flyByShoot': this.updateDrone(dt); break;
      case 'hoverAndFire': this.updateHeli(dt); break;
      case 'dropBombs': this.updateBomber(dt); break;
      case 'boss': this.updateBoss(dt); break;
    }

    this.x = Math.max(-140, Math.min(GAME_W + 200, this.x));
    this.syncSprite();
  }

  syncSprite() {
    this.sprite.setPosition(this.x, this.y);
    if (this.rotor) {
      this.rotor.setPosition(this.x + 2, this.y - 16);
      this.rotor.scaleX = 0.45 + Math.abs(Math.sin(this.time * 22)) * 0.65;
    }
  }

  // Net horizontal velocity for ground vehicles, relative to the moving train.
  groundVelocity(desiredX) {
    const ts = this.scene.curTrainSpeed;
    const dx = desiredX - this.x;
    if (Math.abs(dx) < 4) return 0;
    if (dx > 0) {
      // Catching the train from behind — engines redline when far back.
      const boost = dx > 260 ? 1.9 : 1.35;
      return this.fromLeft ? this.speed * boost - ts : this.speed * 0.8;
    }
    // Closing head-on (train rushes toward them), or easing back into position.
    return this.fromLeft ? -this.speed * 0.6 : -(this.speed + ts * 0.5);
  }

  moveGroundToward(desiredX, dt) {
    const before = this.x - desiredX;
    this.x += this.groundVelocity(desiredX) * dt;
    const after = this.x - desiredX;
    if (before !== 0 && Math.sign(before) !== Math.sign(after) && Math.abs(after) < 14) {
      this.x = desiredX; // arrived — don't oscillate
    }
    if (!this.isBoss) this.sprite.setFlipX(this.x < (this.target ? this.target.x : this.x + 1));
  }

  updateMelee(dt, isBomb) {
    if (!this.target) return;
    const sideSign = this.x < this.target.x ? -1 : 1;
    const desired = this.target.x + sideSign * (this.target.width / 2 + 12);
    this.moveGroundToward(desired, dt);

    const gap = Math.abs(this.x - this.target.x) - this.target.width / 2;
    if (isBomb) {
      if (gap <= 20) this.detonate();
      return;
    }
    if (gap <= this.attackRange) {
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = this.def.fireInterval;
        this.scene.damageCar(this.target, this.damage, 0);
        this.scene.effects.burst(this.target.x + sideSign * this.target.width * 0.4, CAR_BODY_Y + 10,
          { count: 4, tint: 0xffe08a, speed: 90, life: 220, scale: 0.4 });
      }
    }
  }

  detonate() {
    if (this.dead) return;
    if (this.target && !this.target.destroyed) {
      this.scene.damageCar(this.target, this.damage, 4);
    }
    this.scene.effects.explosion(this.x, this.y - 8, 64, true);
    this.die(false); // suicide — no bounty
  }

  updateRanged(dt, standoffFrac, shotSpeed) {
    if (!this.target) return;
    const sideSign = this.x < this.target.x ? -1 : 1;
    const jitter = this.type === 'biker' ? Math.sin(this.time * 1.7) * 24 : 0;
    const desired = this.target.x + sideSign * (this.attackRange * standoffFrac + jitter);
    this.moveGroundToward(desired, dt);

    if (Math.abs(this.x - this.target.x) <= this.attackRange + 10) {
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = this.def.fireInterval;
        this.scene.projectiles.spawnEnemy({
          x: this.x, y: this.y - 14, car: this.target,
          speed: shotSpeed, damage: this.damage, ap: this.type === 'tank' ? 3 : 0,
        });
        Audio.enemyShoot();
        if (this.type === 'tank') {
          this.scene.effects.muzzle(this.x - 30 * Math.sign(this.x - this.target.x), this.y - 14, this.x < this.target.x ? 0 : Math.PI);
        }
      }
    }
  }

  updateDrone(dt) {
    this.x += this.dir * this.speed * dt;
    this.y += (this.laneY + Math.sin(this.time * 3) * 10 - this.y) * 2 * dt;
    if (this.x > GAME_W + 80) { this.dir = -1; this.laneY = 150 + Math.random() * 110; }
    if (this.x < -80) { this.dir = 1; this.laneY = 150 + Math.random() * 110; }
    this.sprite.setFlipX(this.dir > 0);

    if (this.target && Math.abs(this.x - this.target.x) <= this.attackRange) {
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = this.def.fireInterval;
        this.scene.projectiles.spawnEnemy({
          x: this.x, y: this.y + 8, car: this.target, speed: 340, damage: this.damage,
        });
        Audio.enemyShoot();
      }
    }
  }

  updateHeli(dt) {
    if (!this.target) return;
    const hx = this.target.x + this.hoverSide * 175;
    const hy = 185 + Math.sin(this.time * 2) * 14;
    const ang = Math.atan2(hy - this.y, hx - this.x);
    const d = dist(this.x, this.y, hx, hy);
    const step = Math.min(this.speed * dt, d);
    this.x += Math.cos(ang) * step;
    this.y += Math.sin(ang) * step;
    this.sprite.setFlipX(this.x < this.target.x);

    if (dist(this.x, this.y, this.target.x, CAR_BODY_Y) <= this.attackRange) {
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.fireTimer = this.def.fireInterval;
        this.scene.projectiles.spawnEnemy({
          x: this.x, y: this.y + 10, car: this.target, speed: 320, damage: this.damage,
        });
        Audio.enemyShoot();
      }
    }
  }

  updateBomber(dt) {
    this.x += this.dir * this.speed * dt;
    this.y = this.laneY + Math.sin(this.time * 1.6) * 8;
    if (this.x > GAME_W + 90) { this.dir = -1; }
    if (this.x < -90) { this.dir = 1; }
    this.sprite.setFlipX(this.dir > 0);

    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      const over = this.scene.train.aliveCars().some((c) => Math.abs(this.x - c.x) < 30);
      if (over) {
        this.fireTimer = this.def.fireInterval;
        this.scene.projectiles.spawnBomb({ x: this.x, y: this.y + 14, damage: this.damage, ap: 2 });
      }
    }
  }

  // ---- Boss: Armoured War Rig ----
  updateBoss(dt) {
    const scene = this.scene;
    const hpFrac = this.health / this.maxHealth;
    const newPhase = hpFrac > 0.66 ? 1 : hpFrac > 0.33 ? 2 : 3;
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      scene.onBossPhase(newPhase);
    }

    // Ramming attack (phase 3) is a state machine that overrides positioning.
    if (this.ramState === 'lunge') {
      const targetCar = this.ramTarget;
      if (!targetCar || targetCar.destroyed) { this.ramState = 'return'; }
      else {
        this.x -= 380 * dt;
        const edge = targetCar.x + targetCar.width / 2 + this.radius;
        if (this.x <= edge) {
          scene.damageCar(targetCar, 60, 6);
          scene.effects.explosion(this.x - this.radius, CAR_BODY_Y, 56, true);
          this.ramState = 'return';
        }
      }
      this.syncSprite();
      return;
    }
    if (this.ramState === 'return') {
      this.x += 220 * dt;
      if (this.x >= this.holdX) { this.x = this.holdX; this.ramState = null; }
      this.syncSprite();
      return;
    }

    // Approach the hold position from off-screen.
    if (this.x > this.holdX) {
      this.x -= (this.speed + scene.curTrainSpeed * 0.4) * dt;
      if (this.x < this.holdX) this.x = this.holdX;
    }
    this.y = 612 + Math.sin(this.time * 5) * 1.5;

    const aliveCars = scene.train.aliveCars();
    if (!aliveCars.length) return;
    const randomCar = () => aliveCars[Math.floor(Math.random() * aliveCars.length)];

    // Phase 1+: ranged cannon.
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = this.def.fireInterval;
      scene.projectiles.spawnEnemy({
        x: this.x - 60, y: this.y - 64, car: randomCar(),
        speed: 300, damage: this.damage, ap: 2,
      });
      scene.effects.muzzle(this.x - 70, this.y - 64, Math.PI);
      Audio.cannon();
    }

    // Phase 2+: summon raiders and bikers.
    if (this.phase >= 2) {
      this.summonTimer -= dt;
      if (this.summonTimer <= 0) {
        this.summonTimer = 8;
        if (scene.enemies.length < 20) {
          scene.spawnEnemy('raider', 'right');
          scene.spawnEnemy('raider', 'left');
          scene.spawnEnemy('biker', 'right');
          scene.effects.floatText(this.x, this.y - 70, 'REINFORCEMENTS!', '#ff6b5e', 14);
        }
      }
    }

    // Phase 3: missiles + ramming runs.
    if (this.phase >= 3) {
      this.missileTimer -= dt;
      if (this.missileTimer <= 0) {
        this.missileTimer = 4.5;
        scene.projectiles.spawnEnemy({
          x: this.x - 20, y: this.y - 78, car: randomCar(),
          speed: 210, damage: 30, ap: 4, missile: true,
        });
        scene.projectiles.spawnEnemy({
          x: this.x + 10, y: this.y - 78, car: randomCar(),
          speed: 210, damage: 30, ap: 4, missile: true,
        });
        Audio.rocket();
      }
      this.ramTimer -= dt;
      if (this.ramTimer <= 0) {
        this.ramTimer = 7.5;
        // Ram the rearmost (left-most) alive car.
        this.ramTarget = aliveCars.reduce((a, b) => (a.x < b.x ? a : b));
        this.ramState = 'lunge';
        scene.effects.floatText(this.x, this.y - 70, 'RAMMING SPEED!', '#ff4838', 16);
        Audio.boost();
      }
    }
  }
}
