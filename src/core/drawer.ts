// 器材库抽屉：右侧滑出，带过渡动画。
// 三角展开键固定在屏幕右缘，点击后抽屉滑入/滑出。

import type { Vec2 } from '../types';
import { listApparatus, createApparatus } from '../apparatus/registry';
import { Scene } from './scene';

export class ApparatusDrawer {
  private panel: HTMLElement;
  private toggle: HTMLElement;
  private scene: Scene;
  private open = false;
  private spawnPos: Vec2 = { x: 0, y: 2 };
  private spawnCount = 0;

  constructor(parent: HTMLElement, scene: Scene) {
    this.scene = scene;

    // 三角展开键（固定右缘）
    this.toggle = document.createElement('button');
    this.toggle.className = 'drawer-toggle';
    this.toggle.innerHTML = '◀';
    this.toggle.title = '器材库';
    parent.appendChild(this.toggle);

    // 抽屉面板
    this.panel = document.createElement('div');
    this.panel.className = 'drawer';
    parent.appendChild(this.panel);
    this.renderList();

    this.toggle.addEventListener('click', () => this.setOpen(!this.open));
  }

  private renderList(): void {
    const title = document.createElement('div');
    title.className = 'drawer-title';
    title.textContent = '器材库';
    this.panel.appendChild(title);

    const list = document.createElement('div');
    list.className = 'drawer-list';
    this.panel.appendChild(list);

    for (const desc of listApparatus()) {
      const item = document.createElement('button');
      item.className = 'drawer-item';
      item.innerHTML = `<span class="icon">${desc.icon}</span><span class="label">${desc.name}</span>`;
      item.title = desc.desc;
      item.addEventListener('click', () => this.spawn(desc.typeId));
      list.appendChild(item);
    }
  }

  private spawn(typeId: string): void {
    const a = createApparatus(typeId, { ...this.spawnPos });
    if (!a) return;
    this.spawnCount++;
    a.pos.y = this.spawnPos.y + (this.spawnCount % 5) * 0.8;
    this.scene.add(a);
  }

  private setOpen(open: boolean): void {
    this.open = open;
    this.panel.classList.toggle('open', open);
    this.toggle.classList.toggle('open', open);
    this.toggle.innerHTML = open ? '▶' : '◀';
  }

  dispose(): void {
    this.toggle.remove();
    this.panel.remove();
  }
}
