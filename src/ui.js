// DOM-based UI layer: HUD, panels, menus, overlays.
// Scenes bind callbacks via bindMenu()/bindGame() and push state via update methods.

import { ABILITIES } from './constants.js';
import { Audio } from './audio.js';

const $ = (id) => document.getElementById(id);

class UIManager {
  setup() {
    this.cb = {};
    this.menuCb = {};
    this.bannerTimer = null;
    this.warnTimer = null;

    this.el = {
      hudTop: $('hud-top'),
      money: $('hud-money'),
      score: $('hud-score'),
      wave: $('hud-wave'),
      speed: $('hud-speed'),
      engine: $('hud-engine'),
      selected: $('hud-selected'),
      bossWrap: $('boss-bar-wrap'),
      bossFill: $('boss-bar-fill'),
      btnPause: $('btn-pause'),
      banner: $('message-banner'),
      bossWarning: $('boss-warning'),
      targetHint: $('target-hint'),
      abilities: $('abilities'),
      btnStartWave: $('btn-start-wave'),
      buildPanel: $('build-panel'),
      buildTitle: $('build-title'),
      buildList: $('build-list'),
      modulePanel: $('module-panel'),
      moduleTitle: $('module-title'),
      moduleStats: $('module-stats'),
      btnUpgrade: $('btn-upgrade'),
      btnTargetMode: $('btn-target-mode'),
      btnSell: $('btn-sell'),
      carPanel: $('car-panel'),
      carTitle: $('car-title'),
      carStats: $('car-stats'),
      btnRepairCar: $('btn-repair-car'),
      pauseOverlay: $('pause-overlay'),
      btnResume: $('btn-resume'),
      btnPauseRestart: $('btn-pause-restart'),
      btnPauseMenu: $('btn-pause-menu'),
      endOverlay: $('end-overlay'),
      endTitle: $('end-title'),
      endStats: $('end-stats'),
      btnRestart: $('btn-restart'),
      btnEndMenu: $('btn-end-menu'),
      menuScreen: $('menu-screen'),
      menuBest: $('menu-best'),
      btnStartGame: $('btn-start-game'),
      btnMute: $('btn-mute'),
    };

    // Ability buttons (built once).
    this.abilityEls = ABILITIES.map((ab, i) => {
      const btn = document.createElement('button');
      btn.className = 'ability-btn';
      btn.title = `${ab.name} — ${ab.desc}`;
      btn.innerHTML = `
        <span class="ab-key">${i + 1}</span>
        <span class="ab-icon">${ab.icon}</span>
        <span class="ab-name">${ab.name}</span>
        <span class="ab-cd"></span>
        <span class="ab-cd-text"></span>`;
      btn.addEventListener('click', () => { if (this.cb.onAbility) this.cb.onAbility(i); });
      this.el.abilities.appendChild(btn);
      return {
        btn,
        cd: btn.querySelector('.ab-cd'),
        cdText: btn.querySelector('.ab-cd-text'),
      };
    });

    // Static bindings.
    document.querySelectorAll('[data-close]').forEach((b) =>
      b.addEventListener('click', () => { Audio.click(); this.hidePanels(); if (this.cb.onClosePanels) this.cb.onClosePanels(); }));
    this.el.btnStartWave.addEventListener('click', () => { if (this.cb.onStartWave) this.cb.onStartWave(); });
    this.el.btnUpgrade.addEventListener('click', () => { if (this.cb.onUpgrade) this.cb.onUpgrade(); });
    this.el.btnSell.addEventListener('click', () => { if (this.cb.onSell) this.cb.onSell(); });
    this.el.btnTargetMode.addEventListener('click', () => { if (this.cb.onCycleTarget) this.cb.onCycleTarget(); });
    this.el.btnRepairCar.addEventListener('click', () => { if (this.cb.onRepairCar) this.cb.onRepairCar(); });
    this.el.btnPause.addEventListener('click', () => { if (this.cb.onPauseToggle) this.cb.onPauseToggle(); });
    this.el.btnResume.addEventListener('click', () => { if (this.cb.onPauseToggle) this.cb.onPauseToggle(); });
    this.el.btnPauseRestart.addEventListener('click', () => { if (this.cb.onRestart) this.cb.onRestart(); });
    this.el.btnPauseMenu.addEventListener('click', () => { if (this.cb.onQuitToMenu) this.cb.onQuitToMenu(); });
    this.el.btnRestart.addEventListener('click', () => { if (this.cb.onRestart) this.cb.onRestart(); });
    this.el.btnEndMenu.addEventListener('click', () => { if (this.cb.onQuitToMenu) this.cb.onQuitToMenu(); });
    this.el.btnStartGame.addEventListener('click', () => { if (this.menuCb.onStart) this.menuCb.onStart(); });
    this.el.btnMute.addEventListener('click', () => { if (this.menuCb.onToggleMute) this.menuCb.onToggleMute(); });
  }

  // ---------- Menu ----------
  bindMenu(callbacks) { this.menuCb = callbacks; }

  showMenu(bestScore, muted) {
    this.el.menuScreen.classList.remove('hidden');
    this.el.menuBest.textContent = `Best score: ${bestScore}`;
    this.setMuteLabel(muted);
    this.showGameHUD(false);
    this.hidePanels();
    this.setBossBar(null);
    this.showPause(false);
    this.hideEndScreen();
    this.setStartWaveButton(false);
    this.setTargetHint(false);
  }

  hideMenu() { this.el.menuScreen.classList.add('hidden'); }

  setMuteLabel(muted) {
    this.el.btnMute.textContent = muted ? '🔇 Sound: Off' : '🔊 Sound: On';
  }

  // ---------- Game ----------
  bindGame(callbacks) { this.cb = callbacks; }

  showGameHUD(visible) {
    this.el.hudTop.classList.toggle('hidden', !visible);
    this.el.abilities.classList.toggle('hidden', !visible);
    this.el.btnPause.classList.toggle('hidden', !visible);
  }

  updateHUD({ money, score, waveText, speed, enginePct, selectedText }) {
    this.el.money.textContent = money;
    this.el.score.textContent = score;
    this.el.wave.textContent = waveText;
    this.el.speed.textContent = speed;
    this.el.engine.textContent = `${enginePct}%`;
    this.el.engine.style.color = enginePct > 60 ? 'var(--good)' : enginePct > 30 ? 'var(--gold)' : 'var(--bad)';
    this.el.selected.textContent = selectedText || '–';
  }

  updateAbilities(states) {
    states.forEach((s, i) => {
      const a = this.abilityEls[i];
      a.btn.classList.toggle('ready', s.ready && !s.armed);
      a.btn.classList.toggle('armed', !!s.armed);
      a.cd.style.height = `${Math.round(s.cdFrac * 100)}%`;
      a.cdText.textContent = s.ready ? '' : `${Math.ceil(s.cdLeft)}`;
    });
  }

  setStartWaveButton(visible, text) {
    this.el.btnStartWave.classList.toggle('hidden', !visible);
    if (text) this.el.btnStartWave.textContent = text;
  }

  showMessage(text, durMs = 2400) {
    this.el.banner.innerHTML = text;
    this.el.banner.classList.remove('hidden');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.el.banner.classList.add('hidden'), durMs);
  }

  showBossWarning(durMs = 2800) {
    this.el.bossWarning.classList.remove('hidden');
    clearTimeout(this.warnTimer);
    this.warnTimer = setTimeout(() => this.el.bossWarning.classList.add('hidden'), durMs);
  }

  setBossBar(frac) {
    if (frac === null) {
      this.el.bossWrap.classList.add('hidden');
    } else {
      this.el.bossWrap.classList.remove('hidden');
      this.el.bossFill.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
    }
  }

  setTargetHint(visible) {
    this.el.targetHint.classList.toggle('hidden', !visible);
  }

  // ---------- Panels ----------
  hidePanels() {
    this.el.buildPanel.classList.add('hidden');
    this.el.modulePanel.classList.add('hidden');
    this.el.carPanel.classList.add('hidden');
  }

  anyPanelOpen() {
    return !this.el.buildPanel.classList.contains('hidden')
      || !this.el.modulePanel.classList.contains('hidden')
      || !this.el.carPanel.classList.contains('hidden');
  }

  showBuildPanel(title, items) {
    this.hidePanels();
    this.el.buildTitle.textContent = title;
    this.el.buildList.innerHTML = '';
    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'build-card' + ((item.locked || !item.affordable) ? ' disabled' : '');
      card.innerHTML = `
        <div class="bc-name">${item.icon} ${item.name}</div>
        <div class="bc-cost">💰 ${item.cost}</div>
        <div class="bc-desc">${item.desc}</div>
        ${item.locked ? `<div class="bc-lock">🔒 ${item.lockText}</div>` : ''}
        ${(!item.locked && !item.affordable) ? '<div class="bc-lock">Not enough money</div>' : ''}`;
      card.addEventListener('click', () => {
        if (item.locked || !item.affordable) return;
        if (this.cb.onBuild) this.cb.onBuild(item.key);
      });
      this.el.buildList.appendChild(card);
    });
    this.el.buildPanel.classList.remove('hidden');
  }

  showModulePanel({ title, statsHTML, upgradeText, upgradeEnabled, targetModeText, sellText }) {
    this.hidePanels();
    this.el.moduleTitle.textContent = title;
    this.el.moduleStats.innerHTML = statsHTML;
    this.el.btnUpgrade.textContent = upgradeText;
    this.el.btnUpgrade.disabled = !upgradeEnabled;
    if (targetModeText) {
      this.el.btnTargetMode.classList.remove('hidden');
      this.el.btnTargetMode.textContent = targetModeText;
    } else {
      this.el.btnTargetMode.classList.add('hidden');
    }
    this.el.btnSell.textContent = sellText;
    this.el.modulePanel.classList.remove('hidden');
  }

  showCarPanel({ title, statsHTML, repairText, repairEnabled }) {
    this.hidePanels();
    this.el.carTitle.textContent = title;
    this.el.carStats.innerHTML = statsHTML;
    this.el.btnRepairCar.textContent = repairText;
    this.el.btnRepairCar.disabled = !repairEnabled;
    this.el.carPanel.classList.remove('hidden');
  }

  // ---------- Overlays ----------
  showPause(visible) {
    this.el.pauseOverlay.classList.toggle('hidden', !visible);
  }

  showEndScreen({ victory, statsHTML }) {
    this.hidePanels();
    this.setTargetHint(false);
    this.el.endTitle.textContent = victory ? '🏆 VICTORY' : '💀 ENGINE DESTROYED';
    this.el.endTitle.classList.toggle('defeat', !victory);
    this.el.endStats.innerHTML = statsHTML;
    this.el.endOverlay.classList.remove('hidden');
  }

  hideEndScreen() { this.el.endOverlay.classList.add('hidden'); }
}

export const UI = new UIManager();
