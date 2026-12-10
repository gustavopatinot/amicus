import type { BotState } from '../engine/types.ts';
import { renderVectorcitoFace } from './face.ts';

export function renderLiveIPS(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bot: BotState,
  visualTime: number,
  calmBreathing = false
): void {
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 6, w * 0.5, h * 0.5, w * 0.65);
  grad.addColorStop(0, '#1c222e');
  grad.addColorStop(1, '#0e1118');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Halo sutil de respiración lenta (0.14 Hz) para co-regulación sensorial
  if (calmBreathing || bot.state === 'breathing' || bot.state === 'waiting') {
    const breathWave = 0.5 + 0.5 * Math.sin(visualTime * Math.PI * 2 * 0.14);
    ctx.save();
    ctx.strokeStyle = `rgba(94, 242, 214, ${(0.06 + 0.12 * breathWave).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.52, 38 + breathWave * 5, 24 + breathWave * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(w * 0.5, h * 0.52);
  ctx.rotate(bot.headTilt * 0.9);
  renderVectorcitoFace(ctx, 0, 0, 2.45, {
    emotion: bot.emotion,
    isBlinking: bot.isBlinking,
    lookX: bot.lookX * 1.1,
    lookY: bot.lookY * 1.1,
    time: visualTime,
    yawnAmount: bot.yawnAmount
  });
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.52, 0);
  ctx.lineTo(w * 0.24, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
}
