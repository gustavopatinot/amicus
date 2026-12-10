import type {
  GardenState,
  GridCoord,
  ParticleType,
  PlantState,
  StationKey
} from '../engine/types.ts';
import { inBounds } from '../engine/grid.ts';
import {
  drawMiniHeart,
  drawRoundedRect,
  drawSparkleStar,
  lerpColor,
  renderTibiFace
} from './face.ts';
import type { AmbientLighting } from './weather.ts';

export interface VisualParticle {
  type: ParticleType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

export interface VisualBubble {
  text: string;
  color: string;
  x: number;
  y: number;
  vy: number;
  life: number;
}

export interface Firefly {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

export interface RainDrop {
  u: number;
  v: number;
  speed: number;
  len: number;
}

export class IsometricStageRenderer {
  width = 640;
  height = 420;
  tileW = 64;
  tileH = 32;
  originX = 320;
  originY = 105;

  readonly fireflies: Firefly[] = Array.from({ length: 18 }, (_, idx) => ({
    x: ((idx * 37) % 100) / 100,
    y: (((idx * 53) % 85) + 5) / 100,
    phase: idx * 0.7,
    speed: 0.4 + (idx % 5) * 0.12
  }));

  readonly rainDrops: RainDrop[] = Array.from({ length: 22 }, (_, idx) => ({
    u: ((idx * 29) % 94 + 3) / 100,
    v: ((idx * 43) % 100) / 100,
    speed: 0.55 + (idx % 4) * 0.16,
    len: 0.16 + (idx % 3) * 0.05
  }));

  resize(canvas: HTMLCanvasElement, gridSize: number): void {
    const dpr = window.devicePixelRatio || 1;
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
    this.width = Math.max(320, rect.width);
    this.height = Math.max(300, rect.height);

    canvas.width = Math.round(this.width * dpr);
    canvas.height = Math.round(this.height * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const maxW = (this.width * 0.86) / gridSize;
    const maxH = ((this.height * 0.72) / gridSize) * 2;
    this.tileW = Math.max(32, Math.min(72, maxW, maxH));
    this.tileH = this.tileW * 0.5;
    this.originX = this.width * 0.5;
    this.originY = this.height * 0.25;
  }

  gridToIso(gx: number, gy: number): { x: number; y: number } {
    return {
      x: this.originX + (gx - gy) * (this.tileW * 0.5),
      y: this.originY + (gx + gy) * (this.tileH * 0.5)
    };
  }

  screenToGrid(sx: number, sy: number, gridSize: number): GridCoord | null {
    const dx = sx - this.originX;
    const dy = sy - this.originY;
    const gx = Math.floor((dx / (this.tileW * 0.5) + dy / (this.tileH * 0.5)) * 0.5);
    const gy = Math.floor((dy / (this.tileH * 0.5) - dx / (this.tileW * 0.5)) * 0.5);
    if (inBounds(gridSize, gx, gy)) return { x: gx, y: gy };
    return null;
  }

  private drawTileDiamond(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    fill: string | null,
    stroke: string | null = null
  ): void {
    const top = this.gridToIso(gx, gy);
    const right = this.gridToIso(gx + 1, gy);
    const bottom = this.gridToIso(gx + 1, gy + 1);
    const left = this.gridToIso(gx, gy + 1);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  private drawCozyLamp(
    ctx: CanvasRenderingContext2D,
    light: AmbientLighting
  ): void {
    const base = this.gridToIso(0.15, 2.15);
    const lx = base.x - 10;
    const ly = base.y - 16;

    ctx.save();
    // Base circular de madera y latón sobre la moldura/esquina
    ctx.fillStyle = '#b98552';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 7.5, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cuello curvo de latón cálido
    ctx.strokeStyle = '#c88d55';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, ly - 1);
    ctx.quadraticCurveTo(lx - 3, ly - 19, lx + 7, ly - 24);
    ctx.stroke();

    // Halo cálido de la bombilla cuando atardece o es velada
    if (light.lampGlow > 0.05) {
      const bulbGrad = ctx.createRadialGradient(lx + 9, ly - 18, 2, lx + 14, ly - 8, 56);
      bulbGrad.addColorStop(0, `rgba(255, 240, 192, ${(0.72 * light.lampGlow).toFixed(3)})`);
      bulbGrad.addColorStop(0.5, `rgba(255, 221, 154, ${(0.28 * light.lampGlow).toFixed(3)})`);
      bulbGrad.addColorStop(1, 'rgba(255, 215, 145, 0)');
      ctx.fillStyle = bulbGrad;
      ctx.beginPath();
      ctx.arc(lx + 12, ly - 10, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pantalla acampanada color crema/terracota suave
    ctx.fillStyle = light.lampGlow > 0.2 ? '#ffeab8' : '#f2dfc7';
    ctx.strokeStyle = '#d48b59';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(lx + 3, ly - 26);
    ctx.lineTo(lx + 12, ly - 26);
    ctx.lineTo(lx + 16, ly - 18);
    ctx.lineTo(lx + 1, ly - 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawDeskAndWalls(
    ctx: CanvasRenderingContext2D,
    state: GardenState,
    light: AmbientLighting,
    showXray: boolean,
    hoverTile: GridCoord | null,
    visualTime: number
  ): void {
    const N = state.gridSize;
    const thickness = 18;
    const wallH = 46;

    // Fondo de habitación: de día crema radiante soleado; en velada ámbar-almendra cálido (nunca oscuro)
    const bgTop = lerpColor(
      lerpColor('#fffef9', '#fff1db', light.sunset),
      '#d5bfa8',
      light.night
    );
    const bgBot = lerpColor(
      lerpColor('#f7ecdc', '#f7d8b2', light.sunset),
      '#e7d0b5',
      light.night
    );
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, bgTop);
    bgGrad.addColorStop(1, bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    const p0 = this.gridToIso(0, 0);
    const p1 = this.gridToIso(N, 0);
    const p2 = this.gridToIso(N, N);
    const p3 = this.gridToIso(0, N);

    // Sombra suave y cálida bajo la mesa
    ctx.fillStyle = light.night > 0.5 ? 'rgba(96, 72, 48, 0.16)' : 'rgba(92, 68, 46, 0.11)';
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y + thickness + 12);
    ctx.lineTo(p1.x, p1.y + thickness + 12);
    ctx.lineTo(p2.x, p2.y + thickness + 16);
    ctx.lineTo(p3.x, p3.y + thickness + 12);
    ctx.closePath();
    ctx.fill();

    // Paredes cálidas: marfil soleado de día y crema melocotón iluminado por lámpara en la noche
    const wallL = lerpColor(
      lerpColor('#fbf3e6', '#f8e2c6', light.sunset),
      '#ebd5bc',
      light.night
    );
    const wallR = lerpColor(
      lerpColor('#f4e7d4', '#f0d5b5', light.sunset),
      '#e0c7ab',
      light.night
    );

    ctx.fillStyle = wallL;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p3.x, p3.y - wallH);
    ctx.lineTo(p0.x, p0.y - wallH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = wallR;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p1.x, p1.y - wallH);
    ctx.lineTo(p0.x, p0.y - wallH);
    ctx.closePath();
    ctx.fill();

    // Moldura superior de madera miel en las paredes
    ctx.strokeStyle = lerpColor('#dfc5a4', '#c5a481', light.night);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p3.x, p3.y - wallH);
    ctx.lineTo(p0.x, p0.y - wallH);
    ctx.lineTo(p1.x, p1.y - wallH);
    ctx.stroke();

    // Ventanita acogedora: muestra el cielo celeste de día o el cielo nocturno sereno afuera
    const wA = this.gridToIso(3.1, 0);
    const wB = this.gridToIso(5.8, 0);
    const baseWinColor = lerpColor(
      lerpColor('#cdeefc', '#ffd59e', light.sunset),
      '#3f5582',
      light.night
    );
    const winColor =
      state.weather.rainIntensity > 0.05
        ? lerpColor(baseWinColor, '#b5d0e0', state.weather.rainIntensity * 0.42)
        : baseWinColor;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(wA.x, wA.y - 9);
    ctx.lineTo(wB.x, wB.y - 9);
    ctx.lineTo(wB.x, wB.y - 36);
    ctx.lineTo(wA.x, wA.y - 36);
    ctx.closePath();
    ctx.fillStyle = winColor;
    ctx.fill();
    ctx.clip();

    // Sol radiante de día o lunita creciente cálida en la ventana nocturna
    if (light.night > 0.45) {
      const u = 0.68;
      const moonX = wA.x + (wB.x - wA.x) * u;
      const moonY = wA.y + (wB.y - wA.y) * u - 23;
      ctx.fillStyle = `rgba(255, 243, 196, ${(0.94 * light.night).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = winColor;
      ctx.beginPath();
      ctx.arc(moonX + 2.2, moonY - 1.2, 4.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const u = 0.32;
      const sunX = wA.x + (wB.x - wA.x) * u;
      const sunY = wA.y + (wB.y - wA.y) * u - 23;
      ctx.fillStyle =
        light.sunset > 0.3 ? 'rgba(255, 236, 188, 0.92)' : 'rgba(255, 251, 214, 0.94)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 6.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.weather.rainIntensity > 0.03) {
      ctx.strokeStyle =
        light.night > 0.5
          ? `rgba(215, 234, 255, ${(0.58 * state.weather.rainIntensity).toFixed(3)})`
          : `rgba(100, 152, 190, ${(0.52 * state.weather.rainIntensity).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      for (const drop of this.rainDrops) {
        const prog = (drop.v + visualTime * drop.speed) % 1;
        const xBase = wA.x + (wB.x - wA.x) * drop.u;
        const yFloor = wA.y + (wB.y - wA.y) * drop.u;
        const yTop = yFloor - 35 + prog * 25;
        const yBot = yTop + drop.len * 22;
        ctx.beginPath();
        ctx.moveTo(xBase + 1.5, yTop);
        ctx.lineTo(xBase - 0.8, yBot);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Marco de madera de la ventana
    ctx.strokeStyle = lerpColor('#cfa982', '#b58f69', light.night);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wA.x, wA.y - 9);
    ctx.lineTo(wB.x, wB.y - 9);
    ctx.lineTo(wB.x, wB.y - 36);
    ctx.lineTo(wA.x, wA.y - 36);
    ctx.closePath();
    ctx.stroke();

    // Baldosas de madera: abedul claro luminoso de día y miel dorada cálida en la noche
    const tileA = lerpColor(
      lerpColor('#fcf3e6', '#f9e5c8', light.sunset),
      '#efd9be',
      light.night
    );
    const tileB = lerpColor(
      lerpColor('#f5e6d0', '#f2d8b6', light.sunset),
      '#e5ccae',
      light.night
    );
    const tileStroke =
      light.night > 0.5 ? 'rgba(172, 136, 98, 0.28)' : 'rgba(186, 152, 114, 0.24)';

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        this.drawTileDiamond(ctx, x, y, (x + y) % 2 === 0 ? tileA : tileB, tileStroke);
        if (showXray) {
          if (!state.explored[y]?.[x]) {
            this.drawTileDiamond(ctx, x, y, 'rgba(152, 130, 104, 0.08)');
          } else {
            this.drawTileDiamond(ctx, x, y, 'rgba(75, 227, 196, 0.09)');
          }
        }
      }
    }

    // Haz suave de sol desde la ventana durante mañana / día / tarde
    const sunStrength = Math.max(light.daylight * 0.26, light.sunset * 0.32) * (1 - state.weather.rainIntensity * 0.6);
    if (sunStrength > 0.03) {
      const s0 = this.gridToIso(3.1, 0);
      const s1 = this.gridToIso(5.8, 0);
      const s2 = this.gridToIso(6.6, 5.2);
      const s3 = this.gridToIso(3.4, 5.2);
      const sunGrad = ctx.createLinearGradient(s0.x, s0.y, s2.x, s2.y);
      const tint = light.sunset > 0.3 ? '255, 224, 172' : '255, 252, 236';
      sunGrad.addColorStop(0, `rgba(${tint}, ${sunStrength.toFixed(3)})`);
      sunGrad.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.lineTo(s3.x, s3.y);
      ctx.closePath();
      ctx.fill();
    }

    // Manto cálido de luz ámbar sobre el tablero en Tarde dorada y Velada cálida
    if (light.lampGlow > 0.05) {
      const lampCenter = this.gridToIso(3.2, 3.6);
      const boardGlow = ctx.createRadialGradient(
        lampCenter.x - this.tileW * 0.8,
        lampCenter.y - this.tileH * 0.6,
        12,
        lampCenter.x,
        lampCenter.y,
        this.tileW * 5.6
      );
      boardGlow.addColorStop(0, `rgba(255, 235, 190, ${(0.36 * light.lampGlow).toFixed(3)})`);
      boardGlow.addColorStop(0.6, `rgba(255, 224, 168, ${(0.16 * light.lampGlow).toFixed(3)})`);
      boardGlow.addColorStop(1, 'rgba(255, 220, 165, 0)');
      ctx.fillStyle = boardGlow;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
    }

    // Lámpara cálida de abrigo en el rincón izquierdo
    this.drawCozyLamp(ctx, light);

    if (hoverTile) {
      this.drawTileDiamond(ctx, hoverTile.x, hoverTile.y, 'rgba(255,255,255,0.34)', '#4be3c4');
    }

    ctx.fillStyle = lerpColor('#d8be9c', '#a98e71', light.night);
    ctx.beginPath();
    ctx.moveTo(p3.x, p3.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p2.x, p2.y + thickness);
    ctx.lineTo(p3.x, p3.y + thickness);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = lerpColor('#c7a782', '#967b5f', light.night);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p2.x, p2.y + thickness);
    ctx.lineTo(p1.x, p1.y + thickness);
    ctx.closePath();
    ctx.fill();
  }

  private drawStation(
    ctx: CanvasRenderingContext2D,
    state: GardenState,
    key: StationKey,
    light: AmbientLighting,
    showXray: boolean,
    visualTime: number
  ): void {
    const st = state.stations[key];
    const c = this.gridToIso(st.x + 0.5, st.y + 0.5);
    const s = this.tileW * 0.3;

    ctx.save();
    if (key === 'dock') {
      const pulse = 0.55 + 0.45 * Math.sin(visualTime * 3.2);
      ctx.fillStyle = '#2c303a';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, s * 1.15, s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#474d5d';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = '#393e4b';
      drawRoundedRect(ctx, c.x - 11, c.y - 16, 22, 13, 5);
      ctx.fill();

      ctx.shadowColor = '#5ef2d6';
      ctx.shadowBlur = 8 + light.night * 10;
      ctx.fillStyle = `rgba(94, 242, 214, ${0.5 + 0.5 * pulse})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y - 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'water') {
      ctx.fillStyle = 'rgba(40,32,26,0.16)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 3, s * 1.15, s * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e8dfd1';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 4, s * 1.1, s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c8baa6';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#73c6eb';
      ctx.shadowColor = '#73c6eb';
      ctx.shadowBlur = light.night * 10;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 5, s * 0.85, s * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      const r = ((visualTime * 0.5) % 1) * s * 0.7;
      ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - r / (s * 0.7))})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 5, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (key === 'fert') {
      ctx.fillStyle = 'rgba(40,32,26,0.16)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 3, s * 0.95, s * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#c97b59';
      drawRoundedRect(ctx, c.x - s * 0.68, c.y - s * 1.25, s * 1.36, s * 1.25, 7);
      ctx.fill();
      ctx.fillStyle = '#6d4c3d';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - s * 1.2, s * 0.58, s * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#99d19c';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - s * 0.55, 5, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'seeds') {
      ctx.fillStyle = 'rgba(40,32,26,0.16)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 3, s * 1.0, s * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#b9885a';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 4, s * 0.95, s * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8f623c';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 5, s * 0.72, s * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5cb5c';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(c.x + i * 3.8, c.y - 6 + (i % 2) * 2, 2.8, 1.8, 0.3 * i, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const flagMap: Record<StationKey, 'knowsDock' | 'knowsWater' | 'knowsFert' | 'knowsSeeds'> = {
      dock: 'knowsDock',
      water: 'knowsWater',
      fert: 'knowsFert',
      seeds: 'knowsSeeds'
    };
    if (showXray && state.mind[flagMap[key]]) {
      ctx.shadowBlur = 0;
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = light.night > 0.5 ? 'rgba(235, 245, 255, 0.85)' : 'rgba(65, 58, 52, 0.78)';
      ctx.fillText(st.label, c.x, c.y - s * 1.55);
    }
    ctx.restore();
  }

  private drawZenStone(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    const c = this.gridToIso(gx + 0.5, gy + 0.5);
    const s = this.tileW * 0.24;
    ctx.save();
    ctx.fillStyle = 'rgba(40,35,30,0.16)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 2, s * 1.05, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 4, s * 0.95, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b4b9be';
    ctx.beginPath();
    ctx.ellipse(c.x - 1, c.y - 11, s * 0.62, s * 0.36, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlant(ctx: CanvasRenderingContext2D, p: PlantState, visualTime: number): void {
    const c = this.gridToIso(p.x + 0.5, p.y + 0.5);
    const s = this.tileW * 0.27;
    const sway = p.state === 'alive' ? Math.sin(visualTime * 2 + p.id) * 1.8 : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(45, 36, 28, 0.18)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 2, s * 0.95, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d47a5e';
    ctx.beginPath();
    ctx.moveTo(c.x - s * 0.65, c.y - s * 0.95);
    ctx.lineTo(c.x + s * 0.65, c.y - s * 0.95);
    ctx.lineTo(c.x + s * 0.45, c.y);
    ctx.lineTo(c.x - s * 0.45, c.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e08b6f';
    drawRoundedRect(ctx, c.x - s * 0.72, c.y - s * 1.12, s * 1.44, s * 0.26, 4);
    ctx.fill();

    ctx.fillStyle = p.water > 30 ? '#5c4033' : '#9c7e65';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - s * 1.0, s * 0.55, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const stemX = c.x;
    const stemY = c.y - s * 1.05;

    if (p.state === 'wilted') {
      ctx.strokeStyle = '#8b7355';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(stemX, stemY);
      ctx.quadraticCurveTo(stemX + 8, stemY - 10, stemX + 13, stemY - 2);
      ctx.stroke();
      ctx.fillStyle = '#a38968';
      ctx.beginPath();
      ctx.ellipse(stemX + 13, stemY - 1, 5, 2.5, 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.stage === 0) {
      ctx.fillStyle = '#d8b46c';
      ctx.beginPath();
      ctx.ellipse(stemX, stemY - 2, 3.5, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const leafColor = p.health < 55 ? '#9ab074' : '#58a86b';
      const h = 10 + p.stage * 7;
      ctx.strokeStyle = leafColor;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(stemX, stemY);
      ctx.quadraticCurveTo(stemX + sway * 0.5, stemY - h * 0.5, stemX + sway, stemY - h);
      ctx.stroke();

      ctx.fillStyle = leafColor;
      const droop = p.water < 22 ? 0.5 : -0.35;
      ctx.beginPath();
      ctx.ellipse(stemX - 6 + sway * 0.4, stemY - h * 0.5, 6.5, 3.2, droop, 0, Math.PI * 2);
      ctx.ellipse(stemX + 6 + sway * 0.4, stemY - h * 0.6, 6.5, 3.2, -droop, 0, Math.PI * 2);
      ctx.fill();

      if (p.stage >= 3) {
        const fx = stemX + sway;
        const fy = stemY - h - 2;
        const petR = p.stage === 4 ? 5.2 : 3.2;
        ctx.fillStyle = p.species.petal;
        for (let a = 0; a < 5; a++) {
          const ang = (a / 5) * Math.PI * 2 + visualTime * 0.2;
          ctx.beginPath();
          ctx.arc(
            fx + Math.cos(ang) * petR,
            fy + Math.sin(ang) * petR,
            petR * 0.72,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = p.species.center;
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.water < 22 || p.nutrients < 18) {
        const bob = Math.sin(visualTime * 3.5) * 2.5;
        ctx.font = '12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.water < 22 ? '💧' : '🌿', stemX, stemY - h - 14 + bob);
      }
    }
    ctx.restore();
  }

  private drawTread(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    phase: number
  ): void {
    ctx.save();
    ctx.fillStyle = '#202229';
    drawRoundedRect(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3e4a';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = '#575c6d';
    const step = 6;
    const offset = ((phase % step) + step) % step;
    for (let tx = x + 3 + offset; tx < x + w - 4; tx += step) {
      ctx.fillRect(tx, y + 1.2, 2.2, h - 2.4);
    }
    ctx.fillStyle = '#d58e57';
    ctx.beginPath();
    ctx.arc(x + h * 0.65, y + h * 0.5, 2.5, 0, Math.PI * 2);
    ctx.arc(x + w - h * 0.65, y + h * 0.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawTibiArmLimb(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    wx: number,
    wy: number,
    archLift: number,
    isFront: boolean
  ): void {
    const cx = (sx + wx) * 0.52;
    const cy = Math.min(sy, wy) - archLift;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Cápsula exterior oscura del bracito articulado
    ctx.strokeStyle = isFront ? '#252831' : '#1f222a';
    ctx.lineWidth = isFront ? 5.6 : 4.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx, cy, wx, wy);
    ctx.stroke();

    // Relleno grafito satinado estilo Tibi
    ctx.strokeStyle = isFront ? '#54596a' : '#404452';
    ctx.lineWidth = isFront ? 3.5 : 2.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx, cy, wx, wy);
    ctx.stroke();

    if (isFront) {
      // Bisel superior suave de luz
      ctx.strokeStyle = 'rgba(255, 245, 232, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 0.8);
      ctx.quadraticCurveTo(cx, cy - 0.8, wx, wy - 0.6);
      ctx.stroke();

      // Medallón de hombro en cobre cálido (articulación principal de Tibi)
      ctx.fillStyle = '#262932';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d58e57';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f6cca2';
      ctx.beginPath();
      ctx.arc(sx - 0.9, sy - 0.9, 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#262932';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Remache de codo en cobre suave
      const ex = 0.25 * sx + 0.5 * cx + 0.25 * wx;
      const ey = 0.25 * sy + 0.5 * cy + 0.25 * wy;
      ctx.fillStyle = '#d58e57';
      ctx.beginPath();
      ctx.arc(ex, ey, 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Manita redondeada de cobre en el extremo
    ctx.fillStyle = isFront ? '#d58e57' : '#b77746';
    ctx.beginPath();
    ctx.arc(wx, wy, isFront ? 2.6 : 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawTibiCradleAndSupply(
    ctx: CanvasRenderingContext2D,
    cradleX: number,
    cradleY: number,
    carrying: GardenState['bot']['carrying'],
    isoLookX: number
  ): void {
    ctx.save();
    ctx.translate(cradleX, cradleY);

    // Bandejita-cuna curva de grafito y cobre («manitas de abrigo» de Tibi)
    ctx.fillStyle = 'rgba(30, 26, 22, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 8.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d303a';
    ctx.strokeStyle = '#d58e57';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(0, 0.8, 8.0, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Interior acolchado oscuro de la cuna
    ctx.fillStyle = '#1e2129';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 5.8, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Suministro acunado con ternura dentro de las manitas de Tibi
    if (carrying === 'water') {
      // Cuenquito cerámico con agua fresca brillante
      ctx.fillStyle = '#f3ebe0';
      ctx.strokeStyle = '#c8b8a4';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, -1.8, 5.1, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f7f1e8';
      ctx.beginPath();
      ctx.ellipse(0, -1.9, 5.1, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = '#58c7f2';
      ctx.shadowColor = '#6ecff6';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.ellipse(0, -2.0, 4.0, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.4, -2.3, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (carrying === 'fert') {
      // Mini macetita de terracota con tierra orgánica y brotecito verde
      ctx.fillStyle = '#d47a5e';
      ctx.beginPath();
      ctx.moveTo(-4.6, -4.4);
      ctx.lineTo(4.6, -4.4);
      ctx.lineTo(3.3, 0.4);
      ctx.lineTo(-3.3, 0.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e49378';
      drawRoundedRect(ctx, -5.1, -5.4, 10.2, 1.9, 1.0);
      ctx.fill();

      ctx.fillStyle = '#5c4033';
      ctx.beginPath();
      ctx.ellipse(0, -4.4, 3.8, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8ad690';
      ctx.beginPath();
      ctx.ellipse(-1.5, -6.3, 2.5, 1.2, -0.45, 0, Math.PI * 2);
      ctx.ellipse(1.6, -6.1, 2.3, 1.1, 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (carrying === 'seed') {
      // Semillita dorada luminosa sobre hojita salvia
      ctx.fillStyle = '#6b9e78';
      ctx.beginPath();
      ctx.ellipse(0, -0.5, 4.8, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.fillStyle = '#f6cb56';
      ctx.shadowColor = '#f5cb5c';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.ellipse(0, -2.4, 4.2, 2.7, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#fff6c7';
      ctx.beginPath();
      ctx.ellipse(-1.1, -3.1, 1.5, 0.8, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Borde frontal protector en cobre + lucecita menta de estado de Tibi
    ctx.strokeStyle = '#ebb481';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0.8, 7.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = '#5ef2d6';
    ctx.beginPath();
    ctx.arc(isoLookX * 3.8, 3.8, 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawTibi(
    ctx: CanvasRenderingContext2D,
    state: GardenState,
    visualTime: number
  ): void {
    const b = state.bot;
    const c = this.gridToIso(b.vx + 0.5, b.vy + 0.5);
    const scale = this.tileW / 58;
    const breath =
      b.state === 'charging' || b.state === 'breathing' || b.state === 'waiting'
        ? Math.sin(visualTime * (Math.PI * 2 * 0.16)) * 1.1
        : 0;

    const dx = Math.cos(b.vAngle);
    const dy = Math.sin(b.vAngle);
    const isoLookX = (dx - dy) * 0.75;
    const isoLookY = (dx + dy) * 0.42;

    // Vector lateral perpendicular en proyección isométrica para que ambos bracitos abracen la cuna
    const sideX = -isoLookY * 15.5;
    const sideY = isoLookX * 5.2;

    const reach = b.carrying ? 20.5 : 16.5;
    const liftY = Math.sin(b.armAngle) * 10.5 + (b.carrying ? -1.8 : 0.8);
    const cradleX = isoLookX * reach;
    const cradleY = -1.2 + isoLookY * 8.5 + liftY;

    const shA = { x: isoLookX * 2.2 - sideX, y: -6.8 - sideY };
    const shB = { x: isoLookX * 2.2 + sideX, y: -6.8 + sideY };
    const wrA = { x: cradleX - sideX * 0.62, y: cradleY - sideY * 0.56 };
    const wrB = { x: cradleX + sideX * 0.62, y: cradleY + sideY * 0.56 };

    const aIsFront = shA.y >= shB.y;
    const backSh = aIsFront ? shB : shA;
    const backWr = aIsFront ? wrB : wrA;
    const frontSh = aIsFront ? shA : shB;
    const frontWr = aIsFront ? wrA : wrB;
    const facingViewer = isoLookY >= -0.05;

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(scale, scale);

    // Sombra suave en el escritorio
    ctx.fillStyle = 'rgba(58, 46, 34, 0.19)';
    ctx.beginPath();
    ctx.ellipse(0, 2.5, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Orugas diferenciales
    this.drawTread(ctx, -20, -14, 38, 8.5, b.leftTreadPos);
    this.drawTread(ctx, -18, -7.5, 38, 9, b.rightTreadPos);

    ctx.save();
    ctx.translate(0, -10 + breath);
    ctx.rotate(b.pitchTilt * (isoLookX >= 0 ? 1 : -1));

    // 1. Bracito trasero (detrás del torso de Tibi para profundidad 3D real)
    this.drawTibiArmLimb(ctx, backSh.x, backSh.y, backWr.x, backWr.y, 4.8, false);

    // Si Tibi mira hacia la pared trasera, dibujar la cuna antes del torso/cabeza
    if (!facingViewer) {
      this.drawTibiCradleAndSupply(ctx, cradleX, cradleY, b.carrying, isoLookX);
    }

    // 2. Torso redondeado de Tibi con detalle cálido en cobre
    ctx.fillStyle = '#454854';
    drawRoundedRect(ctx, -17, -13, 34, 15, 7.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(213, 142, 87, 0.5)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-10, -3.5);
    ctx.lineTo(10, -3.5);
    ctx.stroke();

    // 3. Cabeza expresiva con visor IPS
    ctx.save();
    ctx.translate(0, -20);
    ctx.rotate(b.headTilt);

    ctx.fillStyle = '#363943';
    drawRoundedRect(ctx, -19, -15, 38, 28, 12);
    ctx.fill();

    ctx.fillStyle = '#d58e57';
    drawRoundedRect(ctx, -8, -16.5, 16, 3.2, 1.6);
    ctx.fill();

    const vx = -13 + isoLookX * 4.2;
    const vy = -10 + isoLookY * 2.8;
    ctx.fillStyle = '#12151d';
    drawRoundedRect(ctx, vx, vy, 26, 19, 7);
    ctx.fill();

    renderTibiFace(ctx, vx + 13, vy + 9.5, 0.94, {
      emotion: b.emotion,
      isBlinking: b.isBlinking,
      lookX: b.lookX * 0.6 + isoLookX * 1.2,
      lookY: b.lookY * 0.6 + isoLookY * 0.8,
      time: visualTime,
      yawnAmount: b.yawnAmount
    });

    ctx.restore();

    // 4. Si Tibi mira hacia adelante, la cuna con su suministro queda visible al frente
    if (facingViewer) {
      this.drawTibiCradleAndSupply(ctx, cradleX, cradleY, b.carrying, isoLookX);
    }

    // 5. Bracito delantero con medallón de hombro en cobre sobre el costado cercano
    this.drawTibiArmLimb(ctx, frontSh.x, frontSh.y, frontWr.x, frontWr.y, 5.2, true);

    ctx.restore();
    ctx.restore();
  }

  renderScene(params: {
    ctx: CanvasRenderingContext2D;
    state: GardenState;
    light: AmbientLighting;
    showXray: boolean;
    paused: boolean;
    hoverTile: GridCoord | null;
    visualTime: number;
    particles: VisualParticle[];
    bubbles: VisualBubble[];
  }): void {
    const { ctx, state, light, showXray, paused, hoverTile, visualTime, particles, bubbles } =
      params;

    ctx.clearRect(0, 0, this.width, this.height);
    this.drawDeskAndWalls(ctx, state, light, showXray, hoverTile, visualTime);

    if (showXray && state.bot.path.length > 0 && !paused) {
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(75, 227, 196, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const start = this.gridToIso(state.bot.vx + 0.5, state.bot.vy + 0.5);
      ctx.moveTo(start.x, start.y - 4);
      for (const pt of state.bot.path) {
        const p = this.gridToIso(pt.x + 0.5, pt.y + 0.5);
        ctx.lineTo(p.x, p.y - 4);
      }
      ctx.stroke();
      ctx.restore();
    }

    const drawables: Array<{ depth: number; draw: () => void }> = [];
    for (const k of Object.keys(state.stations) as StationKey[]) {
      const st = state.stations[k];
      drawables.push({
        depth: st.x + st.y - (k === 'dock' ? 0.4 : 0),
        draw: () => this.drawStation(ctx, state, k, light, showXray, visualTime)
      });
    }
    for (const k of state.zenStones) {
      const [x, y] = k.split(',').map(Number);
      drawables.push({ depth: x + y, draw: () => this.drawZenStone(ctx, x, y) });
    }
    for (const p of state.plants) {
      drawables.push({
        depth: p.x + p.y + 0.04,
        draw: () => this.drawPlant(ctx, p, visualTime)
      });
    }
    drawables.push({
      depth: state.bot.vx + state.bot.vy + 0.12,
      draw: () => this.drawTibi(ctx, state, visualTime)
    });

    drawables.sort((a, b) => a.depth - b.depth);
    for (const item of drawables) item.draw();

    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      if (p.type === 'heart') {
        ctx.fillStyle = '#ff7fa3';
        drawMiniHeart(ctx, p.x, p.y, p.size * 0.55);
      } else if (p.type === 'water') {
        ctx.fillStyle = '#6ecff6';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'fert') {
        ctx.fillStyle = '#e0a96d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffd166';
        drawSparkleStar(ctx, p.x, p.y, p.size);
      }
      ctx.restore();
    }

    for (const bu of bubbles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, bu.life);
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = bu.color;
      ctx.fillText(bu.text, bu.x, bu.y);
      ctx.restore();
    }

    if (light.night > 0.25) {
      ctx.save();
      for (const f of this.fireflies) {
        const tw = 0.35 + 0.65 * Math.sin(visualTime * f.speed * 3 + f.phase);
        const fx = (f.x + Math.sin(visualTime * 0.3 + f.phase) * 0.03) * this.width;
        const fy = (f.y + Math.cos(visualTime * 0.4 + f.phase) * 0.025) * this.height;
        ctx.globalAlpha = light.night * tw * 0.8;
        ctx.fillStyle = '#ffe599';
        ctx.shadowColor = '#ffe599';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
