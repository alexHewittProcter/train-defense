// The train: five connected cars with build slots, wheels, bobbing,
// damage flash, smoke and destroyed states.

import { CAR_DEFS, CAR_BODY_Y, CAR_ROOF_Y, GAME_W } from '../constants.js';

const GAP = 14;
const WHEEL_Y = 564;

export default class Train {
  constructor(scene) {
    this.scene = scene;
    this.cars = [];
    this.time = 0;
    let slotId = 0;

    const total = CAR_DEFS.reduce((s, d) => s + d.width, 0) + GAP * (CAR_DEFS.length - 1);
    let rightEdge = (GAME_W + total) / 2;

    CAR_DEFS.forEach((def, i) => {
      const x = rightEdge - def.width / 2;

      const body = scene.add.image(x, CAR_BODY_Y, def.tex).setDepth(20);
      body.setInteractive({ useHandCursor: true });

      const wheels = [];
      const wheelXs = def.slots === 1 && def.critical
        ? [x - def.width * 0.32, x - def.width * 0.02, x + def.width * 0.3]
        : [x - def.width * 0.3, x + def.width * 0.3];
      for (const wx of wheelXs) {
        wheels.push(scene.add.image(wx, WHEEL_Y, 'wheel').setDepth(19));
      }

      const car = {
        id: `car_${i}`,
        index: i,
        type: def.type,
        name: def.name,
        def,
        x,
        width: def.width,
        health: def.health,
        maxHealth: def.health,
        armor: def.armor,
        destroyed: false,
        repairable: true,
        critical: !!def.critical,
        slots: [],
        body,
        wheels,
        flashTimer: 0,
        smokeTimer: 0,
      };
      body.on('pointerdown', () => scene.onCarClicked(car));

      // Build slots on the roof.
      const offsets = def.slots === 2 ? [-28, 28] : [def.critical ? -16 : 0];
      for (const off of offsets) {
        const sx = x + off;
        const marker = scene.add.image(sx, CAR_ROOF_Y, 'slot_marker').setDepth(23);
        marker.setInteractive({ useHandCursor: true });
        const slot = {
          id: `slot_${slotId++}`,
          car,
          carId: car.id,
          x: sx,
          y: CAR_ROOF_Y,
          occupied: false,
          module: null,
          allows: def.slotAllows || null,
          marker,
        };
        marker.on('pointerdown', () => scene.onSlotClicked(slot));
        car.slots.push(slot);
      }

      this.cars.push(car);
      rightEdge -= def.width + GAP;
    });

    // Couplings between adjacent cars.
    for (let i = 0; i < this.cars.length - 1; i++) {
      const a = this.cars[i], b = this.cars[i + 1];
      const cx = (a.x - a.width / 2 + b.x + b.width / 2) / 2;
      scene.add.image(cx, 556, 'coupling').setDepth(18);
    }
  }

  get engineCar() {
    return this.cars.find((c) => c.critical);
  }

  aliveCars() {
    return this.cars.filter((c) => !c.destroyed);
  }

  totalHealth() {
    return this.cars.reduce((s, c) => s + Math.max(0, c.health), 0);
  }

  flash(car) {
    car.body.setTint(0xff6655);
    car.flashTimer = 0.12;
  }

  setDestroyedVisual(car, destroyed) {
    if (destroyed) {
      car.body.setTint(0x4a4a4a);
      car.slots.forEach((s) => s.marker.setAlpha(0.2));
    } else {
      car.body.clearTint();
      car.slots.forEach((s) => s.marker.setAlpha(s.occupied ? 0 : 1));
    }
  }

  update(dt) {
    this.time += dt;
    const speed = this.scene.curTrainSpeed;
    const wheelAngVel = speed / 9; // rad/s for 9px wheel radius

    this.cars.forEach((car, i) => {
      // Wheel spin
      for (const w of car.wheels) w.rotation += wheelAngVel * dt;

      // Suspension bob
      if (!car.destroyed) {
        car.body.y = CAR_BODY_Y + Math.sin(this.time * 7 + i * 1.3) * 1.2;
      } else {
        car.body.y = CAR_BODY_Y + 3;
      }

      // Damage flash
      if (car.flashTimer > 0) {
        car.flashTimer -= dt;
        if (car.flashTimer <= 0) {
          if (car.destroyed) car.body.setTint(0x4a4a4a);
          else car.body.clearTint();
        }
      }

      // Smoke from damaged / destroyed cars
      car.smokeTimer -= dt;
      if (car.smokeTimer <= 0) {
        if (car.destroyed) {
          car.smokeTimer = 0.22;
          this.scene.effects.smokePuff(car.x, CAR_BODY_Y - 30, true);
          if (Math.random() < 0.4) this.scene.effects.fireSparks(car.x, CAR_BODY_Y - 16);
        } else if (car.health < car.maxHealth * 0.5) {
          const sev = 1 - car.health / car.maxHealth; // 0.5..1
          car.smokeTimer = 0.7 - sev * 0.4;
          this.scene.effects.smokePuff(car.x + (Math.random() - 0.5) * car.width * 0.5, CAR_BODY_Y - 28, false);
        } else {
          car.smokeTimer = 0.3;
        }
      }
    });

    // Engine chimney puffs while running.
    const engine = this.engineCar;
    if (engine && !engine.destroyed && Math.random() < dt * 6) {
      this.scene.effects.smokePuff(engine.x - engine.width * 0.3, CAR_BODY_Y - 38, false);
    }
  }
}
