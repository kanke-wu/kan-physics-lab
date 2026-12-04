// 交互控制器：统一 pointer 事件。
// 处理：拖拽器材 / 平移画面 / 双指缩放 / 长按删除 / 旋转编辑 / 缩放编辑 / 锁定。
// 编辑模式（editMode）：
//   'none'   —— 普通移动（锁定物体不可移动）
//   'rotate' —— 拖拽改变器材角度（位置锁定）
//   'scale'  —— 拖拽改变器材大小（位置锁定）

import type { IApparatus, Vec2 } from '../types';
import { Camera } from './renderer';
import { Scene } from './scene';

export type EditMode = 'none' | 'rotate' | 'scale';

export class Interaction {
  private camera: Camera;
  private scene: Scene;
  private el: HTMLElement;

  private pointers = new Map<number, Vec2>();
  private dragging: IApparatus | null = null;
  private panning = false;

  private editMode: EditMode = 'none';

  private dragOffset: Vec2 = { x: 0, y: 0 };
  private downWorld: Vec2 = { x: 0, y: 0 };
  private downScreen: Vec2 = { x: 0, y: 0 };
  private downAnchorScreen: Vec2 = { x: 0, y: 0 };
  private downAngle = 0;
  private downSize = 1;
  private panStart: Vec2 = { x: 0, y: 0 };
  private panOrigin: Vec2 = { x: 0, y: 0 };
  private moved = false;

  private pinchStartDist = 0;
  private pinchStartScale = 0;

  private longPressTimer = 0;
  onSelect: ((a: IApparatus | null) => void) | null = null;

  constructor(el: HTMLElement, camera: Camera, scene: Scene) {
    this.el = el;
    this.camera = camera;
    this.scene = scene;

    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
  }

  setEditMode(m: EditMode): void {
    this.editMode = m;
  }
  getEditMode(): EditMode {
    return this.editMode;
  }

  private toScreen(e: PointerEvent): Vec2 {
    const rect = this.el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private onDown = (e: PointerEvent): void => {
    e.preventDefault();
    const s = this.toScreen(e);
    this.pointers.set(e.pointerId, s);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);

    if (this.pointers.size === 1) {
      this.downWorld = this.camera.toWorld(s);
      this.downScreen = { ...s };
      this.moved = false;
      const hit = this.scene.hitTest(this.downWorld);
      this.scene.selectedId = hit ? hit.id : null;
      this.onSelect?.(hit);

      if (hit) {
        this.longPressTimer = window.setTimeout(() => this.confirmDelete(hit), 600);
        this.scene.draggingId = hit.locked ? null : hit.id;

        if (!hit.locked) {
          this.downAnchorScreen = this.camera.toScreen(hit.pos);
          if (this.editMode === 'rotate') {
            this.dragging = hit;
            this.downAngle = hit.angle;
          } else if (this.editMode === 'scale') {
            this.dragging = hit;
            this.downSize = hit.size;
          } else {
            this.dragging = hit;
            this.dragOffset = { x: hit.pos.x - this.downWorld.x, y: hit.pos.y - this.downWorld.y };
          }
        }
      } else {
        this.panning = true;
        this.panStart = { ...s };
        this.panOrigin = { ...this.camera.origin };
      }
    } else if (this.pointers.size === 2) {
      clearTimeout(this.longPressTimer);
      this.dragging = null;
      this.panning = false;
      this.scene.draggingId = null;
      this.beginPinch();
    }
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return;
    const s = this.toScreen(e);
    this.pointers.set(e.pointerId, s);

    if (this.pointers.size === 2) {
      this.updatePinch();
      return;
    }

    if (this.dragging) {
      if (this.editMode === 'rotate') {
        this.moved = true;
        clearTimeout(this.longPressTimer);
        const a0 = Math.atan2(
          this.downScreen.x - this.downAnchorScreen.x,
          -(this.downScreen.y - this.downAnchorScreen.y),
        );
        const a1 = Math.atan2(
          s.x - this.downAnchorScreen.x,
          -(s.y - this.downAnchorScreen.y),
        );
        this.dragging.angle = this.downAngle + ((a1 - a0) * 180) / Math.PI;
        return;
      }

      if (this.editMode === 'scale') {
        this.moved = true;
        clearTimeout(this.longPressTimer);
        const d0 = Math.hypot(
          this.downScreen.x - this.downAnchorScreen.x,
          this.downScreen.y - this.downAnchorScreen.y,
        );
        const d1 = Math.hypot(s.x - this.downAnchorScreen.x, s.y - this.downAnchorScreen.y);
        if (d0 > 1) {
          const ns = this.downSize * (d1 / d0);
          this.dragging.size = Math.max(0.1, Math.min(10, ns));
        }
        return;
      }

      const w = this.camera.toWorld(s);
      const dx = w.x - this.downWorld.x;
      const dy = w.y - this.downWorld.y;
      if (!this.moved && Math.hypot(dx, dy) > 0.15) {
        this.moved = true;
        clearTimeout(this.longPressTimer);
      }
      if (this.moved) {
        this.dragging.pos.x = w.x + this.dragOffset.x;
        this.dragging.pos.y = w.y + this.dragOffset.y;
      }
      return;
    }

    if (this.panning) {
      const dx = s.x - this.panStart.x;
      const dy = s.y - this.panStart.y;
      if (!this.moved && Math.hypot(dx, dy) > 3) this.moved = true;
      if (this.moved) {
        this.camera.origin.x = this.panOrigin.x + dx;
        this.camera.origin.y = this.panOrigin.y + dy;
      }
    }
  };

  private onUp = (e: PointerEvent): void => {
    clearTimeout(this.longPressTimer);
    this.pointers.delete(e.pointerId);
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);

    if (this.pointers.size === 0) {
      this.dragging = null;
      this.panning = false;
      this.scene.draggingId = null;
      this.moved = false;
      this.pinchStartDist = 0;
    } else if (this.pointers.size === 1) {
      this.dragging = null;
      this.panning = false;
      this.scene.draggingId = null;
      this.pinchStartDist = 0;
      const [, s] = this.pointers.entries().next().value as [number, Vec2];
      this.downWorld = this.camera.toWorld(s);
      this.downScreen = { ...s };
      this.panStart = { ...s };
      this.panOrigin = { ...this.camera.origin };
    }
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const rect = this.el.getBoundingClientRect();
    const s = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    this.zoomAt(s, e.deltaY < 0 ? 1.1 : 0.9);
  };

  private zoomAt(s: Vec2, factor: number): void {
    const before = this.camera.toWorld(s);
    const newScale = Math.max(4, Math.min(80, this.camera.scale * factor));
    this.camera.scale = newScale;
    const after = this.camera.toWorld(s);
    this.camera.origin.x += (after.x - before.x) * newScale;
    this.camera.origin.y -= (after.y - before.y) * newScale;
  }

  private beginPinch(): void {
    const pts = [...this.pointers.values()];
    if (pts.length < 2) return;
    this.pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    this.pinchStartScale = this.camera.scale;
  }

  private updatePinch(): void {
    const pts = [...this.pointers.values()];
    if (pts.length < 2 || this.pinchStartDist === 0) return;
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const factor = dist / this.pinchStartDist;
    const newScale = Math.max(4, Math.min(80, this.pinchStartScale * factor));
    const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    const before = this.camera.toWorld(mid);
    this.camera.scale = newScale;
    const after = this.camera.toWorld(mid);
    this.camera.origin.x += (after.x - before.x) * newScale;
    this.camera.origin.y -= (after.y - before.y) * newScale;
  }

  private confirmDelete(a: IApparatus): void {
    const ok = window.confirm(`删除「${a.name}」？`);
    if (ok) {
      this.scene.remove(a.id);
      this.onSelect?.(null);
    }
  }

  dispose(): void {
    this.el.removeEventListener('pointerdown', this.onDown);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerup', this.onUp);
    this.el.removeEventListener('pointercancel', this.onUp);
    this.el.removeEventListener('wheel', this.onWheel);
    clearTimeout(this.longPressTimer);
  }
}
