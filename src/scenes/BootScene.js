// BOOT state: generates every procedural texture once, then opens the menu.

import Phaser from 'phaser';
import { createAllTextures } from '../textures.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    createAllTextures(this);
    this.scene.start('MenuScene');
  }
}
