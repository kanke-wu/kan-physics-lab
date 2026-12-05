// 刻度尺：拟物木纹尺 + 金属包边，标出光具座刻度（cm）。

import type { IApparatus, Vec2, RenderContext, SceneContext } from '../types';
import { toLocal } from '../core/hittest';

let seq = 0;

export class Ruler implements IApparatus {
  readonly id: string;
  readonly typeId = 'ruler';
  readonly name = '刻度尺';
  pos: Vec2; // 尺子左端
  params: Record<string, number> = { length: 30 }; // 尺长 cm
  ports = [];
  angle = 0;
  size = 1;
  locked = false;

  constructor(pos: Vec2, id?: string) {
    this.id = id ?? `ruler-${++seq}`;
    this.pos = { ...pos };
  }

  update(_dt: number, _ctx: SceneContext): void {
    // 无行为
  }

  draw(rc: RenderContext): void {
    const { ctx } = rc;
    const len = this.params.length;
    const scale = rc.scale;
    const s = rc.toScreen(this.pos);
    const endX = s.x + len * scale;
    const thick = 6; // 尺厚度（像素）

    ctx.save();

    // ---- 木纹尺身（竖直渐变 + 木纹横线） ----
    const bodyGrad = ctx.createLinearGradient(0, s.y - thick, 0, s.y + thick);
    bodyGrad.addColorStop(0, '#c9a06a');
    bodyGrad.addColorStop(0.5, '#e0bc84');
    bodyGrad.addColorStop(1, '#a8834f');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(s.x, s.y - thick, len * scale, thick * 2);

    // 木纹纹理（细横线）
    ctx.strokeStyle = 'rgba(120,80,40,0.18)';
    ctx.lineWidth = 1;
    for (let yy = s.y - thick + 2; yy < s.y + thick; yy += 3) {
      ctx.beginPath();
      ctx.moveTo(s.x + 2, yy);
      ctx.lineTo(endX - 2, yy);
      ctx.stroke();
    }

    // ---- 金属包边（上下两道亮线） ----
    ctx.strokeStyle = 'rgba(255,235,200,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - thick);
    ctx.lineTo(endX, s.y - thick);
    ctx.moveTo(s.x, s.y + thick);
    ctx.lineTo(endX, s.y + thick);
    ctx.stroke();

    // ---- 刻度：每 1cm 一短格，每 5cm 一长格 ----
    for (let i = 0; i <= len; i++) {
      const x = s.x + i * scale;
      const long = i % 5 === 0;
      const tickLen = long ? 9 : 5;
      ctx.strokeStyle = long ? '#4a3520' : '#6b4f2e';
      ctx.lineWidth = long ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x, s.y + thick);
      ctx.lineTo(x, s.y + thick - tickLen);
      ctx.stroke();
      if (long) {
        ctx.fillStyle = '#4a3520';
        ctx.font = `bold ${Math.max(10, 0.75 * scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(String(i), x, s.y - thick - 3);
      }
    }

    ctx.restore();
  }

  hitTest(p: Vec2): boolean {
    const len = this.params.length;
    const l = toLocal(this.pos, this.angle, this.size, p);
    return (
      l.x >= -0.3 &&
      l.x <= len + 0.3 &&
      Math.abs(l.y) <= 0.8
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
