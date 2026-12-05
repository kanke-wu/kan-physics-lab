// 蜡烛：拟物绘制（物体 + 成像用「像」共用一套绘制）。
// 两种画法：
//   drawCandleSkeuo(base, h)   —— 从 base 竖直向上画（物体用，靠 Scene 的 rotate/scale 变换）
//   drawCandleImage(base, tip) —— 沿 base→tip 真实方向画（像用，光路汇聚点与像顶严格重合）
// tint 区分物体与像：
//   object  —— 暖色实体蜡烛（物体）
//   real    —— 青绿冷色（实像，倒立）
//   virtual —— 淡紫半透明（虚像，正立）

import type { IApparatus, Vec2, RenderContext, SceneContext } from '../types';
import { toLocal } from '../core/hittest';

let seq = 0;

export class Candle implements IApparatus {
  readonly id: string;
  readonly typeId = 'candle';
  readonly name = '蜡烛（物体）';
  pos: Vec2;
  params: Record<string, number> = { h: 3 };
  ports = [];
  angle = 0;
  size = 1;
  locked = false;
  private t = Math.random() * 100;

  constructor(pos: Vec2, id?: string) {
    this.id = id ?? `candle-${++seq}`;
    this.pos = { ...pos };
  }

  update(dt: number, ctx: SceneContext): void {
    this.t += dt;
    const snap = (ctx as { snapCandleToAxis?: boolean }).snapCandleToAxis;
    if (snap && ctx.draggingId !== this.id) {
      const lens = ctx.apparatuses.find((a) => a.typeId === 'lens');
      if (lens) this.pos.y = lens.pos.y;
    }
  }

  draw(rc: RenderContext): void {
    drawCandleSkeuo(rc, this.pos, this.params.h, this.t, { tint: 'object' });
  }

  hitTest(p: Vec2): boolean {
    const h = this.params.h;
    const l = toLocal(this.pos, this.angle, this.size, p);
    return (
      Math.abs(l.x) <= 0.6 &&
      l.y >= -0.3 &&
      l.y <= h + 0.5
    );
  }

  serialize(): unknown {
    return { typeId: this.typeId, id: this.id, pos: this.pos, params: this.params, angle: this.angle, size: this.size, locked: this.locked };
  }

  deserialize(data: unknown): void {
    const d = data as { pos: Vec2; params?: Record<string, number> };
    this.pos = { ...d.pos };
    if (d.params) this.params = { ...d.params };
  }
}

export type CandleTint = 'object' | 'real' | 'virtual';

export interface CandleDrawOpts {
  flip?: boolean;
  ghost?: boolean;
  asImage?: boolean;
  tint?: CandleTint;
}

interface Palette {
  body: [string, string, string];
  flameOuter: [string, string];
  flameInner: string;
  glow: string;
}

const PALETTES: Record<CandleTint, Palette> = {
  object: {
    body: ['#e8d9b8', '#fff6e0', '#c9b48a'],
    flameOuter: ['rgba(255,210,90,0.95)', 'rgba(255,120,30,0)'],
    flameInner: 'rgba(255,250,220,1)',
    glow: 'rgba(255,180,70,0.10)',
  },
  real: {
    body: ['#b8ccd9', '#e0eef6', '#8ab0c9'],
    flameOuter: ['rgba(130,230,205,0.9)', 'rgba(40,170,160,0)'],
    flameInner: 'rgba(210,255,245,1)',
    glow: 'rgba(120,220,200,0.10)',
  },
  virtual: {
    body: ['#c5c0d8', '#eae6f6', '#9a92c0'],
    flameOuter: ['rgba(190,175,235,0.8)', 'rgba(130,105,200,0)'],
    flameInner: 'rgba(235,230,255,1)',
    glow: 'rgba(170,150,230,0.10)',
  },
};

/**
 * 核心局部绘制：在「原点 = 蜡烛底部、向上 = 蜡烛方向」的局部坐标系里画。
 * hWorld 为蜡烛长度（世界单位，cm）。
 */
function drawCandleLocal(rc: RenderContext, hWorld: number, t: number, opts?: CandleDrawOpts): void {
  const { ctx } = rc;
  const scale = rc.scale;
  const flip = opts?.flip ?? false;
  const asImage = opts?.asImage ?? false;
  const pal = PALETTES[opts?.tint ?? 'object'];
  const flameR = Math.max(4, 0.35 * scale);
  const bodyH = hWorld * 0.55 * scale;
  const bodyW = 0.35 * scale;

  if (flip) ctx.scale(1, -1);

  // 蜡身
  const bodyGrad = ctx.createLinearGradient(-bodyW, 0, bodyW, 0);
  bodyGrad.addColorStop(0, pal.body[0]);
  bodyGrad.addColorStop(0.45, pal.body[1]);
  bodyGrad.addColorStop(1, pal.body[2]);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(-bodyW, -bodyH, bodyW * 2, bodyH);

  // 蜡芯
  ctx.strokeStyle = 'rgba(60,55,50,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -bodyH);
  ctx.lineTo(0, -bodyH - flameR * 0.4);
  ctx.stroke();

  // 物高箭头标记（仅物体）
  if (!asImage) {
    const topY = -hWorld * scale;
    ctx.strokeStyle = '#ff5b5b';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, topY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff5b5b';
    const head = 6;
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(-head, topY + head);
    ctx.lineTo(head, topY + head);
    ctx.closePath();
    ctx.fill();
  }

  // 火焰
  const flick = Math.sin(t * 14) * 0.12 + Math.sin(t * 31) * 0.06;
  const fx = flick * flameR;
  const fy = -bodyH - flameR * 0.4;
  const outer = ctx.createRadialGradient(fx, fy - flameR * 0.2, flameR * 0.1, fx, fy, flameR * 1.6);
  outer.addColorStop(0, pal.flameOuter[0]);
  outer.addColorStop(0.5, pal.flameOuter[0]);
  outer.addColorStop(1, pal.flameOuter[1]);
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.ellipse(fx, fy, flameR * 0.75, flameR * 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const inner = ctx.createRadialGradient(fx, fy + flameR * 0.4, 0, fx, fy + flameR * 0.4, flameR * 0.6);
  inner.addColorStop(0, pal.flameInner);
  inner.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.ellipse(fx, fy + flameR * 0.3, flameR * 0.35, flameR * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 环境光晕
  ctx.fillStyle = pal.glow;
  ctx.beginPath();
  ctx.ellipse(fx, fy, flameR * 2.6, flameR * 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 竖直绘制：从 base 向上画高度 h 的蜡烛（物体用）。
 */
export function drawCandleSkeuo(
  rc: RenderContext,
  base: Vec2,
  h: number,
  t: number,
  opts?: CandleDrawOpts,
): void {
  const { ctx } = rc;
  const s = rc.toScreen(base);
  const ghost = opts?.ghost ?? false;
  const asImage = opts?.asImage ?? false;

  ctx.save();
  if (ghost) ctx.globalAlpha = 0.55;

  if (!asImage) {
    // 地面投影（translate 前画，不随旋转）
    const flameR = Math.max(4, 0.35 * rc.scale);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 12, flameR * 2.2, flameR * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(s.x, s.y);
  drawCandleLocal(rc, h, t, opts);
  ctx.restore();
}

/**
 * 方向绘制：沿 base→tip 真实方向画蜡烛（像用）。
 * 保证像顶与光路汇聚点严格重合。
 */
export function drawCandleImage(
  rc: RenderContext,
  base: Vec2,
  tip: Vec2,
  t: number,
  opts?: CandleDrawOpts,
): void {
  const { ctx } = rc;
  const s = rc.toScreen(base);
  const e = rc.toScreen(tip);
  const len = Math.hypot(tip.x - base.x, tip.y - base.y);
  if (len < 1e-6) return;

  const dx = e.x - s.x;
  const dy = e.y - s.y;
  // rotate 角度使局部「向上」方向对齐 base→tip（屏幕坐标，y 向下）
  const ang = Math.atan2(dx, -dy);

  ctx.save();
  if (opts?.ghost) ctx.globalAlpha = 0.55;
  ctx.translate(s.x, s.y);
  ctx.rotate(ang);
  drawCandleLocal(rc, len, t, opts);
  ctx.restore();
}

/** 计算物体顶点（含 size 缩放与 angle 旋转）的世界坐标 */
export function candleTip(c: IApparatus): Vec2 {
  const h = (c.params.h ?? 3) * c.size;
  const rad = (c.angle * Math.PI) / 180;
  return { x: c.pos.x - h * Math.sin(rad), y: c.pos.y + h * Math.cos(rad) };
}
