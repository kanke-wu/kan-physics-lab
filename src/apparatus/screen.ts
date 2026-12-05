// 光屏：拟物加厚磨砂白屏 + 金属边框，承接实像。
// renderScreenProjection 处理所有成像情况：
//   实像（u>f）：屏在像距处→清晰倒立实像；偏离→模糊光斑（弥散圆）
//   不成像（u≈f）：平行光均匀亮斑
//   虚像（u<f）：发散光斑 + 提示「虚像无法用光屏承接」

import type { IApparatus, Vec2, RenderContext, SceneContext } from '../types';
import { toLocal } from '../core/hittest';
import { computeImaging, type LensOpticsInput } from '../core/optics';
import { drawCandleImage, candleTip } from './candle';

let seq = 0;

export class Screen implements IApparatus {
  readonly id: string;
  readonly typeId = 'screen';
  readonly name = '光屏';
  pos: Vec2;
  params: Record<string, number> = { h: 12 }; // 屏高 cm
  ports = [];
  angle = 0;
  size = 1;
  locked = false;

  constructor(pos: Vec2, id?: string) {
    this.id = id ?? `screen-${++seq}`;
    this.pos = { ...pos };
  }

  update(_dt: number, _ctx: SceneContext): void {
    // 无行为
  }

  draw(rc: RenderContext): void {
    const { ctx } = rc;
    const h = this.params.h;
    const s = rc.toScreen(this.pos);
    const half = (h / 2) * rc.scale;
    const thick = 7; // 屏幕厚度（像素，加厚）

    ctx.save();

    // 底座（加宽，更稳）
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + half + 12, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 金属立柱（加粗）
    ctx.strokeStyle = '#4a4e58';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + half);
    ctx.lineTo(s.x, s.y + half + 10);
    ctx.stroke();

    // ---- 加厚磨砂白屏（带厚度立体感） ----
    // 侧面（右侧厚度，营造立体）
    ctx.fillStyle = '#b8bec9';
    ctx.fillRect(s.x + 2, s.y - half, thick, half * 2);
    // 侧面高光
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(s.x + 2, s.y - half, 2, half * 2);

    // 屏幕正面（磨砂白）
    ctx.fillStyle = 'rgba(235,238,244,0.94)';
    ctx.fillRect(s.x - thick, s.y - half, thick + 2, half * 2);

    // 磨砂纹理（细横纹）
    ctx.strokeStyle = 'rgba(200,205,215,0.6)';
    ctx.lineWidth = 1;
    for (let yy = s.y - half; yy < s.y + half; yy += 4) {
      ctx.beginPath();
      ctx.moveTo(s.x - thick, yy);
      ctx.lineTo(s.x + thick, yy);
      ctx.stroke();
    }

    // 金属边框（上下）
    ctx.strokeStyle = '#5a5f6b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(s.x - thick, s.y - half);
    ctx.lineTo(s.x + thick, s.y - half);
    ctx.moveTo(s.x - thick, s.y + half);
    ctx.lineTo(s.x + thick, s.y + half);
    ctx.stroke();

    // 左边缘高光
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x - thick, s.y - half);
    ctx.lineTo(s.x - thick, s.y + half);
    ctx.stroke();

    ctx.restore();
  }

  hitTest(p: Vec2): boolean {
    const h = this.params.h;
    const l = toLocal(this.pos, this.angle, this.size, p);
    return Math.abs(l.x) <= 0.8 && Math.abs(l.y) <= h / 2 + 0.5;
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

/**
 * 光屏投影：把成像结果显示在光屏上。
 * 由 App 每帧遍历场景中的光屏调用。
 */
export function renderScreenProjection(
  screen: Screen,
  scene: SceneContext,
  rc: RenderContext,
): void {
  const lens = scene.apparatuses.find((a) => a.typeId === 'lens');
  const candle = scene.apparatuses.find((a) => a.typeId === 'candle');
  if (!lens || !candle) return;

  const input: LensOpticsInput = {
    opticalCenter: lens.pos,
    focalLength: lens.params.f,
    objectBase: candle.pos,
    objectTip: candleTip(candle),
  };
  if (input.objectBase.x >= input.opticalCenter.x) return;

  const res = computeImaging(input);
  const { ctx } = rc;
  const s = rc.toScreen(screen.pos);
  const half = (screen.params.h / 2) * rc.scale;

  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x - 7, s.y - half, 14, half * 2);
  ctx.clip();

  if (res.kind === 'real') {
    const imageX = res.imageBase.x;
    const d = screen.pos.x - imageX;

    if (Math.abs(d) < 0.4) {
      // 清晰倒立实像（青绿冷色，与物体区分）
      const imgBase: Vec2 = { x: screen.pos.x, y: res.imageBase.y };
      const imgTip: Vec2 = { x: screen.pos.x, y: res.imageTop.y };
      drawCandleImage(rc, imgBase, imgTip, scene.time * 6 + 1, { asImage: true, tint: 'real' });
    } else {
      // 模糊光斑（弥散圆）
      const spread = Math.abs(d);
      const r = Math.min(half - 2, 3 + spread * rc.scale * 1.1);
      const alpha = Math.max(0.15, 1 - spread * 0.35);
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      g.addColorStop(0, `rgba(180,230,200,${alpha})`);
      g.addColorStop(1, 'rgba(120,170,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, r, Math.min(r * 1.6, half - 2), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (res.kind === 'virtual') {
    const r = half - 4;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    g.addColorStop(0, 'rgba(120,140,180,0.35)');
    g.addColorStop(1, 'rgba(80,100,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,210,230,0.85)';
    ctx.font = `${Math.max(11, 0.5 * rc.scale)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('虚像·无法用光屏承接', s.x, s.y + 4);
  } else {
    const g = ctx.createLinearGradient(s.x, s.y - half, s.x, s.y + half);
    g.addColorStop(0, 'rgba(200,210,230,0.25)');
    g.addColorStop(1, 'rgba(200,210,230,0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - 7, s.y - half, 14, half * 2);
    ctx.fillStyle = 'rgba(200,210,230,0.85)';
    ctx.font = `${Math.max(11, 0.5 * rc.scale)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('平行光·不成像', s.x, s.y + 4);
  }

  ctx.restore();
}
