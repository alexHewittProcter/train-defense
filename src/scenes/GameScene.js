// The mission scene: state machine, economy, abilities, shields, damage,
// input, HUD sync, and win/lose handling.

import Phaser from 'phaser';
import {
  GAME_W, GAME_H, STATES, STARTING_MONEY, BASE_TRAIN_SPEED, TOTAL_WAVES,
  CAR_BODY_Y, MODULE_DEFS, TARGET_MODES, WAVES, ABILITIES, MIN_DAMAGE,
  REPAIR_COST_PER_HP, SHIELD_RECHARGE_DELAY, diffMults, dist,
} from '../constants.js';
import { Audio } from '../audio.js';
import { Save } from '../save.js';
import { UI } from '../ui.js';
import Train from '../game/train.js';
import Module from '../game/modules.js';
import Enemy from '../game/enemies.js';
import ProjectileManager from '../game/projectiles.js';
import WaveManager from '../game/waves.js';
import Effects from '../game/effects.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create() {
    this.state = STATES.MISSION_START;
    this.paused = false;
    this.gameEnded = false;
    this.money = STARTING_MONEY;
    this.score = 0;
    this.waveNumber = 0;
    this.speedMult = 1;
    this.boostTimer = 0;
    this.curTrainSpeed = BASE_TRAIN_SPEED;
    this.shield = 0;
    this.shieldMax = 0;
    this.shieldDelay = 0;
    this.enemies = [];
    this.boss = null;
    this.stats = { kills: 0 };
    this.selectedSlot = null;
    this.selectedCar = null;
    this.awaitingTarget = false;
    this.hudTimer = 0;
    this.waveCompleteTimer = 0;
    this.pendingStrikes = [];
    this.mixedSideFlip = false;
    this.unlocked = new Set(['machinegun', 'cannon', 'repair', 'shield', ...Save.data.unlockedWeapons]);

    this.buildBackground();
    this.effects = new Effects(this);
    this.projectiles = new ProjectileManager(this);
    this.train = new Train(this);
    this.waveMgr = new WaveManager(this);

    this.fxG = this.add.graphics().setDepth(40);
    this.barG = this.add.graphics().setDepth(50);
    this.shieldDome = this.add.image(GAME_W / 2, CAR_BODY_Y - 18, 'shield_dome').setDepth(24).setVisible(false);
    this.crosshair = this.add.image(0, 0, 'crosshair').setDepth(60).setVisible(false);

    this.abilities = ABILITIES.map((def) => ({ def, cd: 0 }));

    this.bindUI();
    this.bindInput();

    UI.hideMenu();
    UI.hideEndScreen();
    UI.showPause(false);
    UI.setBossBar(null);
    UI.setTargetHint(false);
    UI.showGameHUD(true);

    this.enterBuildPhase();
    UI.showMessage('🚂 Protect the train!<br><span style="font-size:0.72em">Tap a glowing roof slot to build your first weapon</span>', 3800);
  }

  // ============================== Setup ==============================

  buildBackground() {
    this.add.image(0, 0, 'bg_sky').setOrigin(0).setDisplaySize(GAME_W, GAME_H).setDepth(0);
    this.add.circle(1040, 105, 48, 0xffeec0, 0.9).setDepth(0);
    this.bgMountains = this.add.tileSprite(0, 252, GAME_W, 180, 'bg_mountains').setOrigin(0).setDepth(1);
    this.bgDunes = this.add.tileSprite(0, 358, GAME_W, 110, 'bg_dunes').setOrigin(0).setDepth(2);
    this.bgGround = this.add.tileSprite(0, 460, GAME_W, 260, 'bg_ground').setOrigin(0).setDepth(3);
    this.bgTrack = this.add.tileSprite(0, 548, GAME_W, 34, 'bg_track').setOrigin(0).setDepth(5);
  }

  bindUI() {
    UI.bindGame({
      onStartWave: () => this.startNextWave(),
      onBuild: (key) => this.buildModule(key),
      onUpgrade: () => this.upgradeSelected(),
      onSell: () => this.sellSelected(),
      onCycleTarget: () => this.cycleTargetMode(),
      onRepairCar: () => this.repairSelectedCar(),
      onAbility: (i) => this.useAbility(i),
      onPauseToggle: () => this.togglePause(),
      onRestart: () => this.restartMission(),
      onQuitToMenu: () => this.quitToMenu(),
      onClosePanels: () => {
        this.selectedSlot = null;
        this.selectedCar = null;
        if (this.state === STATES.UPGRADE_MENU) this.state = STATES.BUILD_PHASE;
      },
    });
  }

  bindInput() {
    this.input.on('pointerdown', (pointer, over) => {
      if (this.gameEnded || this.paused) return;
      if (this.awaitingTarget) {
        this.fireArtillery(pointer.worldX, pointer.worldY);
        return;
      }
      if (!over.length) this.clearSelection();
    });
    this.input.keyboard.on('keydown-P', () => this.togglePause());
    this.input.keyboard.on('keydown-ESC', () => {
      this.clearSelection();
      if (this.awaitingTarget) { this.awaitingTarget = false; UI.setTargetHint(false); }
    });
    ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((k, i) =>
      this.input.keyboard.on(`keydown-${k}`, () => this.useAbility(i)));
  }

  // ============================== Flow / states ==============================

  enterBuildPhase() {
    this.state = STATES.BUILD_PHASE;
    const next = this.waveNumber + 1;
    UI.setStartWaveButton(true, next === TOTAL_WAVES ? '☠ Start Final Wave' : `▶ Start Wave ${next}`);
  }

  startNextWave() {
    const buildable = this.state === STATES.BUILD_PHASE || this.state === STATES.UPGRADE_MENU;
    if (!buildable || this.gameEnded || this.paused) return;
    this.clearSelection();
    Audio.click();
    this.waveNumber += 1;
    const def = WAVES[this.waveNumber - 1];
    this.state = def.boss ? STATES.BOSS_WAVE : STATES.WAVE_ACTIVE;
    UI.setStartWaveButton(false);
    this.waveMgr.startWave(this.waveNumber);
    if (def.boss) {
      UI.showBossWarning(3000);
      Audio.bossWarning();
      this.effects.shake(0.005, 600);
    } else {
      UI.showMessage(`Wave ${this.waveNumber}: ${def.name}`, 2200);
    }
  }

  onWaveComplete() {
    this.waveMgr.reset();
    const def = WAVES[this.waveNumber - 1];
    this.money += def.rewardBonus;
    this.score += this.waveNumber * 100;
    this.effects.floatText(GAME_W / 2, CAR_BODY_Y - 110, `+$${def.rewardBonus}`, '#ffc94d', 20);

    // Progression unlocks.
    if (this.waveNumber >= 3 && !this.unlocked.has('flak')) {
      this.unlocked.add('flak');
      Save.unlockWeapon('flak');
      UI.showMessage('🎆 Flak Gun unlocked!', 2600);
    } else if (this.waveNumber >= 5 && !this.unlocked.has('rocket')) {
      this.unlocked.add('rocket');
      Save.unlockWeapon('rocket');
      UI.showMessage('🚀 Rocket Launcher unlocked!', 2600);
    } else {
      UI.showMessage(`✔ Wave ${this.waveNumber} complete! +$${def.rewardBonus}`, 2200);
    }

    if (this.waveNumber >= TOTAL_WAVES) {
      this.victory();
    } else {
      this.state = STATES.WAVE_COMPLETE;
      this.waveCompleteTimer = 1.8;
    }
  }

  victory() {
    if (this.gameEnded) return;
    this.gameEnded = true;
    this.state = STATES.VICTORY;
    this.endCommon();

    const carsLeft = this.train.aliveCars().length;
    this.score += Math.round(this.train.totalHealth() * 2) + carsLeft * 250;
    const laserNew = Save.unlockWeapon('laser');
    Save.recordVictory();
    const isBest = Save.recordScore(this.score);
    Audio.victory();

    // Victory fireworks.
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(200 + i * 260, () => {
        this.effects.explosion(200 + Math.random() * 880, 120 + Math.random() * 220, 50, false);
      });
    }

    this.time.delayedCall(1700, () => {
      UI.showEndScreen({
        victory: true,
        statsHTML: `
          <div>Final Score: <b>${this.score}</b> ${isBest ? '🏅 New best!' : ''}</div>
          <div>Waves Survived: <b>${TOTAL_WAVES} / ${TOTAL_WAVES}</b></div>
          <div>Enemies Destroyed: <b>${this.stats.kills}</b></div>
          <div>Train Cars Remaining: <b>${carsLeft} / ${this.train.cars.length}</b></div>
          ${laserNew ? '<div>🔆 <b>Laser Turret unlocked</b> for future missions!</div>' : ''}`,
      });
    });
  }

  defeat() {
    if (this.gameEnded) return;
    this.gameEnded = true;
    this.state = STATES.DEFEAT;
    this.endCommon();

    const engine = this.train.engineCar;
    this.effects.explosion(engine.x, engine.body.y, 100, true);
    this.time.delayedCall(300, () => this.effects.explosion(engine.x + 30, engine.body.y - 16, 70, true));
    Audio.defeat();
    const isBest = Save.recordScore(this.score);

    this.time.delayedCall(1700, () => {
      UI.showEndScreen({
        victory: false,
        statsHTML: `
          <div>Final Score: <b>${this.score}</b> ${isBest ? '🏅 New best!' : ''}</div>
          <div>Wave Reached: <b>${Math.max(1, this.waveNumber)} / ${TOTAL_WAVES}</b></div>
          <div>Enemies Destroyed: <b>${this.stats.kills}</b></div>`,
      });
    });
  }

  endCommon() {
    this.awaitingTarget = false;
    this.crosshair.setVisible(false);
    UI.setTargetHint(false);
    UI.setStartWaveButton(false);
    UI.setBossBar(null);
    UI.hidePanels();
    this.clearSelection();
  }

  togglePause() {
    if (this.gameEnded) return;
    this.paused = !this.paused;
    Audio.click();
    UI.showPause(this.paused);
    if (this.paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
  }

  restartMission() {
    Audio.click();
    this.paused = false;
    UI.showPause(false);
    UI.hideEndScreen();
    this.tweens.resumeAll();
    this.scene.restart();
  }

  quitToMenu() {
    Audio.click();
    this.paused = false;
    this.tweens.resumeAll();
    this.scene.start('MenuScene');
  }

  // ============================== Spawning & kills ==============================

  spawnEnemy(type, side) {
    let resolved = side;
    if (side === 'mixed') {
      this.mixedSideFlip = !this.mixedSideFlip;
      resolved = (this.mixedSideFlip && Math.random() < 0.75) ? 'left' : 'right';
    }
    const e = new Enemy(this, type, resolved, diffMults(this.waveNumber));
    this.enemies.push(e);
    if (e.isBoss) this.boss = e;
    return e;
  }

  onEnemyKilled(enemy) {
    this.money += enemy.reward;
    this.score += enemy.reward * 10;
    this.stats.kills += 1;
    this.effects.floatText(enemy.x, enemy.y - enemy.radius - 26, `+$${enemy.reward}`, '#ffc94d', 14);
  }

  onBossDown(x, y) {
    this.boss = null;
    UI.setBossBar(null);
    UI.showMessage('☠ WAR RIG DESTROYED!', 2600);
    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(150 + i * 200, () => {
        this.effects.explosion(x + (Math.random() - 0.5) * 160, y - Math.random() * 60, 70, true);
      });
    }
  }

  onBossPhase(phase) {
    this.effects.shake(0.008, 350);
    if (phase === 2) UI.showMessage('⚠ WAR RIG: Reinforcements incoming!', 2400);
    if (phase === 3) UI.showMessage('🔥 WAR RIG ENRAGED — ramming speed and missiles!', 2800);
  }

  // ============================== Damage ==============================

  damageCar(car, rawDmg, ap = 0) {
    if (car.destroyed || this.gameEnded) return;
    let dmg = rawDmg;

    // Shields absorb first.
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, dmg);
      this.shield -= absorbed;
      dmg -= absorbed;
      this.shieldDelay = SHIELD_RECHARGE_DELAY;
      this.effects.sparks(car.x, car.body.y - 26);
      Audio.shieldHit();
      this.pulseShield();
      if (dmg <= 0) return;
    }

    const final = Math.max(Math.round(dmg + ap - car.armor), MIN_DAMAGE);
    car.health -= final;
    this.train.flash(car);
    Audio.trainHit();
    this.effects.floatText(car.x, car.body.y - 42, `-${final}`, '#ff6b5e', 13);
    if (final >= 35) this.effects.shake(0.009, 200);

    if (car.health <= 0) this.destroyCar(car);
  }

  destroyCar(car) {
    car.health = 0;
    car.destroyed = true;
    this.train.setDestroyedVisual(car, true);
    this.effects.explosion(car.x, car.body.y, 64, true);
    UI.showMessage(`💥 ${car.name} destroyed!`, 2000);
    if (this.selectedSlot && this.selectedSlot.car === car) this.clearSelection();
    if (this.selectedCar === car) this.refreshCarPanel();
    if (car.critical) this.defeat();
  }

  // Area damage against enemies (rockets, flak bursts, artillery).
  explodeAt(x, y, radius, damage, ap, hitAir, hitGround) {
    this.effects.explosion(x, y, radius >= 70 ? 70 : Math.max(28, radius * 0.7), radius >= 100);
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.flying && !hitAir) continue;
      if (!e.flying && !hitGround) continue;
      if (dist(x, y, e.x, e.y) <= radius + e.radius) e.takeDamage(damage, ap);
    }
  }

  // ============================== Selection / panels ==============================

  clearSelection() {
    this.selectedSlot = null;
    this.selectedCar = null;
    if (this.state === STATES.UPGRADE_MENU) this.state = STATES.BUILD_PHASE;
    UI.hidePanels();
  }

  onSlotClicked(slot) {
    if (this.awaitingTarget || this.paused || this.gameEnded) return;
    Audio.click();
    if (slot.car.destroyed) {
      UI.showMessage('Car destroyed — rebuild the car first', 1600);
      return;
    }
    this.selectedSlot = slot;
    this.selectedCar = null;
    if (slot.module) this.openModulePanel(slot.module);
    else this.openBuildPanel(slot);
  }

  onCarClicked(car) {
    if (this.awaitingTarget || this.paused || this.gameEnded) return;
    Audio.click();
    this.selectedCar = car;
    this.selectedSlot = null;
    this.refreshCarPanel();
  }

  openBuildPanel(slot) {
    const items = Object.values(MODULE_DEFS)
      .filter((d) => !slot.allows || slot.allows.includes(d.key))
      .map((d) => ({
        key: d.key,
        icon: d.icon,
        name: d.name,
        cost: d.cost,
        desc: d.desc,
        locked: !!(d.unlock && !this.unlocked.has(d.unlock)),
        lockText: d.unlockText || '',
        affordable: this.money >= d.cost,
      }));
    UI.showBuildPanel(`Build on ${slot.car.name}`, items);
  }

  buildModule(key) {
    const slot = this.selectedSlot;
    const def = MODULE_DEFS[key];
    if (!slot || slot.module || !def || this.money < def.cost) return;
    if (slot.allows && !slot.allows.includes(key)) return;
    this.money -= def.cost;
    const m = new Module(this, slot, key);
    slot.module = m;
    slot.occupied = true;
    slot.marker.setAlpha(0);
    if (key === 'shield') this.shield += m.shieldAmount; // comes online charged
    Audio.build();
    this.effects.floatText(slot.x, slot.y - 22, `-$${def.cost}`, '#ff6b5e', 13);
    this.effects.burst(slot.x, slot.y, { count: 6, tint: 0xffe08a, speed: 70, life: 350, scale: 0.4 });
    this.openModulePanel(m);
  }

  openModulePanel(m) {
    this.state = this.state === STATES.BUILD_PHASE ? STATES.UPGRADE_MENU : this.state;
    const lines = [];
    lines.push(`<span class="stat-line">Level: <b>${m.level} / 3</b></span>`);
    if (m.isWeapon) {
      if (m.def.beam) lines.push(`<span class="stat-line">DPS: <b>${Math.round(m.dps)}</b></span>`);
      else {
        lines.push(`<span class="stat-line">Damage: <b>${Math.round(m.damage)}</b></span>`);
        lines.push(`<span class="stat-line">Fire rate: <b>${m.fireRate.toFixed(2)}/s</b></span>`);
      }
      lines.push(`<span class="stat-line">Range: <b>${Math.round(m.range)}</b></span>`);
      lines.push(`<span class="stat-line">Armor piercing: <b>${m.ap}</b></span>`);
      if (m.splash) lines.push(`<span class="stat-line">Splash: <b>${m.splash}</b></span>`);
      lines.push(`<span class="stat-line">Targets: <b>${m.def.air && m.def.ground ? 'Air + Ground' : m.def.air ? 'Air only' : 'Ground only'}</b></span>`);
    } else if (m.key === 'repair') {
      lines.push(`<span class="stat-line">Repair rate: <b>${m.repairRate.toFixed(1)} hp/s</b></span>`);
      lines.push(`<span class="stat-line">Range: <b>adjacent cars</b></span>`);
    } else {
      lines.push(`<span class="stat-line">Shield: <b>${Math.round(m.shieldAmount)}</b></span>`);
      lines.push(`<span class="stat-line">Recharge: <b>${m.rechargeRate.toFixed(1)}/s</b></span>`);
      lines.push(`<span class="stat-line">Affects: <b>whole train</b></span>`);
    }
    UI.showModulePanel({
      title: `${m.def.icon} ${m.def.name} — ${m.slot.car.name}`,
      statsHTML: lines.join(''),
      upgradeText: m.canUpgrade() ? `⬆ Upgrade $${m.upgradeCost}` : '★ Max Level',
      upgradeEnabled: m.canUpgrade() && this.money >= m.upgradeCost,
      targetModeText: m.isWeapon ? `Target: ${m.targetMode}` : null,
      sellText: `Sell +$${m.sellValue()}`,
    });
  }

  upgradeSelected() {
    const m = this.selectedSlot && this.selectedSlot.module;
    if (!m || !m.canUpgrade()) return;
    if (this.money < m.upgradeCost) {
      UI.showMessage('Not enough money', 1300);
      return;
    }
    const spent = m.upgrade();
    this.money -= spent;
    Audio.upgrade();
    this.effects.floatText(m.x, m.y - 26, `LEVEL ${m.level}!`, '#ffc94d', 15);
    this.effects.burst(m.x, m.y, { count: 8, tint: 0xffc94d, speed: 90, life: 400, scale: 0.45 });
    this.openModulePanel(m);
  }

  sellSelected() {
    const slot = this.selectedSlot;
    const m = slot && slot.module;
    if (!m) return;
    const refund = m.sellValue();
    this.money += refund;
    m.destroySprites();
    slot.module = null;
    slot.occupied = false;
    if (!slot.car.destroyed) slot.marker.setAlpha(1);
    Audio.sell();
    this.effects.floatText(slot.x, slot.y - 22, `+$${refund}`, '#6fe06f', 13);
    this.clearSelection();
    if (this.state === STATES.UPGRADE_MENU) this.state = STATES.BUILD_PHASE;
  }

  cycleTargetMode() {
    const m = this.selectedSlot && this.selectedSlot.module;
    if (!m || !m.isWeapon) return;
    const idx = TARGET_MODES.indexOf(m.targetMode);
    m.targetMode = TARGET_MODES[(idx + 1) % TARGET_MODES.length];
    Audio.click();
    this.openModulePanel(m);
  }

  refreshCarPanel() {
    const car = this.selectedCar;
    if (!car) return;
    const lines = [];
    lines.push(`<span class="stat-line">Hull: <b>${Math.max(0, Math.ceil(car.health))} / ${car.maxHealth}</b></span>`);
    lines.push(`<span class="stat-line">Armor: <b>${car.armor}</b></span>`);
    lines.push(`<span class="stat-line">Slots: <b>${car.slots.length}</b></span>`);
    lines.push(`<span class="stat-line">Status: <b>${car.destroyed ? '💀 DESTROYED' : car.health < car.maxHealth * 0.5 ? '🔥 Damaged' : '✔ Operational'}</b></span>`);
    if (car.critical) lines.push('<span class="stat-line" style="grid-column:1/-1">⚠ If the Engine is destroyed, the mission is lost.</span>');

    let repairText, repairEnabled;
    if (car.destroyed) {
      const cost = Math.floor(car.maxHealth * 0.7);
      repairText = `🛠 Rebuild $${cost}`;
      repairEnabled = this.money >= cost;
    } else {
      const missing = Math.ceil(car.maxHealth - car.health);
      const cost = Math.ceil(missing * REPAIR_COST_PER_HP);
      repairText = missing > 0 ? `🔧 Repair $${cost}` : '✔ Fully repaired';
      repairEnabled = missing > 0 && this.money >= cost;
    }
    UI.showCarPanel({ title: `🚃 ${car.name}`, statsHTML: lines.join(''), repairText, repairEnabled });
  }

  repairSelectedCar() {
    const car = this.selectedCar;
    if (!car) return;
    if (car.destroyed) {
      const cost = Math.floor(car.maxHealth * 0.7);
      if (this.money < cost) return;
      this.money -= cost;
      car.destroyed = false;
      car.health = Math.round(car.maxHealth * 0.5);
      this.train.setDestroyedVisual(car, false);
      this.effects.floatText(car.x, car.body.y - 44, 'REBUILT!', '#6fe06f', 15);
    } else {
      const missing = Math.ceil(car.maxHealth - car.health);
      const cost = Math.ceil(missing * REPAIR_COST_PER_HP);
      if (missing <= 0 || this.money < cost) return;
      this.money -= cost;
      car.health = car.maxHealth;
      this.effects.floatText(car.x, car.body.y - 44, 'REPAIRED!', '#6fe06f', 15);
    }
    Audio.repair();
    this.effects.burst(car.x, car.body.y - 16, { count: 8, tint: 0x6fe06f, speed: 70, life: 450, scale: 0.45, up: true });
    this.refreshCarPanel();
  }

  // ============================== Abilities ==============================

  useAbility(i) {
    if (this.gameEnded || this.paused) return;
    const ab = this.abilities[i];
    if (!ab) return;

    if (ab.def.needsTarget) {
      if (this.awaitingTarget) {
        this.awaitingTarget = false;
        this.crosshair.setVisible(false);
        UI.setTargetHint(false);
        return;
      }
      if (ab.cd > 0) { UI.showMessage(`${ab.def.name} recharging…`, 1100); return; }
      this.awaitingTarget = true;
      UI.setTargetHint(true);
      Audio.click();
      return;
    }

    if (ab.cd > 0) { UI.showMessage(`${ab.def.name} recharging…`, 1100); return; }
    ab.cd = ab.def.cooldown;

    if (ab.def.key === 'erepair') {
      for (const car of this.train.aliveCars()) {
        car.health = Math.min(car.maxHealth, car.health + car.maxHealth * 0.2);
        this.effects.burst(car.x, car.body.y - 16, { count: 5, tint: 0x6fe06f, speed: 60, life: 450, scale: 0.4, up: true });
      }
      UI.showMessage('🔧 Emergency repairs! +20% hull on all cars', 1800);
      Audio.repair();
    } else if (ab.def.key === 'boost') {
      this.speedMult = 1.7;
      this.boostTimer = 5;
      UI.showMessage('⚡ Speed boost!', 1500);
      Audio.boost();
    } else if (ab.def.key === 'emp') {
      let hit = 0;
      for (const e of this.enemies) {
        if (e.dead || e.isBoss || e.type === 'raider') continue;
        e.stun(3);
        hit += 1;
      }
      this.cameras.main.flash(350, 110, 180, 255);
      UI.showMessage(`🌀 EMP blast! ${hit} enemies stunned`, 1800);
      Audio.emp();
    }
  }

  fireArtillery(x, y) {
    const ab = this.abilities.find((a) => a.def.key === 'artillery');
    this.awaitingTarget = false;
    this.crosshair.setVisible(false);
    UI.setTargetHint(false);
    if (!ab || ab.cd > 0) return;
    ab.cd = ab.def.cooldown;
    Audio.rocket();
    this.effects.floatText(x, y - 20, '☄ INCOMING', '#ffc94d', 15);
    this.pendingStrikes.push({ x, y, t: 0.7 });
    this.pendingStrikes.push({ x: x - 50, y: y + 16, t: 1.0 });
    this.pendingStrikes.push({ x: x + 46, y: y - 12, t: 1.3 });
  }

  updateAbilities(dt) {
    for (const ab of this.abilities) ab.cd = Math.max(0, ab.cd - dt);
    if (this.boostTimer > 0) {
      this.boostTimer -= dt;
      if (this.boostTimer <= 0) this.speedMult = 1;
    }
    for (const s of this.pendingStrikes) {
      s.t -= dt;
      if (s.t <= 0) {
        s.done = true;
        this.explodeAt(s.x, s.y, 140, 120, 8, true, true);
        this.effects.shake(0.01, 220);
      }
    }
    this.pendingStrikes = this.pendingStrikes.filter((s) => !s.done);
  }

  // ============================== Shields ==============================

  *allModules() {
    for (const car of this.train.cars) {
      for (const slot of car.slots) {
        if (slot.module) yield slot.module;
      }
    }
  }

  updateShield(dt) {
    let max = 0, recharge = 0;
    for (const m of this.allModules()) {
      if (m.key === 'shield' && !m.disabled) {
        max += m.shieldAmount;
        recharge += m.rechargeRate;
      }
    }
    this.shieldMax = max;
    if (max <= 0) {
      this.shield = 0;
      this.shieldDome.setVisible(false);
      return;
    }
    this.shield = Math.min(this.shield, max);
    this.shieldDelay -= dt;
    if (this.shieldDelay <= 0 && this.shield < max) {
      this.shield = Math.min(max, this.shield + recharge * dt);
    }
    const frac = this.shield / max;
    this.shieldDome.setVisible(this.shield > 1);
    if (!this.tweens.isTweening(this.shieldDome)) {
      this.shieldDome.setAlpha(0.22 + frac * 0.4);
    }
  }

  pulseShield() {
    this.shieldDome.setAlpha(1);
    this.tweens.add({ targets: this.shieldDome, alpha: 0.4, duration: 220 });
  }

  // ============================== Main loop ==============================

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    if (this.paused) return;

    // HUD keeps updating even after the game ends (final money/score display).
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.1;
      this.syncHUD();
    }

    if (this.gameEnded) {
      this.barG.clear();
      this.fxG.clear();
      return;
    }

    // Train speed (engine damage slows the train; boss presence drags it).
    const engine = this.train.engineCar;
    const engRatio = Math.max(0, engine.health / engine.maxHealth);
    this.curTrainSpeed = BASE_TRAIN_SPEED * (0.45 + 0.55 * engRatio) * this.speedMult
      * (this.state === STATES.BOSS_WAVE ? 0.85 : 1);

    // Parallax scroll.
    const ts = this.curTrainSpeed;
    this.bgMountains.tilePositionX += ts * 0.15 * dt;
    this.bgDunes.tilePositionX += ts * 0.45 * dt;
    this.bgGround.tilePositionX += ts * dt;
    this.bgTrack.tilePositionX += ts * dt;

    this.train.update(dt);
    this.waveMgr.update(dt);

    for (const e of this.enemies) e.update(dt);
    for (const m of this.allModules()) m.update(dt);
    this.projectiles.update(dt);

    this.updateShield(dt);
    this.updateAbilities(dt);

    this.enemies = this.enemies.filter((e) => !e.dead);

    if ((this.state === STATES.WAVE_ACTIVE || this.state === STATES.BOSS_WAVE) && this.waveMgr.cleared) {
      this.onWaveComplete();
    }
    if (this.state === STATES.WAVE_COMPLETE) {
      this.waveCompleteTimer -= dt;
      if (this.waveCompleteTimer <= 0) this.enterBuildPhase();
    }

    // Artillery targeting crosshair follows the pointer.
    if (this.awaitingTarget) {
      const p = this.input.activePointer;
      this.crosshair.setVisible(true).setPosition(p.worldX, p.worldY);
    } else {
      this.crosshair.setVisible(false);
    }

    this.drawOverlays(dt);
    this.drawBars();
  }

  drawOverlays(dt) {
    const g = this.fxG;
    g.clear();

    // Laser beams.
    for (const m of this.allModules()) {
      if (m.laserTarget && !m.laserTarget.dead) {
        const tip = m.barrelTip();
        const t = m.laserTarget;
        g.lineStyle(5, 0xb05cff, 0.3);
        g.lineBetween(tip.x, tip.y, t.x, t.y);
        g.lineStyle(2, 0xf0d8ff, 0.95);
        g.lineBetween(tip.x, tip.y, t.x, t.y);
        if (Math.random() < dt * 24) {
          this.effects.burst(t.x, t.y, { count: 2, tint: 0xb05cff, speed: 80, life: 220, scale: 0.35 });
        }
      }
    }

    // Selection feedback.
    if (this.selectedSlot) {
      const s = this.selectedSlot;
      g.lineStyle(2, 0xffe08a, 0.9);
      g.strokeCircle(s.x, s.y, 22);
      const m = s.module;
      if (m && m.isWeapon) {
        g.lineStyle(1.5, 0xffe08a, 0.45);
        g.strokeCircle(m.x, m.y, m.range);
      }
    }
    if (this.selectedCar) {
      const c = this.selectedCar;
      g.lineStyle(2, 0x6fc3ff, 0.9);
      g.strokeRect(c.x - c.width / 2 - 4, c.body.y - 40, c.width + 8, 80);
    }
  }

  drawBars() {
    const g = this.barG;
    g.clear();

    // Train car health bars.
    for (const car of this.train.cars) {
      const w = car.width - 26;
      const x = car.x - w / 2;
      const y = CAR_BODY_Y - 54;
      g.fillStyle(0x000000, 0.6);
      g.fillRect(x - 1, y - 1, w + 2, 7);
      if (car.destroyed) {
        g.fillStyle(0x552222, 1);
        g.fillRect(x, y, w, 5);
      } else {
        const frac = Math.max(0, car.health / car.maxHealth);
        const color = frac > 0.5 ? 0x6fe06f : frac > 0.25 ? 0xffc94d : 0xff6b5e;
        g.fillStyle(color, 1);
        g.fillRect(x, y, w * frac, 5);
      }
    }

    // Train-wide shield bar.
    if (this.shieldMax > 0) {
      const first = this.train.cars[this.train.cars.length - 1];
      const last = this.train.cars[0];
      const x0 = first.x - first.width / 2;
      const x1 = last.x + last.width / 2;
      g.fillStyle(0x000000, 0.6);
      g.fillRect(x0, CAR_BODY_Y - 66, x1 - x0, 6);
      g.fillStyle(0x58b6ff, 1);
      g.fillRect(x0, CAR_BODY_Y - 66, (x1 - x0) * (this.shield / this.shieldMax), 6);
    }

    // Module level pips.
    for (const m of this.allModules()) {
      if (m.level > 1) {
        g.fillStyle(0xffc94d, 1);
        for (let i = 0; i < m.level - 1; i++) {
          g.fillRect(m.x - 8 + i * 8, m.y - 24, 5, 5);
        }
      }
    }

    // Enemy health bars (shown once damaged; boss uses the DOM bar).
    for (const e of this.enemies) {
      if (e.dead || e.isBoss || e.health >= e.maxHealth) continue;
      const w = Math.max(26, e.radius * 2);
      const x = e.x - w / 2;
      const y = e.y - e.radius - 10;
      g.fillStyle(0x000000, 0.6);
      g.fillRect(x - 1, y - 1, w + 2, 5);
      const frac = Math.max(0, e.health / e.maxHealth);
      g.fillStyle(frac > 0.5 ? 0x6fe06f : frac > 0.25 ? 0xffc94d : 0xff6b5e, 1);
      g.fillRect(x, y, w * frac, 3);
    }
  }

  syncHUD() {
    const engine = this.train.engineCar;
    let selectedText = null;
    if (this.selectedSlot) {
      const m = this.selectedSlot.module;
      selectedText = m
        ? `${m.def.name} Lv${m.level} · ${this.selectedSlot.car.name}`
        : `Empty slot · ${this.selectedSlot.car.name}`;
    } else if (this.selectedCar) {
      selectedText = this.selectedCar.name;
    }

    UI.updateHUD({
      money: Math.floor(this.money),
      score: this.score,
      waveText: `${this.waveNumber}/${TOTAL_WAVES}`,
      speed: this.gameEnded ? 0 : Math.round(this.curTrainSpeed),
      enginePct: Math.max(0, Math.round((engine.health / engine.maxHealth) * 100)),
      selectedText,
    });

    UI.updateAbilities(this.abilities.map((ab) => ({
      ready: ab.cd <= 0,
      cdFrac: ab.def.cooldown > 0 ? ab.cd / ab.def.cooldown : 0,
      cdLeft: ab.cd,
      armed: ab.def.needsTarget && this.awaitingTarget,
    })));

    if (this.boss && !this.boss.dead) {
      UI.setBossBar(Math.max(0, this.boss.health / this.boss.maxHealth));
    }
  }
}
