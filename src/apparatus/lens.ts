// 凸透镜：核心光学器材（拟物玻璃质感）。
// 成像计算与渲染完全由「光心 + 物体实际位置」驱动，
// 物体上下移动时，像与光路同步跟随。

import type { IApparatus, Vec2, RenderContext, SceneContext } from '../types';
import { toLocal } from '../core/hittest';
import {
  computeImaging,
  traceRays,
  type ImagingResult,
  type LensOpticsInput,
  focalLengthForWavelength,
  wavelengthToRGB,
  DISPERSION_WAVELENGTHS,
  refractRayAtLens,
} from '../core/optics';
import { drawCandleImage, candleTip } from './candle';

let seq = 0;

export class Lens implements IApparatus {
  readonly id: string;
  readonly typeId = 'lens';
  readonly name = '凸透镜';
  pos: Vec2; // 透镜中心（光心）
  params: Record<string, number> = { f: 10 }; // 焦距 cm
  ports = [];
  angle = 0;
  size = 1;
  locked = false;

  constructor(pos: Vec2, id?: string) {
    this.id = id ?? `lens-${++seq}`;
    this.pos = { ...pos };
  }

  /** 找到场景中的蜡烛（物体），有多个时取第一个 */
  findCandle(ctx: SceneContext): IApparatus | null {
    return ctx.apparatuses.find((a) => a.typeId === 'candle') ?? null;
  }

  update(_dt: number, _ctx: SceneContext): void {
    // 无自身行为
  }

  draw(rc: RenderContext): void {
    this.drawLensBody(rc);
  }

  /** 只画透镜本体 + 焦点标记 */
  private drawLensBody(rc: RenderContext): void {
    const { ctx } = rc;
    const f = this.params.f;
    const s = rc.toScreen(this.pos);
    const halfH = 7 * rc.scale;
    const bulge = 7;

    ctx.save();

    // 支架
    ctx.strokeStyle = '#3a3d46';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - bulge - 6, s.y - halfH - 6);
    ctx.lineTo(s.x - bulge - 6, s.y - halfH + 2);
    ctx.moveTo(s.x + bulge + 6, s.y - halfH - 6);
    ctx.lineTo(s.x + bulge + 6, s.y - halfH + 2);
    ctx.stroke();

    const body = () => {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - halfH);
      ctx.quadraticCurveTo(s.x - bulge, s.y, s.x, s.y + halfH);
      ctx.quadraticCurveTo(s.x + bulge, s.y, s.x, s.y - halfH);
      ctx.closePath();
    };

    const g = ctx.createRadialGradient(
      s.x - bulge * 0.4, s.y - halfH * 0.3, 2,
      s.x, s.y, halfH * 1.3,
    );
    g.addColorStop(0, 'rgba(180,215,255,0.30)');
    g.addColorStop(0.5, 'rgba(120,170,230,0.22)');
    g.addColorStop(1, 'rgba(70,110,170,0.30)');
    body();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = '#8fb8e8';
    ctx.lineWidth = 2.5;
    body();
    ctx.stroke();

    // 高光
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - bulge * 0.7, s.y - halfH * 0.55);
    ctx.quadraticCurveTo(s.x - bulge * 0.45, s.y, s.x - bulge * 0.7, s.y + halfH * 0.55);
    ctx.stroke();

    // 竖直虚线
    ctx.strokeStyle = 'rgba(143,184,232,0.5)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - halfH);
    ctx.lineTo(s.x, s.y + halfH);
    ctx.stroke();
    ctx.setLineDash([]);

    // 焦点标记 F / F' / 2F
    const fpx = f * rc.scale;
    const focusY = s.y + halfH + 10;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    for (const side of [-1, 1]) {
      const fx = s.x + side * fpx;
      ctx.strokeStyle = '#d6a65a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx, s.y - 3);
      ctx.lineTo(fx, s.y + 3);
      ctx.stroke();
      ctx.fillStyle = '#d6a65a';
      ctx.fillText(side < 0 ? 'F' : "F'", fx, focusY);
      const f2x = s.x + side * 2 * fpx;
      ctx.strokeStyle = 'rgba(214,166,90,0.45)';
      ctx.beginPath();
      ctx.moveTo(f2x, s.y - 3);
      ctx.lineTo(f2x, s.y + 3);
      ctx.stroke();
      ctx.fillStyle = 'rgba(214,166,90,0.55)';
      ctx.fillText('2F', f2x, focusY);
    }

    ctx.restore();
  }

  hitTest(p: Vec2): boolean {
    const l = toLocal(this.pos, this.angle, this.size, p);
    return Math.abs(l.x) <= 0.5 && Math.abs(l.y) <= 4.5;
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
 * 透镜成像渲染：找蜡烛 → 算成像 → 画像 → 画光束。
 * 渲染顺序：先画像，再画光线，保证光路始终压在像的上方，
 * 三线汇聚点（像顶）清晰可见。
 */
export function renderLensImaging(
  lens: Lens,
  scene: SceneContext,
  rc: RenderContext,
): void {
  const candle = lens.findCandle(scene);
  if (!candle) return;

  const input: LensOpticsInput = {
    opticalCenter: lens.pos,
    focalLength: lens.params.f,
    objectBase: candle.pos,
    objectTip: candleTip(candle),
    lensHalfHeight: 7, // 与 drawLensBody 的半高一致，保证光线落在透镜内
  };

  if (input.objectBase.x >= input.opticalCenter.x) return; // 物体不在透镜左侧

  const res: ImagingResult = computeImaging(input);
  const rays = traceRays(input, res);
  const { ctx } = rc;

  const screen = (rc: RenderContext, p: Vec2): [number, number] => {
    const s = rc.toScreen(p);
    return [s.x, s.y];
  };

  // ===== 第一步：画像（像在光线下方） =====
  if (res.kind === 'real') {
    drawCandleImage(rc, res.imageBase, res.imageTop, scene.time * 6 + 1, { asImage: true, tint: 'real' });
  } else if (res.kind === 'virtual') {
    drawCandleImage(rc, res.imageBase, res.imageTop, scene.time * 6 + 1, { ghost: true, asImage: true, tint: 'virtual' });
  }
  // res.kind === 'none' 不画像

  // ===== 第二步：画光线（光线压在像上方） =====
  const drawBeam = (pts: Vec2[], color: string, width: number, alpha = 1) => {
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 光晕
    ctx.strokeStyle = color;
    ctx.lineWidth = width + 4;
    ctx.globalAlpha = alpha * 0.25;
    ctx.beginPath();
    ctx.moveTo(...screen(rc, pts[0]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(...screen(rc, pts[i]));
    ctx.stroke();
    // 主线
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...screen(rc, pts[0]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(...screen(rc, pts[i]));
    ctx.stroke();
    ctx.restore();
  };

  // 实线光束（暖黄）
  for (const ray of rays) {
    drawBeam(ray.solid, 'rgba(255,190,70,0.95)', 1.6);
  }
  // 虚线反向延长（虚像，冷灰）
  for (const ray of rays) {
    if (ray.dashed.length >= 2) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(150,165,190,0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(...screen(rc, ray.dashed[0]));
      for (let i = 1; i < ray.dashed.length; i++) ctx.lineTo(...screen(rc, ray.dashed[i]));
      ctx.stroke();
      ctx.restore();
    }
  }
  // ===== 色散层：白光经透镜按波长散开成彩虹 =====
  if ((scene as { dispersion?: boolean }).dispersion) {
    const O = input.opticalCenter;
    const f0 = lens.params.f;
    const top = O.y + 7;
    const bot = O.y - 7;
    const y = Math.max(bot, Math.min(top, input.objectTip.y));
    const atLens: Vec2 = { x: O.x, y };
    // 入射白光（从物体顶点水平到透镜）
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    const wa = screen(rc, input.objectTip);
    const wb = screen(rc, atLens);
    ctx.moveTo(wa[0], wa[1]);
    ctx.lineTo(wb[0], wb[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // 出射彩虹：每个波长折射到自己的焦点
    for (const wl of DISPERSION_WAVELENGTHS) {
      const fw = focalLengthForWavelength(f0, wl);
      const focus: Vec2 = { x: O.x + fw, y: O.y };
      const dirx = focus.x - atLens.x;
      const diry = focus.y - atLens.y;
      const len = Math.hypot(dirx, diry) || 1;
      const ext = Math.max(Math.abs(dirx) + 6, 16);
      const end: Vec2 = { x: atLens.x + (dirx / len) * ext, y: atLens.y + (diry / len) * ext };
      const rrggbb = wavelengthToRGB(wl);
      drawBeam([atLens, end], `rgba(${rrggbb[0]},${rrggbb[1]},${rrggbb[2]},0.9)`, 1.4);
    }
  }
  // ===== 多光线扇：从物体顶点发扇形光线，焦距平面法折射（默认关） =====
  if ((scene as { rayFan?: boolean }).rayFan) {
    const O = input.opticalCenter;
    const f = lens.params.f;
    const tip = input.objectTip;
    const halfH = input.lensHalfHeight ?? 7;
    const N = 9; // 扇形光线条数
    ctx.save();
    for (let i = 0; i <= N; i++) {
      const targetY = O.y - halfH + (2 * halfH * i) / N;
      const dx = O.x - tip.x;
      if (dx <= 0) continue;
      const dy = targetY - tip.y;
      const len = Math.hypot(dx, dy) || 1;
      const dir: Vec2 = { x: dx / len, y: dy / len };
      const r = refractRayAtLens(O, f, halfH, tip, dir);
      if (!r.hitPoint) continue;
      const ext = Math.max(Math.abs(O.x - tip.x) + 8, 16);
      const outEnd: Vec2 = {
        x: r.hitPoint.x + r.outDir.x * ext,
        y: r.hitPoint.y + r.outDir.y * ext,
      };
      drawBeam([tip, r.hitPoint], 'rgba(255,190,70,0.32)', 1.0);
      drawBeam([r.hitPoint, outEnd], 'rgba(255,190,70,0.32)', 1.0);
    }
    ctx.restore();
  }
  // ===== 第三步：流动光点（光沿光线传播的动效） =====
  const flowT = scene.time * 0.7;
  for (const ray of rays) {
    const pts = ray.solid;
    if (pts.length < 2) continue;
    const segs: Array<{ a: [number, number]; b: [number, number]; len: number }> = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = screen(rc, pts[i]);
      const b = screen(rc, pts[i + 1]);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push({ a, b, len });
      total += len;
    }
    for (const phase of [0, 0.5]) {
      let d = ((flowT + phase) % 1) * total;
      for (const s of segs) {
        if (d <= s.len) {
          const k = s.len === 0 ? 0 : d / s.len;
          const x = s.a[0] + (s.b[0] - s.a[0]) * k;
          const y = s.a[1] + (s.b[1] - s.a[1]) * k;
          const grad = ctx.createRadialGradient(x, y, 0, x, y, 5);
          grad.addColorStop(0, 'rgba(255,244,210,0.95)');
          grad.addColorStop(1, 'rgba(255,200,80,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        d -= s.len;
      }
    }
  }
}
