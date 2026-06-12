import Phaser from 'phaser';

// Generates every texture in the game procedurally with Phaser Graphics.
// All ground vehicles are drawn facing LEFT (approaching the train from the
// right/ahead side); left-side spawns flip with setFlipX(true).

function tex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

export function createAllTextures(scene) {
  // ---------------- Background ----------------
  tex(scene, 'bg_sky', 8, 720, (g) => {
    const top = Phaser.Display.Color.ValueToColor(0x8ec9e8);
    const bot = Phaser.Display.Color.ValueToColor(0xf6cf95);
    for (let y = 0; y < 720; y += 4) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bot, 720, y);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      g.fillRect(0, y, 8, 4);
    }
  });

  tex(scene, 'bg_mountains', 512, 180, (g) => {
    g.fillStyle(0x9a7657, 1);
    const pts = [[0, 180], [0, 110], [50, 60], [95, 120], [150, 40], [205, 115], [250, 75], [300, 130], [355, 55], [410, 110], [460, 70], [512, 120], [512, 180]];
    g.fillPoints(pts.map(([x, y]) => new Phaser.Geom.Point(x, y)), true);
    g.fillStyle(0x86644a, 1);
    const pts2 = [[0, 180], [30, 130], [90, 160], [160, 105], [230, 160], [290, 120], [370, 165], [440, 115], [512, 155], [512, 180]];
    g.fillPoints(pts2.map(([x, y]) => new Phaser.Geom.Point(x, y)), true);
  });

  tex(scene, 'bg_dunes', 512, 110, (g) => {
    g.fillStyle(0xd9a967, 1);
    g.fillRect(0, 40, 512, 70);
    g.fillStyle(0xd9a967, 1);
    for (let x = 0; x <= 512; x += 64) g.fillEllipse(x + 32, 44, 110, 50);
    g.fillStyle(0xc89554, 0.7);
    for (let x = 0; x <= 512; x += 90) g.fillEllipse(x + 50, 70, 130, 36);
  });

  tex(scene, 'bg_ground', 256, 170, (g) => {
    g.fillStyle(0xc08f4e, 1);
    g.fillRect(0, 0, 256, 170);
    g.fillStyle(0xae7e41, 1);
    for (let i = 0; i < 42; i++) {
      const x = (i * 67) % 256, y = (i * 41) % 170;
      g.fillEllipse(x, y, 14 + (i % 4) * 5, 5);
    }
    g.fillStyle(0xd2a163, 0.8);
    for (let i = 0; i < 24; i++) {
      const x = (i * 91 + 30) % 256, y = (i * 53 + 20) % 170;
      g.fillEllipse(x, y, 8, 3);
    }
  });

  tex(scene, 'bg_track', 128, 34, (g) => {
    // sleepers
    g.fillStyle(0x5d4630, 1);
    for (let x = 4; x < 128; x += 22) g.fillRect(x, 8, 12, 22);
    // rails
    g.fillStyle(0x8d8d96, 1);
    g.fillRect(0, 10, 128, 4);
    g.fillRect(0, 24, 128, 4);
    g.fillStyle(0xb9b9c2, 1);
    g.fillRect(0, 10, 128, 1);
    g.fillRect(0, 24, 128, 1);
  });

  // ---------------- Train cars ----------------
  tex(scene, 'car_engine', 132, 72, (g) => {
    g.fillStyle(0x22272e, 1);                       // chassis
    g.fillRect(4, 56, 124, 10);
    g.fillStyle(0x9b2f24, 1);                       // boiler body
    g.fillRect(10, 24, 86, 34);
    g.fillStyle(0xb3392c, 1);
    g.fillRect(10, 24, 86, 10);
    g.fillStyle(0x7c241b, 1);                       // cab
    g.fillRect(88, 10, 38, 48);
    g.fillStyle(0xbfe3ee, 1);                       // cab window
    g.fillRect(96, 18, 22, 16);
    g.fillStyle(0x2c2c30, 1);                       // chimney
    g.fillRect(20, 6, 14, 20);
    g.fillRect(16, 2, 22, 6);
    g.fillStyle(0x3a3f46, 1);                       // cow catcher (front = right)
    g.fillTriangle(126, 38, 132, 66, 118, 66);
    g.fillStyle(0xffd24d, 1);                       // headlamp
    g.fillCircle(124, 30, 5);
    g.lineStyle(2, 0x551812, 1);
    g.strokeRect(10, 24, 86, 34);
  });

  const boxCar = (g, w, body, roof, deco) => {
    g.fillStyle(0x22272e, 1);
    g.fillRect(4, 56, w - 8, 10);
    g.fillStyle(body, 1);
    g.fillRect(4, 16, w - 8, 44);
    g.fillStyle(roof, 1);
    g.fillRect(2, 12, w - 4, 8);
    if (deco) deco(g, w);
    g.lineStyle(2, 0x000000, 0.25);
    g.strokeRect(4, 16, w - 8, 44);
  };

  tex(scene, 'car_cargo', 112, 72, (g) => boxCar(g, 112, 0x8a6034, 0x6e4c28, (gg, w) => {
    gg.fillStyle(0x6e4c28, 1);
    for (let x = 12; x < w - 10; x += 14) gg.fillRect(x, 18, 3, 40);
    gg.fillStyle(0xd8b25c, 1);
    gg.fillRect(w / 2 - 16, 28, 32, 20);
    gg.fillStyle(0x6e4c28, 1);
    gg.fillRect(w / 2 - 16, 36, 32, 3);
  }));

  tex(scene, 'car_gun', 112, 72, (g) => boxCar(g, 112, 0x556455, 0x42523f, (gg, w) => {
    gg.fillStyle(0x42523f, 1);
    gg.fillRect(10, 22, w - 20, 6);
    gg.fillStyle(0x767f6a, 1);
    for (let x = 14; x < w - 12; x += 18) gg.fillCircle(x, 44, 3); // rivets
  }));

  tex(scene, 'car_repair', 112, 72, (g) => boxCar(g, 112, 0xb9b4a4, 0x97927f, (gg, w) => {
    gg.fillStyle(0xc8473a, 1);
    gg.fillRect(w / 2 - 5, 26, 10, 26);
    gg.fillRect(w / 2 - 13, 34, 26, 10);
  }));

  tex(scene, 'car_armour', 112, 72, (g) => boxCar(g, 112, 0x4c5566, 0x3a4150, (gg, w) => {
    gg.fillStyle(0x39404e, 1);
    gg.fillRect(8, 30, w - 16, 8);
    gg.fillStyle(0x6b7689, 1);
    for (let x = 14; x < w - 10; x += 14) {
      gg.fillCircle(x, 22, 2.5);
      gg.fillCircle(x, 54, 2.5);
    }
  }));

  tex(scene, 'wheel', 20, 20, (g) => {
    g.fillStyle(0x1c1f24, 1);
    g.fillCircle(10, 10, 9);
    g.fillStyle(0x4a505b, 1);
    g.fillCircle(10, 10, 6);
    g.fillStyle(0x1c1f24, 1);
    g.fillRect(9, 2, 2, 16);
    g.fillRect(2, 9, 16, 2);
    g.fillStyle(0x8b939f, 1);
    g.fillCircle(10, 10, 2);
  });

  tex(scene, 'coupling', 16, 8, (g) => {
    g.fillStyle(0x1c1f24, 1);
    g.fillRect(0, 2, 16, 4);
    g.fillCircle(8, 4, 4);
  });

  tex(scene, 'slot_marker', 34, 34, (g) => {
    g.lineStyle(2, 0xffe08a, 0.9);
    g.strokeRoundedRect(2, 2, 30, 30, 6);
    g.fillStyle(0xffe08a, 0.18);
    g.fillRoundedRect(2, 2, 30, 30, 6);
    g.fillStyle(0xffe08a, 0.9);
    g.fillRect(15, 9, 4, 16);
    g.fillRect(9, 15, 16, 4);
  });

  // ---------------- Turrets / modules ----------------
  tex(scene, 'turret_base', 30, 16, (g) => {
    g.fillStyle(0x2e3340, 1);
    g.fillRect(2, 10, 26, 6);
    g.fillStyle(0x4a5263, 1);
    g.fillCircle(15, 9, 8);
  });

  tex(scene, 'barrel_machinegun', 26, 8, (g) => {
    g.fillStyle(0x30343c, 1);
    g.fillRect(0, 2, 20, 4);
    g.fillStyle(0x595f6b, 1);
    g.fillRect(18, 1, 8, 6);
  });

  tex(scene, 'barrel_cannon', 34, 10, (g) => {
    g.fillStyle(0x3b3429, 1);
    g.fillRect(0, 2, 28, 6);
    g.fillStyle(0x645b46, 1);
    g.fillRect(26, 0, 8, 10);
  });

  tex(scene, 'barrel_flak', 28, 12, (g) => {
    g.fillStyle(0x445064, 1);
    g.fillRect(0, 1, 24, 4);
    g.fillRect(0, 7, 24, 4);
    g.fillStyle(0x6f82a3, 1);
    g.fillRect(22, 0, 6, 12);
  });

  tex(scene, 'barrel_rocket', 30, 14, (g) => {
    g.fillStyle(0x4f4438, 1);
    g.fillRect(0, 0, 26, 14);
    g.fillStyle(0x191511, 1);
    g.fillCircle(22, 4, 3);
    g.fillCircle(22, 10, 3);
    g.fillStyle(0xc8473a, 1);
    g.fillRect(2, 2, 4, 10);
  });

  tex(scene, 'barrel_laser', 30, 10, (g) => {
    g.fillStyle(0x3a2c4e, 1);
    g.fillRect(0, 2, 22, 6);
    g.fillStyle(0xb05cff, 1);
    g.fillRect(20, 1, 4, 8);
    g.fillStyle(0xe8c8ff, 1);
    g.fillRect(24, 3, 6, 4);
  });

  tex(scene, 'mod_repair', 30, 24, (g) => {
    g.fillStyle(0xb9b4a4, 1);
    g.fillRoundedRect(2, 4, 26, 18, 4);
    g.fillStyle(0x3d9b46, 1);
    g.fillRect(13, 7, 4, 12);
    g.fillRect(9, 11, 12, 4);
    g.lineStyle(2, 0x6a6657, 1);
    g.strokeRoundedRect(2, 4, 26, 18, 4);
  });

  tex(scene, 'mod_shield', 30, 26, (g) => {
    g.fillStyle(0x2e3a52, 1);
    g.fillRoundedRect(4, 12, 22, 12, 3);
    g.fillStyle(0x58b6ff, 1);
    g.fillCircle(15, 10, 7);
    g.fillStyle(0xbfe6ff, 1);
    g.fillCircle(15, 10, 3);
  });

  // ---------------- Enemies (drawn facing LEFT) ----------------
  tex(scene, 'e_raider', 32, 34, (g) => {
    g.fillStyle(0x1d2025, 1);                  // wheels
    g.fillCircle(8, 28, 5);
    g.fillCircle(24, 28, 5);
    g.fillStyle(0x7d5b35, 1);                  // quad body
    g.fillRect(4, 20, 24, 7);
    g.fillStyle(0x3c3f45, 1);                  // rider body
    g.fillRect(12, 8, 10, 13);
    g.fillStyle(0xd99c6c, 1);                  // head
    g.fillCircle(17, 6, 4);
    g.fillStyle(0xc8332a, 1);                  // bandana
    g.fillRect(13, 3, 8, 3);
    g.fillStyle(0x8d8d96, 1);                  // machete
    g.fillRect(2, 10, 8, 2);
  });

  tex(scene, 'e_biker', 42, 28, (g) => {
    g.fillStyle(0x1d2025, 1);
    g.fillCircle(9, 22, 6);
    g.fillCircle(33, 22, 6);
    g.fillStyle(0x444a54, 1);                  // frame
    g.fillRect(8, 16, 26, 5);
    g.fillStyle(0x23262c, 1);                  // rider leaning forward
    g.fillRect(16, 5, 12, 12);
    g.fillStyle(0xd99c6c, 1);
    g.fillCircle(15, 5, 4);
    g.fillStyle(0x8d8d96, 1);                  // gun
    g.fillRect(4, 8, 10, 2);
  });

  tex(scene, 'e_truck', 72, 42, (g) => {
    g.fillStyle(0x1d2025, 1);
    g.fillCircle(14, 36, 6);
    g.fillCircle(38, 36, 6);
    g.fillCircle(58, 36, 6);
    g.fillStyle(0x515761, 1);                  // hull
    g.fillRect(4, 14, 64, 22);
    g.fillStyle(0x3c424c, 1);                  // cab (front-left)
    g.fillRect(4, 6, 22, 14);
    g.fillStyle(0x9fc6d8, 1);
    g.fillRect(6, 8, 10, 8);
    g.fillStyle(0x6b7480, 1);                  // armor plates
    g.fillRect(28, 16, 38, 5);
    g.fillRect(28, 26, 38, 5);
    g.fillStyle(0x2c2f35, 1);                  // roof gun
    g.fillRect(34, 0, 6, 10);
    g.fillRect(24, 2, 14, 4);
  });

  tex(scene, 'e_buggy', 46, 30, (g) => {
    g.fillStyle(0x1d2025, 1);
    g.fillCircle(10, 24, 6);
    g.fillCircle(36, 24, 6);
    g.fillStyle(0xd06a1f, 1);                  // body
    g.fillRect(4, 14, 38, 9);
    g.lineStyle(3, 0x8a4512, 1);               // roll cage
    g.strokeTriangle(12, 14, 24, 2, 34, 14);
    g.fillStyle(0xc8332a, 1);                  // dynamite sticks
    g.fillRect(26, 6, 4, 9);
    g.fillRect(31, 6, 4, 9);
    g.fillStyle(0xffd24d, 1);                  // hazard stripes
    g.fillRect(4, 14, 6, 9);
    g.fillRect(16, 14, 6, 9);
    g.fillRect(28, 14, 6, 9);
  });

  tex(scene, 'e_tank', 78, 46, (g) => {
    g.fillStyle(0x23262b, 1);                  // tracks
    g.fillRoundedRect(4, 30, 70, 14, 7);
    g.fillStyle(0x4a505b, 1);
    for (let x = 14; x <= 64; x += 12) g.fillCircle(x, 37, 4);
    g.fillStyle(0x4e5a40, 1);                  // hull
    g.fillRect(6, 20, 66, 12);
    g.fillStyle(0x5d6b4c, 1);                  // turret
    g.fillRoundedRect(28, 8, 32, 14, 4);
    g.fillStyle(0x39422e, 1);                  // barrel pointing left
    g.fillRect(0, 12, 30, 5);
  });

  tex(scene, 'e_drone', 32, 20, (g) => {
    g.fillStyle(0x586070, 1);                  // arms
    g.fillRect(2, 6, 28, 3);
    g.fillStyle(0x39404c, 1);                  // body
    g.fillEllipse(16, 11, 16, 10);
    g.fillStyle(0x9aa6ba, 1);                  // rotors
    g.fillRect(0, 4, 10, 2);
    g.fillRect(22, 4, 10, 2);
    g.fillStyle(0xff4838, 1);                  // eye
    g.fillCircle(11, 12, 2.5);
  });

  tex(scene, 'e_heli', 62, 30, (g) => {
    g.fillStyle(0x6d5435, 1);                  // body
    g.fillEllipse(24, 16, 32, 16);
    g.fillStyle(0x584426, 1);                  // tail
    g.fillRect(36, 12, 24, 5);
    g.fillRect(56, 6, 4, 12);
    g.fillStyle(0x9fc6d8, 1);                  // cockpit
    g.fillEllipse(14, 14, 12, 9);
    g.fillStyle(0x2c2f35, 1);                  // skids
    g.fillRect(12, 26, 26, 2);
    g.fillStyle(0x3c424c, 1);                  // gun pod
    g.fillRect(14, 22, 12, 3);
  });

  tex(scene, 'rotor', 56, 4, (g) => {
    g.fillStyle(0x222222, 0.85);
    g.fillRect(0, 1, 56, 2);
  });

  tex(scene, 'e_bomber', 70, 28, (g) => {
    g.fillStyle(0x47525e, 1);                  // fuselage
    g.fillEllipse(32, 14, 56, 12);
    g.fillStyle(0x39434d, 1);                  // wing
    g.fillRect(20, 10, 32, 5);
    g.fillTriangle(58, 6, 70, 6, 62, 16);      // tail
    g.fillStyle(0x2c343c, 1);                  // engines
    g.fillRect(24, 16, 9, 6);
    g.fillRect(40, 16, 9, 6);
    g.fillStyle(0x9fc6d8, 1);                  // nose glass
    g.fillEllipse(9, 13, 9, 7);
    g.fillStyle(0xc8332a, 1);
    g.fillCircle(32, 22, 2.5);
  });

  tex(scene, 'e_boss', 196, 92, (g) => {
    g.fillStyle(0x1d2025, 1);                  // wheels
    for (let x = 22; x <= 178; x += 31) g.fillCircle(x, 82, 10);
    g.fillStyle(0x46393c, 1);                  // trailer hull
    g.fillRect(46, 26, 146, 48);
    g.fillStyle(0x5c4a4e, 1);                  // armor plating
    for (let x = 52; x < 186; x += 22) g.fillRect(x, 30, 14, 40);
    g.fillStyle(0x6e2620, 1);                  // cab (front-left)
    g.fillRect(2, 18, 50, 56);
    g.fillStyle(0xffc94d, 1);                  // windows
    g.fillRect(8, 26, 26, 12);
    g.fillStyle(0x2c2f35, 1);                  // ram blade
    g.fillTriangle(2, 44, -2, 78, 22, 78);
    g.fillTriangle(0, 46, 14, 46, 8, 78);
    g.fillStyle(0x8d8d96, 1);                  // spikes
    for (let x = 10; x < 46; x += 12) g.fillTriangle(x, 18, x + 5, 6, x + 10, 18);
    g.fillStyle(0x2c2f35, 1);                  // top cannon
    g.fillRect(96, 6, 12, 22);
    g.fillRect(70, 10, 34, 7);
    g.fillStyle(0x3c424c, 1);                  // missile rack
    g.fillRect(132, 10, 36, 16);
    g.fillStyle(0xc8332a, 1);
    g.fillCircle(140, 18, 3);
    g.fillCircle(152, 18, 3);
    g.fillCircle(164, 18, 3);
  });

  // ---------------- Projectiles ----------------
  tex(scene, 'p_bullet', 10, 4, (g) => {
    g.fillStyle(0xffe08a, 1);
    g.fillRect(0, 0, 10, 4);
    g.fillStyle(0xffffff, 1);
    g.fillRect(6, 1, 4, 2);
  });

  tex(scene, 'p_shell', 12, 8, (g) => {
    g.fillStyle(0xffaa33, 1);
    g.fillEllipse(6, 4, 12, 8);
    g.fillStyle(0xfff0c0, 1);
    g.fillEllipse(8, 4, 5, 4);
  });

  tex(scene, 'p_flak', 8, 8, (g) => {
    g.fillStyle(0x9ad6ff, 1);
    g.fillCircle(4, 4, 4);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 2);
  });

  tex(scene, 'p_rocket', 18, 8, (g) => {
    g.fillStyle(0xc8473a, 1);
    g.fillRect(4, 2, 10, 4);
    g.fillStyle(0xe8e8e8, 1);
    g.fillTriangle(14, 0, 18, 4, 14, 8);
    g.fillStyle(0xffaa33, 1);
    g.fillTriangle(4, 1, 0, 4, 4, 7);
  });

  tex(scene, 'p_bomb', 10, 16, (g) => {
    g.fillStyle(0x2c2f35, 1);
    g.fillEllipse(5, 9, 10, 13);
    g.fillStyle(0x596070, 1);
    g.fillRect(2, 0, 6, 4);
  });

  tex(scene, 'p_ebullet', 8, 8, (g) => {
    g.fillStyle(0xff6b4d, 1);
    g.fillCircle(4, 4, 4);
    g.fillStyle(0xffd2b0, 1);
    g.fillCircle(4, 4, 1.8);
  });

  tex(scene, 'p_missile', 16, 6, (g) => {
    g.fillStyle(0x8d8d96, 1);
    g.fillRect(3, 1, 10, 4);
    g.fillStyle(0xff4838, 1);
    g.fillTriangle(13, 0, 16, 3, 13, 6);
    g.fillStyle(0xffaa33, 1);
    g.fillTriangle(3, 0, 0, 3, 3, 6);
  });

  // ---------------- Effects ----------------
  tex(scene, 'fx_particle', 12, 12, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(6, 6, 6);
  });

  tex(scene, 'fx_smoke', 18, 18, (g) => {
    g.fillStyle(0x888888, 0.5);
    g.fillCircle(9, 9, 9);
    g.fillStyle(0x999999, 0.5);
    g.fillCircle(9, 9, 5);
  });

  tex(scene, 'fx_flash', 40, 40, (g) => {
    g.fillStyle(0xffe9a0, 0.55);
    g.fillCircle(20, 20, 20);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(20, 20, 10);
  });

  tex(scene, 'fx_muzzle', 16, 16, (g) => {
    g.fillStyle(0xffe08a, 0.95);
    g.fillTriangle(0, 8, 16, 0, 16, 16);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 8, 3);
  });

  tex(scene, 'shield_dome', 700, 170, (g) => {
    g.lineStyle(4, 0x58b6ff, 0.65);
    g.strokeEllipse(350, 85, 690, 160);
    g.lineStyle(10, 0x58b6ff, 0.14);
    g.strokeEllipse(350, 85, 676, 146);
    g.fillStyle(0x58b6ff, 0.06);
    g.fillEllipse(350, 85, 690, 160);
  });

  tex(scene, 'crosshair', 44, 44, (g) => {
    g.lineStyle(3, 0xffc94d, 1);
    g.strokeCircle(22, 22, 17);
    g.lineBetween(22, 0, 22, 12);
    g.lineBetween(22, 32, 22, 44);
    g.lineBetween(0, 22, 12, 22);
    g.lineBetween(32, 22, 44, 22);
    g.fillStyle(0xffc94d, 1);
    g.fillCircle(22, 22, 2.5);
  });
}
