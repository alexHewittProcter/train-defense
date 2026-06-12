// ============================================================
// Train Defense — central data tables and balance constants
// ============================================================

export const GAME_W = 1280;
export const GAME_H = 720;

export const TRACK_Y = 565;          // rail top
export const CAR_BODY_Y = 532;       // train car body centre
export const CAR_ROOF_Y = 496;       // turret / slot height
export const GROUND_MIN_Y = 600;     // ground enemy lanes (foreground)
export const GROUND_MAX_Y = 655;

export const STARTING_MONEY = 300;
export const BASE_TRAIN_SPEED = 90;
export const REPAIR_COST_PER_HP = 0.5;
export const MIN_DAMAGE = 1;
export const MAX_MODULE_LEVEL = 3;
export const SELL_REFUND = 0.75;
export const SHIELD_RECHARGE_DELAY = 3;
export const TOTAL_WAVES = 10;

export const STATES = {
  BOOT: 'BOOT',
  MAIN_MENU: 'MAIN_MENU',
  MISSION_START: 'MISSION_START',
  BUILD_PHASE: 'BUILD_PHASE',
  WAVE_ACTIVE: 'WAVE_ACTIVE',
  WAVE_COMPLETE: 'WAVE_COMPLETE',
  UPGRADE_MENU: 'UPGRADE_MENU',
  BOSS_WAVE: 'BOSS_WAVE',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
  PAUSED: 'PAUSED',
};

// Train cars, ordered front (right) to back (left).
export const CAR_DEFS = [
  { type: 'engine', name: 'Engine', health: 500, armor: 6, slots: 1, width: 132, tex: 'car_engine', critical: true },
  { type: 'gun', name: 'Gun Car', health: 350, armor: 4, slots: 2, width: 112, tex: 'car_gun', slotAllows: ['machinegun', 'cannon', 'flak', 'rocket', 'laser'] },
  { type: 'cargo', name: 'Cargo Car', health: 320, armor: 3, slots: 1, width: 112, tex: 'car_cargo' },
  { type: 'repair', name: 'Repair Car', health: 280, armor: 2, slots: 1, width: 112, tex: 'car_repair', slotAllows: ['repair', 'shield'] },
  { type: 'armour', name: 'Armour Car', health: 450, armor: 8, slots: 1, width: 112, tex: 'car_armour' },
];

export const TARGET_MODES = ['First', 'Closest', 'Strongest', 'Weakest', 'Air Priority', 'Ground Priority'];

export const MODULE_DEFS = {
  machinegun: {
    key: 'machinegun', name: 'Machine Gun', icon: '🔫', cost: 80,
    range: 220, damage: 8, fireRate: 5, projectileSpeed: 550, ap: 0, splash: 0,
    ground: true, air: true, projectileTex: 'p_bullet', barrelTex: 'barrel_machinegun',
    desc: 'Fast firing. Shreds raiders, bikers and drones. Weak vs armor.',
  },
  cannon: {
    key: 'cannon', name: 'Cannon', icon: '💣', cost: 130,
    range: 280, damage: 40, fireRate: 0.8, projectileSpeed: 350, ap: 5, splash: 0,
    ground: true, air: false, projectileTex: 'p_shell', barrelTex: 'barrel_cannon',
    desc: 'Heavy ground gun. Cracks trucks and tanks. Cannot hit air.',
  },
  flak: {
    key: 'flak', name: 'Flak Gun', icon: '🎆', cost: 140,
    range: 300, damage: 24, fireRate: 1.5, projectileSpeed: 420, ap: 2, splash: 45,
    ground: false, air: true, projectileTex: 'p_flak', barrelTex: 'barrel_flak',
    unlock: 'flak', unlockText: 'Survive wave 3 to unlock',
    desc: 'Dedicated anti-air with burst splash. Cannot hit ground.',
  },
  rocket: {
    key: 'rocket', name: 'Rocket Launcher', icon: '🚀', cost: 220,
    range: 330, damage: 55, fireRate: 0.5, projectileSpeed: 260, ap: 4, splash: 75,
    ground: true, air: true, projectileTex: 'p_rocket', barrelTex: 'barrel_rocket',
    unlock: 'rocket', unlockText: 'Survive wave 5 to unlock',
    desc: 'Slow rockets with large splash. Devastates groups.',
  },
  laser: {
    key: 'laser', name: 'Laser Turret', icon: '🔆', cost: 280,
    range: 260, dps: 60, ap: 10, beam: true, splash: 0,
    ground: true, air: true, barrelTex: 'barrel_laser',
    unlock: 'laser', unlockText: 'Win a mission to unlock',
    desc: 'Continuous precision beam. Melts armored targets.',
  },
  repair: {
    key: 'repair', name: 'Repair Module', icon: '🔧', cost: 150,
    utility: true, repairRate: 12, barrelTex: 'mod_repair',
    desc: 'Slowly repairs this car and its neighbours over time.',
  },
  shield: {
    key: 'shield', name: 'Shield Generator', icon: '🛡', cost: 250,
    utility: true, shieldAmount: 150, rechargeRate: 8, barrelTex: 'mod_shield',
    desc: 'Projects a train-wide shield that absorbs damage before hull.',
  },
};

export const ENEMY_DEFS = {
  raider: {
    key: 'raider', name: 'Raider', health: 35, speed: 120, damage: 8, armor: 0, reward: 8,
    flying: false, attackRange: 38, fireInterval: 1.0, behaviour: 'runToTrain',
    tex: 'e_raider', radius: 16,
  },
  biker: {
    key: 'biker', name: 'Biker', health: 60, speed: 150, damage: 14, armor: 1, reward: 14,
    flying: false, attackRange: 180, fireInterval: 1.5, behaviour: 'rideAlongsideAndShoot',
    tex: 'e_biker', radius: 17,
  },
  truck: {
    key: 'truck', name: 'Armoured Truck', health: 180, speed: 75, damage: 28, armor: 8, reward: 35,
    flying: false, attackRange: 240, fireInterval: 2.4, behaviour: 'chaseAndFire',
    tex: 'e_truck', radius: 26,
  },
  buggy: {
    key: 'buggy', name: 'Demolition Buggy', health: 90, speed: 130, damage: 80, armor: 2, reward: 25,
    flying: false, attackRange: 28, fireInterval: 1, behaviour: 'ramTrain',
    tex: 'e_buggy', radius: 17,
  },
  tank: {
    key: 'tank', name: 'Tank', health: 380, speed: 45, damage: 45, armor: 16, reward: 75,
    flying: false, attackRange: 280, fireInterval: 3.2, behaviour: 'heavyCannonAttack',
    tex: 'e_tank', radius: 30,
  },
  drone: {
    key: 'drone', name: 'Drone', health: 45, speed: 140, damage: 10, armor: 0, reward: 15,
    flying: true, attackRange: 250, fireInterval: 1.2, behaviour: 'flyByShoot',
    tex: 'e_drone', radius: 14,
  },
  heli: {
    key: 'heli', name: 'Helicopter', health: 130, speed: 90, damage: 24, armor: 4, reward: 40,
    flying: true, attackRange: 260, fireInterval: 2.0, behaviour: 'hoverAndFire',
    tex: 'e_heli', radius: 22,
  },
  bomber: {
    key: 'bomber', name: 'Bomber', health: 220, speed: 70, damage: 60, armor: 6, reward: 65,
    flying: true, attackRange: 60, fireInterval: 2.2, behaviour: 'dropBombs',
    tex: 'e_bomber', radius: 26,
  },
  boss: {
    key: 'boss', name: 'Armoured War Rig', health: 1600, speed: 45, damage: 45, armor: 14, reward: 500,
    flying: false, attackRange: 320, fireInterval: 2.5, behaviour: 'boss',
    tex: 'e_boss', radius: 60,
  },
};

// Wave definitions. Each group: { type, count, interval, delay, side }
// side: 'left' (behind train), 'right' (ahead), 'mixed', 'sky', 'boss'
export const WAVES = [
  {
    name: 'Raider Swarm', rewardBonus: 75,
    enemies: [{ type: 'raider', count: 8, interval: 1.4, delay: 1, side: 'mixed' }],
  },
  {
    name: 'Raiders & Bikers', rewardBonus: 100,
    enemies: [
      { type: 'raider', count: 8, interval: 1.3, delay: 1, side: 'mixed' },
      { type: 'biker', count: 4, interval: 2.2, delay: 4, side: 'mixed' },
    ],
  },
  {
    name: 'Eyes in the Sky', rewardBonus: 125,
    enemies: [
      { type: 'biker', count: 5, interval: 2.0, delay: 1, side: 'mixed' },
      { type: 'drone', count: 5, interval: 2.4, delay: 5, side: 'sky' },
    ],
  },
  {
    name: 'Armoured Convoy', rewardBonus: 150,
    enemies: [
      { type: 'truck', count: 3, interval: 5.0, delay: 2, side: 'mixed' },
      { type: 'raider', count: 10, interval: 1.2, delay: 1, side: 'mixed' },
    ],
  },
  {
    name: 'Combined Assault', rewardBonus: 180,
    enemies: [
      { type: 'drone', count: 6, interval: 2.0, delay: 1, side: 'sky' },
      { type: 'heli', count: 2, interval: 6.0, delay: 8, side: 'sky' },
      { type: 'truck', count: 2, interval: 6.0, delay: 4, side: 'mixed' },
      { type: 'biker', count: 4, interval: 2.0, delay: 2, side: 'mixed' },
    ],
  },
  {
    name: 'Demolition Derby', rewardBonus: 210,
    enemies: [
      { type: 'buggy', count: 5, interval: 3.2, delay: 2, side: 'mixed' },
      { type: 'biker', count: 5, interval: 2.0, delay: 1, side: 'mixed' },
      { type: 'raider', count: 6, interval: 1.4, delay: 6, side: 'mixed' },
    ],
  },
  {
    name: 'Death From Above', rewardBonus: 240,
    enemies: [
      { type: 'bomber', count: 3, interval: 7.0, delay: 3, side: 'sky' },
      { type: 'drone', count: 8, interval: 1.8, delay: 1, side: 'sky' },
      { type: 'heli', count: 2, interval: 8.0, delay: 6, side: 'sky' },
    ],
  },
  {
    name: 'Steel Wall', rewardBonus: 280,
    enemies: [
      { type: 'tank', count: 2, interval: 12.0, delay: 2, side: 'mixed' },
      { type: 'truck', count: 4, interval: 5.0, delay: 4, side: 'mixed' },
      { type: 'buggy', count: 3, interval: 4.0, delay: 8, side: 'mixed' },
    ],
  },
  {
    name: 'All-Out War', rewardBonus: 330,
    enemies: [
      { type: 'tank', count: 2, interval: 14.0, delay: 4, side: 'mixed' },
      { type: 'heli', count: 3, interval: 7.0, delay: 2, side: 'sky' },
      { type: 'bomber', count: 2, interval: 10.0, delay: 10, side: 'sky' },
      { type: 'biker', count: 6, interval: 2.0, delay: 1, side: 'mixed' },
      { type: 'buggy', count: 4, interval: 4.5, delay: 6, side: 'mixed' },
      { type: 'drone', count: 6, interval: 2.4, delay: 3, side: 'sky' },
    ],
  },
  {
    name: 'THE ARMOURED WAR RIG', rewardBonus: 500, boss: true,
    enemies: [
      { type: 'boss', count: 1, interval: 1, delay: 3, side: 'boss' },
      { type: 'drone', count: 4, interval: 3.0, delay: 8, side: 'sky' },
      { type: 'raider', count: 6, interval: 2.5, delay: 12, side: 'mixed' },
    ],
  },
];

export const ABILITIES = [
  { key: 'artillery', name: 'Artillery', icon: '☄', cooldown: 30, needsTarget: true, desc: 'Call a strike on a target area' },
  { key: 'erepair', name: 'Repair All', icon: '🔧', cooldown: 45, desc: 'Repair all cars by 20%' },
  { key: 'boost', name: 'Boost', icon: '⚡', cooldown: 35, desc: 'Train speeds up for 5s' },
  { key: 'emp', name: 'EMP', icon: '🌀', cooldown: 40, desc: 'Stun vehicles and aircraft for 3s' },
];

export function diffMults(waveNumber) {
  return {
    hp: 1 + waveNumber * 0.09,
    dmg: 1 + waveNumber * 0.07,
    spd: 1 + waveNumber * 0.02,
    reward: 1 + waveNumber * 0.035,
  };
}

export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}
