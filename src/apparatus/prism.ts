// 三棱镜：白光经两次 Snell 折射产生色散（彩虹）。
// 拟物玻璃质感，内置白光光源，拖入即可观察色散。
// 物理：Cauchy 色散折射率 + Snell 定律（向量形式），
//       短波长（紫）折射率大、偏折大；长波长（红）偏折小。

import type { IApparatus, Vec2, RenderContext, SceneContext } from '../types';
import { toLocal } from '../core/hittest';
import {
  refractiveIndex,
  wavelengthToRGB,
  DISPERSION_WAVELENGTHS,
  snellRefract,
} from '../core/optics';

let seq = 0;

// 棱镜几何（世界坐标，cm）：等腰三角形，顶角朝上
const PW = 4; // 底边半宽
const PH = 5; // 顶点到底边高度

/** 归一化向量 */
function norm(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

/** 两条直线求交（P1 + t*d1 = P2 + s*d2），无解返回 null */
function intersectLine(P1: Vec2, d1: Vec2, P2: Vec2, d2: Vec2): Vec2 | null {
  const denom = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(denom) < 1e-9) return null;
  const dx = P2.x - P1.x;
  const dy = P2.y - P1.y;
  const t = (dx * d2.y - dy * d2.x) / denom;
  return { x: P1.x + t * d1.x, y: P1.y + t * d1.y };
}

export class Prism implements IApparatus {
  readonly id: string;
  readonly typeId = 'prism';
  readonly name = '三棱镜';
  pos: Vec2;
  params: Record<string, number> = {};
  ports = [];
  angle = 0;
  size = 1;
  locked = false;

  constructor(pos: Vec2, id?: string) {
    this.id = id ?? `prism-${++seq}`;
    this.pos = { ...pos };
  }

  update(_dt: number, _ctx: SceneContext): void {
    // 无自身行为
  }

  draw(rc: RenderContext): void {
    this.drawBody(rc);
    this.drawDispersion(rc);
  }

  /** 三个顶点（世界坐标）：顶、左底、右底 */
  private verts(): [Vec2, Vec2, Vec2] {
    const { x, y } = this.pos;
    return [
      { x, y: y + PH },          // 顶
      { x: x - PW, y: y - PH },  // 左底
      { x: x + PW, y: y - PH },  // 右底
    ];
  }

  /** 拟物玻璃三角形 */
  private drawBody(rc: RenderContext): void {
    const { ctx } = rc;
    const [T, L, R] = this.verts();
    const sT = rc.toScreen(T);
    const sL = rc.toScreen(L);
    const sR = rc.toScreen(R);

    ctx.save();
    const g = ctx.createLinearGradient(sT.x, sT.y, (sL.x + sR.x) / 2, sL.y);
    g.addColorStop(0, 'rgba(180,215,255,0.32)');
    g.addColorStop(0.5, 'rgba(120,170,230,0.22)');
    g.addColorStop(1, 'rgba(70,110,170,0.30)');
    ctx.beginPath();
    ctx.moveTo(sT.x, sT.y);
    ctx.lineTo(sL.x, sL.y);
    ctx.lineTo(sR.x, sR.y);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#8fb8e8';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 高光
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sT.x, sT.y + 2);
    ctx.lineTo((sL.x + sT.x) / 2, (sL.y + sT.y) / 2);
    ctx.stroke();
    ctx.restore();
  }

  /** 白光色散：水平入射 → 两次 Snell 折射 → 出射彩虹 */
  private drawDispersion(rc: RenderContext): void {
    const { ctx } = rc;
    const { x, y } = this.pos;

    // 白光水平入射，高度 = 中心，左斜面交点
    const P1: Vec2 = { x: x - PW / 2, y };
    const I: Vec2 = { x: 1, y: 0 }; // 入射方向（水平向右）

    // 左斜面外部法线（指向入射侧/空气）
    const N1 = norm(-2 * PH, PW);
    // 右斜面内部法线（指向玻璃侧，第二次折射的入射侧）
    const N2 = norm(-2 * PH, -PW);

    // 右斜面：顶 T → 底 R
    const T: Vec2 = { x, y: y + PH };
    const d2: Vec2 = { x: PW, y: -2 * PH };

    const scr = (p: Vec2): [number, number] => {
      const s = rc.toScreen(p);
      return [s.x, s.y];
    };

    // 入射白光
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...scr({ x: P1.x - 10, y }));
    ctx.lineTo(...scr(P1));
    ctx.stroke();
    ctx.restore();

    // 各波长折射
    for (const wl of DISPERSION_WAVELENGTHS) {
      const n = refractiveIndex(wl);
      const dir2 = snellRefract(I, N1, 1, n);
      if (!dir2) continue;
      const P2 = intersectLine(P1, dir2, T, d2);
      if (!P2) continue;
      const dir3 = snellRefract(dir2, N2, n, 1);
      if (!dir3) continue;
      const end: Vec2 = { x: P2.x + dir3.x * 12, y: P2.y + dir3.y * 12 };
      const [r, g, b] = wavelengthToRGB(wl);

      // 棱镜内光线（淡化）
      ctx.strokeStyle = `rgba(${r},${g},${b},0.35)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(...scr(P1));
      ctx.lineTo(...scr(P2));
      ctx.stroke();
      // 出射彩虹
      ctx.strokeStyle = `rgba(${r},${g},${b},0.9)`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(...scr(P2));
      ctx.lineTo(...scr(end));
      ctx.stroke();
    }
  }

  hitTest(p: Vec2): boolean {
    const l = toLocal(this.pos, this.angle, this.size, p);
    if (l.y < -PH || l.y > PH) return false;
    const halfWidthAt = PW * ((PH - l.y) / (2 * PH));
    return l.x >= -halfWidthAt && l.x <= halfWidthAt;
  }

  serialize(): unknown {
    return { typeId: this.typeId, id: this.id, pos: this.pos, angle: this.angle, size: this.size, locked: this.locked };
  }

  deserialize(data: unknown): void {
    const d = data as { pos: Vec2 };
    this.pos = { ...d.pos };
  }
}
