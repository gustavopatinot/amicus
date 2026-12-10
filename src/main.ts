import type {
  GardenState,
  GridCoord,
  LightMode,
  ParticleType,
  SimulationEffect
} from './engine/types.ts';
import { getPlantAt, toggleZenStone } from './engine/grid.ts';
import { reconcileAbsenceClock } from './engine/clock.ts';
import {
  applyGentleDrought,
  createInitialGardenState,
  lerp,
  mistThirstiestPlant,
  petOrConsoleBot,
  stepSimulation
} from './engine/simulation.ts';
import { CozyAudio } from './audio/cozy-audio.ts';
import { renderLiveIPS } from './render/ips.ts';
import { IsometricStageRenderer } from './render/isometric.ts';
import type { VisualBubble, VisualParticle } from './render/isometric.ts';
import { computeAmbientLighting } from './render/weather.ts';
import {
  exportGardenBackupJson,
  importGardenBackupJson,
  IndexedDBGardenStorage
} from './storage/index.ts';
import { CalmWindowController } from './ui/calm-mode.ts';
import {
  GENTLE_OUTER_SUGGESTIONS,
  loadPersonalAnchorNote,
  pickNextOuterSuggestion,
  savePersonalAnchorNote
} from './ui/outer-bridge.ts';
import { CompanionPanelView } from './ui/panel.ts';

class AmicusModularApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly ipsCanvas: HTMLCanvasElement;
  private readonly ipsCtx: CanvasRenderingContext2D;

  private readonly storage = new IndexedDBGardenStorage();
  private readonly stage = new IsometricStageRenderer();
  private readonly audio = new CozyAudio();
  private readonly panel = new CompanionPanelView();
  private readonly calm = new CalmWindowController();

  private state: GardenState;
  private paused = false;
  private simSpeed = 1;
  private showXray = true;
  private zenStoneMode = false;

  private hoverTile: GridCoord | null = null;
  private mouseScreen = { x: 0, y: 0, inside: false };
  private selectedPlantId: number | null = null;
  private popoverTimer = 0;

  private visualTime = 0;
  private ipsW = 240;
  private ipsH = 98;
  private particles: VisualParticle[] = [];
  private bubbles: VisualBubble[] = [];

  private lastFrameTime = performance.now();
  private lastRenderTime = 0;
  private autoSaveAccumulator = 0;
  private suggestionIdx = 0;

  constructor() {
    this.canvas = document.getElementById('isoCanvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.ipsCanvas = document.getElementById('ipsCanvas') as HTMLCanvasElement;
    this.ipsCtx = this.ipsCanvas.getContext('2d')!;

    const now = Date.now();
    this.state = createInitialGardenState({
      nowMs: now,
      seed: (now & 0xffffffff) >>> 0,
      localHour: new Date(now).getHours()
    });

    this.bindUI();
    this.resize();
    this.panel.update(this.state, now);

    void this.hydrateFromStorage();
    requestAnimationFrame((t) => this.loop(t));
  }

  private async hydrateFromStorage(): Promise<void> {
    const saved = await this.storage.load();
    if (saved) {
      const now = Date.now();
      reconcileAbsenceClock(saved, now, new Date(now).getHours());
      this.state = saved;
      this.syncToolbarWithState();
      this.panel.update(this.state, now);
      await this.storage.save(this.state);
    } else {
      await this.storage.save(this.state);
    }
  }

  private syncToolbarWithState(): void {
    document.querySelectorAll<HTMLButtonElement>('.light-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.light === this.state.weather.lightMode);
    });
    const rainBtn = document.getElementById('btnRain');
    rainBtn?.classList.toggle('active-sky', this.state.weather.rainEnabled);
    this.audio.setRainIntensity(this.state.weather.rainIntensity);
  }

  private resize(): void {
    this.stage.resize(this.canvas, this.state.gridSize);

    const dpr = window.devicePixelRatio || 1;
    const ipsParent = this.ipsCanvas.parentElement;
    const ipsRect = ipsParent
      ? ipsParent.getBoundingClientRect()
      : this.ipsCanvas.getBoundingClientRect();
    this.ipsW = Math.max(180, ipsRect.width || 240);
    this.ipsH = Math.max(92, ipsRect.height || 98);
    this.ipsCanvas.width = Math.round(this.ipsW * dpr);
    this.ipsCanvas.height = Math.round(this.ipsH * dpr);
    this.ipsCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private consumeEffects(effects: SimulationEffect[]): void {
    for (const ef of effects) {
      if (ef.type === 'sound') {
        this.audio.playCue(ef.cue);
      } else if (ef.type === 'bubble') {
        const pos = this.stage.gridToIso(this.state.bot.vx + 0.5, this.state.bot.vy + 0.5);
        this.bubbles.push({
          text: ef.text,
          color: ef.color,
          x: pos.x + (Math.random() - 0.5) * 10,
          y: pos.y - this.stage.tileH * 1.65,
          vy: -20,
          life: 1.0
        });
      } else if (ef.type === 'particles') {
        const gx = ef.atBot ? this.state.bot.vx : (ef.gx ?? this.state.bot.vx);
        const gy = ef.atBot ? this.state.bot.vy : (ef.gy ?? this.state.bot.vy);
        this.spawnVisualParticles(gx, gy, ef.particleType, ef.count, Boolean(ef.atBot));
      }
    }
  }

  private spawnVisualParticles(
    gx: number,
    gy: number,
    type: ParticleType,
    count: number,
    isBot = false
  ): void {
    const pos = this.stage.gridToIso(gx + 0.5, gy + 0.5);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        type,
        x: pos.x + (Math.random() - 0.5) * (isBot ? 32 : 24),
        y: pos.y - (isBot ? 34 : 26) - Math.random() * 13,
        vx: (Math.random() - 0.5) * 24,
        vy: type === 'water' ? 18 + Math.random() * 18 : -24 - Math.random() * 22,
        life: 1,
        size: type === 'heart' ? 7 + Math.random() * 3.5 : 4 + Math.random() * 3
      });
    }
  }

  private togglePause(): void {
    this.paused = !this.paused;
    const btn = document.getElementById('btnPause');
    const icon = document.getElementById('pauseIcon');
    const label = document.getElementById('pauseLabel');
    const banner = document.getElementById('pauseBanner');

    if (this.paused) {
      btn?.classList.add('paused');
      if (icon) icon.textContent = '▶️';
      if (label) label.textContent = 'Reanudar';
      banner?.classList.add('visible');
    } else {
      btn?.classList.remove('paused');
      if (icon) icon.textContent = '⏸️';
      if (label) label.textContent = 'Pausar';
      banner?.classList.remove('visible');
    }
    this.audio.playSoftChirp();
  }

  private bindUI(): void {
    window.addEventListener('resize', () => this.resize());

    const unlockOnce = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce);

    document.addEventListener('visibilitychange', () => {
      this.audio.setBackgroundSuspended(document.hidden);
      if (document.hidden) {
        this.state.lastSavedAtMs = Date.now();
        void this.storage.save(this.state);
      } else {
        const now = Date.now();
        reconcileAbsenceClock(this.state, now, new Date(now).getHours());
        this.lastFrameTime = performance.now();
      }
    });

    window.addEventListener('pagehide', () => {
      this.state.lastSavedAtMs = Date.now();
      void this.storage.save(this.state);
    });

    document.getElementById('btnPause')?.addEventListener('click', () => {
      this.audio.unlock();
      this.calm.markInteraction();
      this.togglePause();
    });

    window.addEventListener('keydown', (e) => {
      this.calm.markInteraction();
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.code === 'Space' && tag !== 'BUTTON' && tag !== 'INPUT') {
        e.preventDefault();
        this.audio.unlock();
        this.togglePause();
      } else if (e.code === 'Escape') {
        const bridge = document.getElementById('outerBridgeBackdrop');
        if (bridge && !bridge.classList.contains('hidden')) {
          bridge.classList.add('hidden');
        } else if (this.calm.calmMode) {
          this.calm.setCalmMode(false, () => this.resize());
        }
      }
    });

    document.querySelectorAll<HTMLButtonElement>('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.calm.markInteraction();
        this.simSpeed = parseInt(btn.dataset.speed ?? '1', 10);
        document
          .querySelectorAll('.speed-btn')
          .forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('btnXray')?.addEventListener('click', (e) => {
      this.calm.markInteraction();
      this.showXray = !this.showXray;
      const btn = e.currentTarget as HTMLButtonElement;
      btn.classList.toggle('active-mint', this.showXray);
      btn.innerHTML = `<span>🧠</span> Rayos X: ${this.showXray ? 'Sí' : 'No'}`;
    });

    document.querySelectorAll<HTMLButtonElement>('.light-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.calm.markInteraction();
        this.state.weather.lightMode = (btn.dataset.light as LightMode) ?? 'real';
        document
          .querySelectorAll('.light-btn')
          .forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('btnRain')?.addEventListener('click', (e) => {
      this.audio.unlock();
      this.calm.markInteraction();
      this.state.weather.rainEnabled = !this.state.weather.rainEnabled;
      const btn = e.currentTarget as HTMLButtonElement;
      btn.classList.toggle('active-sky', this.state.weather.rainEnabled);
    });

    document.getElementById('btnCalmMode')?.addEventListener('click', () => {
      this.calm.markInteraction();
      this.calm.toggleCalmMode(() => this.resize());
    });
    document.getElementById('btnExitCalm')?.addEventListener('click', () => {
      this.calm.markInteraction();
      this.calm.setCalmMode(false, () => this.resize());
    });

    document.getElementById('btnSound')?.addEventListener('click', () => {
      this.audio.unlock();
      this.calm.markInteraction();
      this.audio.enabled = !this.audio.enabled;
      const icon = document.getElementById('soundIcon');
      const label = document.getElementById('soundLabel');
      if (icon) icon.textContent = this.audio.enabled ? '🔊' : '🔇';
      if (label) label.textContent = this.audio.enabled ? 'Sonido' : 'Silencio';
      this.audio.setRainIntensity(this.state.weather.rainIntensity);
    });

    document.getElementById('btnReset')?.addEventListener('click', () => {
      this.audio.unlock();
      this.calm.markInteraction();
      const now = Date.now();
      this.state = createInitialGardenState({
        nowMs: now,
        seed: (now & 0xffffffff) >>> 0,
        localHour: new Date(now).getHours()
      });
      this.syncToolbarWithState();
      void this.storage.save(this.state);
      this.audio.playSoftChirp();
    });

    document.getElementById('btnPet')?.addEventListener('click', () => {
      this.audio.unlock();
      this.calm.markInteraction();
      this.consumeEffects(petOrConsoleBot(this.state, Date.now(), this.paused));
    });
    document.getElementById('ipsHousing')?.addEventListener('click', () => {
      this.audio.unlock();
      this.calm.markInteraction();
      this.consumeEffects(petOrConsoleBot(this.state, Date.now(), this.paused));
    });

    document.getElementById('btnMist')?.addEventListener('click', () => {
      this.audio.unlock();
      this.calm.markInteraction();
      this.consumeEffects(mistThirstiestPlant(this.state, Date.now()));
    });

    document.getElementById('btnZenStone')?.addEventListener('click', (e) => {
      this.calm.markInteraction();
      this.zenStoneMode = !this.zenStoneMode;
      const btn = e.currentTarget as HTMLButtonElement;
      btn.classList.toggle('active-zen', this.zenStoneMode);
      const hint = document.getElementById('stageHint');
      if (hint) {
        hint.textContent = this.zenStoneMode
          ? 'Modo Piedrita Zen activo: toca una baldosa libre para poner o quitar una piedrita'
          : 'Toca a Tibi para acariciarlo · Toca una planta para ver su salud · Tus plantas están a salvo si te ausentas';
      }
    });

    document.getElementById('btnDrought')?.addEventListener('click', () => {
      this.audio.unlock();
      this.calm.markInteraction();
      this.consumeEffects(applyGentleDrought(this.state, Date.now()));
    });

    // Puente Exterior
    const bridgeBackdrop = document.getElementById('outerBridgeBackdrop');
    const suggestionEl = document.getElementById('bridgeSuggestionText');
    const anchorInput = document.getElementById('inputPersonalAnchor') as HTMLInputElement | null;
    if (anchorInput) {
      anchorInput.value = loadPersonalAnchorNote();
      anchorInput.addEventListener('input', () => savePersonalAnchorNote(anchorInput.value));
    }
    if (suggestionEl) {
      suggestionEl.textContent = GENTLE_OUTER_SUGGESTIONS[this.suggestionIdx];
    }

    document.getElementById('btnOuterBridge')?.addEventListener('click', () => {
      this.calm.markInteraction();
      bridgeBackdrop?.classList.remove('hidden');
    });
    document.getElementById('btnCloseBridge')?.addEventListener('click', () => {
      bridgeBackdrop?.classList.add('hidden');
    });
    bridgeBackdrop?.addEventListener('click', (e) => {
      if (e.target === bridgeBackdrop) bridgeBackdrop.classList.add('hidden');
    });
    document.getElementById('btnNextSuggestion')?.addEventListener('click', () => {
      const next = pickNextOuterSuggestion(this.suggestionIdx);
      this.suggestionIdx = next.index;
      if (suggestionEl) suggestionEl.textContent = next.text;
    });

    // Respaldo JSON local
    document.getElementById('btnExportJson')?.addEventListener('click', () => {
      const json = exportGardenBackupJson(this.state, Date.now());
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `amicus-jardin-dia-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    const fileInput = document.getElementById('fileImportJson') as HTMLInputElement | null;
    document.getElementById('btnImportJson')?.addEventListener('click', () => {
      fileInput?.click();
    });
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = importGardenBackupJson(text);
        const now = Date.now();
        reconcileAbsenceClock(imported, now, new Date(now).getHours());
        this.state = imported;
        this.syncToolbarWithState();
        await this.storage.save(this.state);
        this.audio.playDiscover();
      } catch {
        // Silencioso sin alertas estridentes
      } finally {
        fileInput.value = '';
      }
    });

    // Interacción sobre el lienzo isométrico
    this.canvas.addEventListener('pointermove', (e) => {
      this.calm.markInteraction();
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreen = { x: e.clientX - rect.left, y: e.clientY - rect.top, inside: true };
      this.hoverTile = this.stage.screenToGrid(
        this.mouseScreen.x,
        this.mouseScreen.y,
        this.state.gridSize
      );
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.mouseScreen.inside = false;
      this.hoverTile = null;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.calm.markInteraction();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const bPos = this.stage.gridToIso(this.state.bot.vx + 0.5, this.state.bot.vy + 0.5);
      if (
        Math.hypot(sx - bPos.x, sy - (bPos.y - this.stage.tileH * 0.65)) <
        this.stage.tileW * 0.6
      ) {
        this.consumeEffects(petOrConsoleBot(this.state, Date.now(), this.paused));
        return;
      }

      const tile = this.stage.screenToGrid(sx, sy, this.state.gridSize);
      if (!tile) {
        this.selectedPlantId = null;
        return;
      }

      const plant = getPlantAt(this.state, tile.x, tile.y);
      if (plant) {
        this.selectedPlantId = plant.id;
        this.popoverTimer = 6.0;
        this.audio.playSoftChirp();
        return;
      }
      this.selectedPlantId = null;

      if (this.zenStoneMode) {
        const outcome = toggleZenStone(this.state, tile.x, tile.y);
        if (outcome === 'added') this.audio.playFertilize();
        else if (outcome === 'removed') this.audio.playSoftChirp();
      }
    });
  }

  private stepVisuals(dt: number): void {
    this.visualTime += dt;
    const b = this.state.bot;
    const w = this.state.weather;

    if (w.lightMode === 'auto' && !this.paused) {
      w.dayClock = (w.dayClock + dt * 0.0045 * this.simSpeed) % 1;
    }

    const targetRain = w.rainEnabled ? 0.85 : 0;
    if (Math.abs(w.rainIntensity - targetRain) > 0.002) {
      w.rainIntensity = lerp(w.rainIntensity, targetRain, Math.min(1, dt * 1.8));
      this.audio.setRainIntensity(w.rainIntensity);
    }

    b.blinkTimer -= dt;
    if (b.blinkTimer <= 0) {
      b.isBlinking = !b.isBlinking;
      const base = b.emotion === 'somnoliento' ? 1.3 : 2.5;
      b.blinkTimer = b.isBlinking ? 0.14 : base + Math.random() * 2.4;
    }

    if (b.state === 'waiting') {
      b.yawnTimer -= dt;
      if (b.yawnTimer <= 0) b.yawnTimer = 6.5 + Math.random() * 5;
      const inYawn = b.yawnTimer < 1.1;
      b.yawnAmount = lerp(
        b.yawnAmount,
        inYawn ? Math.sin((1 - b.yawnTimer / 1.1) * Math.PI) : 0,
        Math.min(1, dt * 10)
      );
    } else {
      b.yawnAmount = lerp(b.yawnAmount, 0, Math.min(1, dt * 10));
    }

    let tLookX = 0;
    let tLookY = 0;
    let tHeadTilt = 0;
    if (b.state === 'waiting' && this.mouseScreen.inside) {
      const pos = this.stage.gridToIso(b.vx + 0.5, b.vy + 0.5);
      const dx = (this.mouseScreen.x - pos.x) / 140;
      const dy = (this.mouseScreen.y - (pos.y - 24)) / 120;
      tLookX = Math.max(-2.6, Math.min(2.6, dx * 2.4));
      tLookY = Math.max(-1.8, Math.min(1.8, dy * 1.6));
      tHeadTilt = Math.max(-0.12, Math.min(0.12, dx * 0.1));
    } else if (b.emotion === 'triste') {
      tLookY = 1.4;
      tHeadTilt = -0.1;
    } else if (b.emotion === 'pensando') {
      tLookX = Math.sin(this.visualTime * 3) * 1.6;
      tLookY = -0.8;
      tHeadTilt = 0.08;
    }

    b.lookX = lerp(b.lookX, tLookX, Math.min(1, dt * 8));
    b.lookY = lerp(b.lookY, tLookY, Math.min(1, dt * 8));
    b.headTilt = lerp(b.headTilt, tHeadTilt, Math.min(1, dt * 7));

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 0.85;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const bu = this.bubbles[i];
      bu.y += bu.vy * dt;
      bu.life -= dt * 0.75;
      if (bu.life <= 0) this.bubbles.splice(i, 1);
    }

    if (this.popoverTimer > 0) {
      this.popoverTimer -= dt;
      if (this.popoverTimer <= 0) this.selectedPlantId = null;
    }
  }

  private loop(nowPerf: number): void {
    requestAnimationFrame((t) => this.loop(t));

    const targetInterval = this.calm.getTargetFrameIntervalMs(Date.now(), document.hidden);
    if (!Number.isFinite(targetInterval)) {
      this.lastFrameTime = nowPerf;
      return;
    }
    if (nowPerf - this.lastRenderTime < targetInterval * 0.9) {
      return;
    }
    this.lastRenderTime = nowPerf;

    const dt = Math.min(0.06, Math.max(0.001, (nowPerf - this.lastFrameTime) / 1000));
    this.lastFrameTime = nowPerf;

    this.stepVisuals(dt);
    const steps = this.paused ? 1 : this.simSpeed;
    const wallNow = Date.now();
    for (let i = 0; i < steps; i++) {
      const effects = stepSimulation(this.state, dt, {
        nowMs: wallNow,
        paused: this.paused
      });
      this.consumeEffects(effects);
    }

    this.audio.updateMotorHum(this.state.bot.linearSpeed, this.state.bot.angularSpeed);

    const light = computeAmbientLighting(this.state.weather, new Date(wallNow));
    const timeBadge = document.getElementById('timeBadge');
    if (timeBadge) timeBadge.textContent = light.label;

    this.stage.renderScene({
      ctx: this.ctx,
      state: this.state,
      light,
      showXray: this.showXray && !this.calm.calmMode,
      paused: this.paused,
      hoverTile: this.hoverTile,
      visualTime: this.visualTime,
      particles: this.particles,
      bubbles: this.bubbles
    });

    if (!this.calm.calmMode) {
      renderLiveIPS(
        this.ipsCtx,
        this.ipsW,
        this.ipsH,
        this.state.bot,
        this.visualTime,
        false
      );
      this.panel.update(this.state, wallNow);
    }
    this.panel.updatePlantPopover(
      this.state,
      this.selectedPlantId,
      this.stage.width,
      (gx, gy) => this.stage.gridToIso(gx, gy)
    );

    this.autoSaveAccumulator += dt;
    if (this.autoSaveAccumulator >= 8.0) {
      this.autoSaveAccumulator = 0;
      void this.storage.save(this.state);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    const isLocalDev =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocalDev) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ('caches' in window) {
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => {});
      }
    } else {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }
  new AmicusModularApp();
});
