// 渲染器：负责 世界坐标 ↔ 屏幕坐标 变换，以及深黑实验台背景绘制。
// 引擎层不依赖任何具体器材。

import type { Vec2, RenderContext } from '../types';

/** 相机：定义世界原点在屏幕上的位置与缩放比 */
export class Camera {
  /** 世界原点（cm 坐标）对应的屏幕像素位置 */
  origin: Vec2;
  /** 缩放：1 世界单位 = scale 像素 */
  scale: number;

  constructor(origin: Vec2, scale: number) {
    this.origin = origin;
    this.scale = scale;
  }

  /** 世界坐标 → 屏幕坐标（y 轴向上为正） */
  toScreen(p: Vec2): Vec2 {
    return {
      x: this.origin.x + p.x * this.scale,
      y: this.origin.y - p.y * this.scale,
    };
  }

  /** 屏幕坐标 → 世界坐标 */
  toWorld(p: Vec2): Vec2 {
    return {
      x: (p.x - this.origin.x) / this.scale,
      y: (this.origin.y - p.y) / this.scale,
    };
  }

  /** 构造一个渲染上下文，供器材 draw 使用 */
  context(ctx: CanvasRenderingContext2D): RenderContext {
    return {
      ctx,
      toScreen: (p) => this.toScreen(p),
      scale: this.scale,
    };
  }
}

/** 绘制深黑实验台背景（丝绒质感 + 淡化网格 + 光轴） */
export function drawGrid(ctx: CanvasRenderingContext2D, cam: Camera, w: number, h: number): void {
  const { origin, scale } = cam;

  // 深黑背景：自上而下的径向渐变，营造实验台丝绒布的纵深感
  const bg = ctx.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#1c1e24');
  bg.addColorStop(0.6, '#141519');
  bg.addColorStop(1, '#0a0a0d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 世界坐标范围（当前可视区域）
  const worldLeft = (0 - origin.x) / scale;
  const worldRight = (w - origin.x) / scale;
  const worldBottom = (0 - origin.y) / scale;
  const worldTop = (h - origin.y) / scale;

  // 网格间距：根据缩放取「1/2/5 × 10^n」的漂亮值
  const target = 44;
  const rawStep = target / scale;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let step: number;
  if (norm < 1.5) step = mag;
  else if (norm < 3.5) step = 2 * mag;
  else if (norm < 7.5) step = 5 * mag;
  else step = 10 * mag;

  // 淡化网格（暗色细线，融入黑布）
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  const startX = Math.floor(worldLeft / step) * step;
  for (let x = startX; x <= worldRight; x += step) {
    const sx = Math.round(origin.x + x * scale) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
  }
  const startY = Math.floor(worldBottom / step) * step;
  for (let y = startY; y <= worldTop; y += step) {
    const sy = Math.round(origin.y - y * scale) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
  }
  ctx.stroke();

  // 光轴：暗金色细线，带一点发光，凸显主光轴
  const ax = Math.round(origin.y) + 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(214,166,90,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, ax);
  ctx.lineTo(w, ax);
  ctx.stroke();
  ctx.restore();
}
