// Entry point: wires the DOM UI and boots Phaser.

import Phaser from 'phaser';
import { GAME_W, GAME_H } from './constants.js';
import { UI } from './ui.js';
import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import GameScene from './scenes/GameScene.js';

UI.setup();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#101420',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 3, // multi-touch friendly on mobile
  },
  scene: [BootScene, MenuScene, GameScene],
});
