// 场景管理器：器材增删、选中、渲染（含旋转/缩放变换）、存档。
// 引擎层只按 IApparatus 接口调度，不认识任何具体器材。

import type { IApparatus, Vec2, SceneContext, RenderContext } from '../types';
import { Camera } from './renderer';
import { createApparatus } from '../apparatus/registry';

export interface DataRecord {
  key: string;
  value: number;
  t: number;
}

interface SceneData {
  version: number;
  apparatuses: unknown[];
}

export class Scene implements SceneContext {
  apparatuses: IApparatus[] = [];
  selectedId: string | null = null;
  time = 0;
  draggingId: string | null = null;
  /** 探究/考试模式下，蜡烛松手自动落回透镜光轴 */
  snapCandleToAxis = false;
  /** 白光色散开关 */
  dispersion = false;
  /** 多光线扇开关（焦距平面法追迹，默认关） */
  rayFan = false;
  private records: DataRecord[] = [];

  add(a: IApparatus): void {
    this.apparatuses.push(a);
    this.selectedId = a.id;
  }

  remove(id: string): void {
    const i = this.apparatuses.findIndex((x) => x.id === id);
    if (i >= 0) {
      this.apparatuses.splice(i, 1);
      if (this.selectedId === id) this.selectedId = null;
    }
  }

  get(id: string): IApparatus | null {
    return this.apparatuses.find((x) => x.id === id) ?? null;
  }

  clear(): void {
    this.apparatuses = [];
    this.selectedId = null;
    this.records = [];
  }

  hitTest(p: Vec2): IApparatus | null {
    for (let i = this.apparatuses.length - 1; i >= 0; i--) {
      if (this.apparatuses[i].hitTest(p)) return this.apparatuses[i];
    }
    return null;
  }

  update(dt: number): void {
    this.time += dt;
    for (const a of this.apparatuses) a.update(dt, this);
  }

  /**
   * 渲染所有器材。每个器材应用「绕锚点旋转 + 缩放」变换，
   * 这样器材的 draw（内部用 world→screen 变换）会整体随之旋转/缩放。
   */
  draw(ctx: CanvasRenderingContext2D, cam: Camera): void {
    for (const a of this.apparatuses) {
      const anchor = cam.toScreen(a.pos);
      ctx.save();
      ctx.translate(anchor.x, anchor.y);
      ctx.rotate((-a.angle * Math.PI) / 180);
      ctx.scale(a.size, a.size);
      ctx.translate(-anchor.x, -anchor.y);
      const rc: RenderContext = cam.context(ctx);
      a.draw(rc);
      ctx.restore();
    }
  }

  record(key: string, value: number): void {
    this.records.push({ key, value, t: this.time });
  }

  getRecords(): ReadonlyArray<DataRecord> {
    return this.records;
  }

  clearRecords(): void {
    this.records = [];
  }

  serialize(): string {
    const data: SceneData = {
      version: 1,
      apparatuses: this.apparatuses.map((a) => a.serialize()),
    };
    return JSON.stringify(data);
  }

  deserialize(json: string): void {
    this.clear();
    let data: SceneData;
    try {
      data = JSON.parse(json) as SceneData;
    } catch {
      return;
    }
    for (const item of data.apparatuses ?? []) {
      const d = item as {
        typeId: string;
        pos: Vec2;
        params?: Record<string, number>;
        angle?: number;
        size?: number;
        locked?: boolean;
      };
      const a = createApparatus(d.typeId, d.pos, d.params);
      if (a) {
        if (d.angle != null) a.angle = d.angle;
        if (d.size != null) a.size = d.size;
        if (d.locked != null) a.locked = d.locked;
        this.apparatuses.push(a);
      }
    }
    this.selectedId = null;
  }
}
