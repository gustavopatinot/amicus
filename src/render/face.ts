import type { Emotion } from '../engine/types.ts';
import { lerp } from '../engine/simulation.ts';

export interface FaceRenderParams {
  emotion: Emotion;
  isBlinking: boolean;
  lookX: number;
  lookY: number;
  time: number;
  yawnAmount: number;
}

function parseColorChannels(color: string): [number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : hex;
    const num = parseInt(full, 16);
    if (Number.isFinite(num)) {
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }
  }
  const rgbMatch = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return [250, 240, 226];
}

export function lerpColor(colorA: string, colorB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [ar, ag, ab] = parseColorChannels(colorA);
  const [br, bg, bb] = parseColorChannels(colorB);
  const r = Math.round(lerp(ar, br, clamped));
  const g = Math.round(lerp(ag, bg, clamped));
  const b = Math.round(lerp(ab, bb, clamped));
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number
): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.55);
  ctx.bezierCurveTo(
    x - s * 1.25,
    y - s * 0.45,
    x - s * 0.65,
    y - s * 1.35,
    x,
    y - s * 0.5
  );
  ctx.bezierCurveTo(
    x + s * 0.65,
    y - s * 1.35,
    x + s * 1.25,
    y - s * 0.45,
    x,
    y + s * 0.55
  );
  ctx.closePath();
  ctx.fill();
}

export function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.36;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Renderiza las 14 expresiones faciales oficiales de Tibi en cualquier escala
 * (tanto en el chasis isométrico como en el Visor IPS frontal en vivo).
 */
export function renderTibiFace(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  st: FaceRenderParams
): void {
  const { emotion, isBlinking, lookX, lookY, time, yawnAmount } = st;
  const gap = 5.6 * scale;
  const lx = cx - gap + lookX * scale;
  const rx = cx + gap + lookX * scale;
  const ey = cy + lookY * scale;

  ctx.save();
  const baseColor =
    emotion === 'triste'
      ? '#79d0f2'
      : emotion === 'mimado'
        ? '#ff88ac'
        : '#5ef2d6';
  ctx.shadowColor = baseColor;
  ctx.shadowBlur = 7 * scale;
  ctx.fillStyle = baseColor;
  ctx.strokeStyle = baseColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawBlush = (alpha = 0.78) => {
    ctx.save();
    ctx.shadowColor = '#ff8fab';
    ctx.shadowBlur = 6 * scale;
    ctx.fillStyle = '#ff8fab';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(cx - 9.2 * scale, cy + 4.4 * scale, 2.7 * scale, 1.5 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 9.2 * scale, cy + 4.4 * scale, 2.7 * scale, 1.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (emotion === 'durmiendo') {
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 2.2);
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(lx - 3.6 * scale, ey + 1 * scale);
    ctx.lineTo(lx + 3.6 * scale, ey + 1 * scale);
    ctx.moveTo(rx - 3.6 * scale, ey + 1 * scale);
    ctx.lineTo(rx + 3.6 * scale, ey + 1 * scale);
    ctx.stroke();
  } else if (emotion === 'cargando') {
    const pulse = 0.7 + 0.3 * Math.sin(time * 4);
    ctx.fillStyle = '#6cf7b5';
    ctx.shadowColor = '#6cf7b5';
    ctx.globalAlpha = pulse;
    drawRoundedRect(ctx, lx - 3.6 * scale, ey - 1.6 * scale, 7.2 * scale, 4.2 * scale, 2.1 * scale);
    ctx.fill();
    drawRoundedRect(ctx, rx - 3.6 * scale, ey - 1.6 * scale, 7.2 * scale, 4.2 * scale, 2.1 * scale);
    ctx.fill();
    drawSparkleStar(ctx, cx, cy - 6.8 * scale, 2.4 * scale * pulse);
  } else if (emotion === 'triste') {
    ctx.save();
    ctx.translate(lx, ey + 0.8 * scale);
    ctx.rotate(-0.22);
    drawRoundedRect(ctx, -3.5 * scale, -3.4 * scale, 7.0 * scale, 6.8 * scale, 3.2 * scale);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(rx, ey + 0.8 * scale);
    ctx.rotate(0.22);
    drawRoundedRect(ctx, -3.5 * scale, -3.4 * scale, 7.0 * scale, 6.8 * scale, 3.2 * scale);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#12151d';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(lx - 4.5 * scale, ey - 4.5 * scale);
    ctx.lineTo(lx + 4.5 * scale, ey - 2.0 * scale);
    ctx.lineTo(lx + 4.5 * scale, ey - 6.5 * scale);
    ctx.lineTo(lx - 4.5 * scale, ey - 6.5 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(rx + 4.5 * scale, ey - 4.5 * scale);
    ctx.lineTo(rx - 4.5 * scale, ey - 2.0 * scale);
    ctx.lineTo(rx - 4.5 * scale, ey - 6.5 * scale);
    ctx.lineTo(rx + 4.5 * scale, ey - 6.5 * scale);
    ctx.closePath();
    ctx.fill();

    const tearPhase = (time * 0.75) % 1;
    const tearY = ey + 3.2 * scale + tearPhase * 6.5 * scale;
    ctx.fillStyle = '#9ee2ff';
    ctx.globalAlpha = 1 - tearPhase * 0.7;
    ctx.beginPath();
    ctx.arc(rx + 1.8 * scale, tearY, 1.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (emotion === 'mimado') {
    const pulse = 1 + 0.08 * Math.sin(time * 8);
    drawMiniHeart(ctx, lx, ey + 0.4 * scale, 4.0 * scale * pulse);
    drawMiniHeart(ctx, rx, ey + 0.4 * scale, 4.0 * scale * pulse);
    drawBlush(0.9);
  } else if (emotion === 'feliz') {
    ctx.lineWidth = 2.6 * scale;
    for (const ex of [lx, rx]) {
      ctx.beginPath();
      ctx.arc(ex, ey + 2.2 * scale, 4.0 * scale, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    drawBlush(0.75);
  } else if (emotion === 'aja') {
    const pulse = 1 + 0.14 * Math.sin(time * 10);
    drawSparkleStar(ctx, lx, ey, 4.5 * scale * pulse);
    drawSparkleStar(ctx, rx, ey, 4.5 * scale * pulse);
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 0;
    drawSparkleStar(ctx, lx, ey, 1.8 * scale);
    drawSparkleStar(ctx, rx, ey, 1.8 * scale);
  } else if (emotion === 'orgulloso') {
    ctx.lineWidth = 2.5 * scale;
    for (const ex of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3.8 * scale, ey + 1.2 * scale);
      ctx.quadraticCurveTo(ex, ey - 3.4 * scale, ex + 3.8 * scale, ey + 1.2 * scale);
      ctx.stroke();
    }
    drawBlush(0.55);
  } else if (isBlinking) {
    ctx.lineWidth = 2.1 * scale;
    ctx.beginPath();
    ctx.moveTo(lx - 3.6 * scale, ey);
    ctx.lineTo(lx + 3.6 * scale, ey);
    ctx.moveTo(rx - 3.6 * scale, ey);
    ctx.lineTo(rx + 3.6 * scale, ey);
    ctx.stroke();
  } else if (emotion === 'cuidando') {
    drawRoundedRect(ctx, lx - 3.6 * scale, ey - 3.2 * scale, 7.2 * scale, 6.8 * scale, 3.2 * scale);
    ctx.fill();
    drawRoundedRect(ctx, rx - 3.6 * scale, ey - 3.2 * scale, 7.2 * scale, 6.8 * scale, 3.2 * scale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx - 1 * scale, ey - 1 * scale, 1.2 * scale, 0, Math.PI * 2);
    ctx.arc(rx - 1 * scale, ey - 1 * scale, 1.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    drawBlush(0.45);
  } else if (emotion === 'pensando') {
    drawRoundedRect(ctx, lx - 3.5 * scale, ey - 1.7 * scale, 7.0 * scale, 3.8 * scale, 1.9 * scale);
    ctx.fill();
    drawRoundedRect(ctx, rx - 3.6 * scale, ey - 5.2 * scale, 7.2 * scale, 9.8 * scale, 3.5 * scale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx + 1.1 * scale, ey - 2.3 * scale, 1.3 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (emotion === 'preocupado') {
    drawRoundedRect(ctx, lx - 3.5 * scale, ey - 4.4 * scale, 7.0 * scale, 8.8 * scale, 3.4 * scale);
    ctx.fill();
    drawRoundedRect(ctx, rx - 3.5 * scale, ey - 4.4 * scale, 7.0 * scale, 8.8 * scale, 3.4 * scale);
    ctx.fill();
    ctx.fillStyle = '#12151d';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(lx - 4.2 * scale, ey - 2.2 * scale);
    ctx.lineTo(lx + 4.2 * scale, ey - 5.2 * scale);
    ctx.lineTo(lx - 4.2 * scale, ey - 6.0 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rx + 4.2 * scale, ey - 2.2 * scale);
    ctx.lineTo(rx - 4.2 * scale, ey - 5.2 * scale);
    ctx.lineTo(rx + 4.2 * scale, ey - 6.0 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (emotion === 'resiliente') {
    drawRoundedRect(ctx, lx - 3.6 * scale, ey - 3.8 * scale, 7.2 * scale, 7.8 * scale, 3.2 * scale);
    ctx.fill();
    drawRoundedRect(ctx, rx - 3.6 * scale, ey - 3.8 * scale, 7.2 * scale, 7.8 * scale, 3.2 * scale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx, ey - 1.2 * scale, 1.3 * scale, 0, Math.PI * 2);
    ctx.arc(rx, ey - 1.2 * scale, 1.3 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (emotion === 'somnoliento') {
    drawRoundedRect(ctx, lx - 3.6 * scale, ey - 1.0 * scale, 7.2 * scale, 5.2 * scale, 2.4 * scale);
    ctx.fill();
    drawRoundedRect(ctx, rx - 3.6 * scale, ey - 1.0 * scale, 7.2 * scale, 5.2 * scale, 2.4 * scale);
    ctx.fill();
    ctx.fillStyle = '#12151d';
    ctx.shadowBlur = 0;
    ctx.fillRect(lx - 4.2 * scale, ey - 4.8 * scale, 8.4 * scale, 4.2 * scale);
    ctx.fillRect(rx - 4.2 * scale, ey - 4.8 * scale, 8.4 * scale, 4.2 * scale);
  } else if (emotion === 'observando' && yawnAmount > 0.06) {
    ctx.lineWidth = 2.2 * scale;
    for (const ex of [lx, rx]) {
      ctx.beginPath();
      ctx.arc(ex, ey + 1.0 * scale, 3.5 * scale, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy + 4.8 * scale,
      2.2 * scale * yawnAmount,
      2.8 * scale * yawnAmount,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else {
    const h = emotion === 'observando' ? 9.8 * scale : 9.4 * scale;
    drawRoundedRect(ctx, lx - 3.5 * scale, ey - h / 2, 7.0 * scale, h, 3.5 * scale);
    ctx.fill();
    drawRoundedRect(ctx, rx - 3.5 * scale, ey - h / 2, 7.0 * scale, h, 3.5 * scale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx - 1.1 * scale, ey - 1.9 * scale, 1.3 * scale, 0, Math.PI * 2);
    ctx.arc(rx - 1.1 * scale, ey - 1.9 * scale, 1.3 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
