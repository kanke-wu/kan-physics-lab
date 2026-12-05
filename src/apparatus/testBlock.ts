// 测试方块：一个最简器材，用于验证「增删 / 拖拽 / 选中 / 存档」闭环。
// 后续真实器材（透镜、蜡烛等）都遵循同样的 IApparatus 契约。

import type { IApparatus, Vec2, RenderContext, SceneContext } from '../types';
import { toLocal } from '../core/hittest';

let seq = 0;

export class TestBlock implements IApparatus {
  readonly id: string;
  readonly typeId = 'testBlock';
  readonly name = '测试方块';
  pos: Vec2;
  params: Record<string, number> = {};
  ports = [];
  angle = 0;
  size = 1;
  locked = false;

  constructor(pos: Vec2, id?: string) {
    this.id = id ?? `testBlock-${++seq}`;
    this.pos = { ...pos };
  }

  update(_dt: number, _ctx: SceneContext): void {
    // 无物理行为
  }

  draw(rc: RenderContext): void {
    const { ctx } = rc;
    const s = rc.toScreen(this.pos);
    const half = 0.6 * rc.scale; // 半边长 0.6cm
    ctx.save();
    ctx.fillStyle = '#5b8def';
    ctx.fillRect(s.x - half, s.y - half, half * 2, half * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x - half, s.y - half, half * 2, half * 2);
    ctx.restore();
  }

  hitTest(p: Vec2): boolean {
    const l = toLocal(this.pos, this.angle, this.size, p);
    return Math.abs(l.x) <= 0.7 && Math.abs(l.y) <= 0.7;
  }

  serialize(): unknown {
    return { typeId: this.typeId, id: this.id, pos: this.pos, angle: this.angle, size: this.size, locked: this.locked };
  }

  deserialize(data: unknown): void {
    const d = data as { pos: Vec2 };
    this.pos = { ...d.pos };
  }
}
