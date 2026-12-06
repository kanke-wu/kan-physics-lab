// 器材库抽屉：右侧滑出，玻璃拟态面板。
// 视觉借鉴 mrcouscous49-ui/glass-nav-card（MIT）：
//   ① 玻璃单独一层 backdrop-filter，列表滚动不会在模糊层留下浅色条纹；
//   ② 条目 hover 时左侧升起渐变竖条；
//   ③ 隐藏滚动条，靠留白区分层次。
// 结构：左序号 + 中（名称/说明）+ 右加号，纯文字无图无 emoji。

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
  private flashTimer: number | null = null;

  constructor(parent: HTMLElement, scene: Scene) {
    this.scene = scene;

    // 右缘展开键
    this.toggle = document.createElement('button');
    this.toggle.className = 'drawer-toggle';
    this.toggle.textContent = '◀';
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
    // 玻璃底：单独一层，pointer-events 关掉，不吃点击
    const glass = document.createElement('div');
    glass.className = 'drawer-glass';
    this.panel.appendChild(glass);

    const items = listApparatus();

    // 头部：眉标 + 标题 + 数量
    const head = document.createElement('div');
    head.className = 'drawer-head';
    head.innerHTML =
      '<div class="drawer-eyebrow">APPARATUS</div>' +
      `<div class="drawer-title">器材库<span class="drawer-count">${items.length}</span></div>`;
    this.panel.appendChild(head);

    const rule = document.createElement('div');
    rule.className = 'drawer-rule';
    this.panel.appendChild(rule);

    const list = document.createElement('div');
    list.className = 'drawer-list';
    this.panel.appendChild(list);

    items.forEach((desc, i) => {
      const item = document.createElement('button');
      item.className = 'drawer-item';
      item.title = desc.desc;

      const idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(i + 1).padStart(2, '0');

      const body = document.createElement('span');
      body.className = 'body';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = desc.name;
      const descEl = document.createElement('span');
      descEl.className = 'desc';
      descEl.textContent = desc.desc;
      body.appendChild(name);
      body.appendChild(descEl);

      const plus = document.createElement('span');
      plus.className = 'plus';
      plus.textContent = '＋';

      item.appendChild(idx);
      item.appendChild(body);
      item.appendChild(plus);

      item.addEventListener('click', () => this.spawn(desc.typeId, desc.name));
      list.appendChild(item);
    });
  }

  private spawn(typeId: string, name: string): void {
    const a = createApparatus(typeId, { ...this.spawnPos });
    if (!a) return;
    this.spawnCount++;
    a.pos.y = this.spawnPos.y + (this.spawnCount % 5) * 0.8;
    this.scene.add(a);
    this.flash(`已放入 ${name}`);
  }

  /** 面板底部的轻提示，1.2s 自动消失 */
  private flash(msg: string): void {
    let tip = this.panel.querySelector('.drawer-flash') as HTMLElement | null;
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'drawer-flash';
      this.panel.appendChild(tip);
    }
    tip.textContent = msg;
    tip.classList.remove('show');
    // 强制回流，让动画每次重放
    void tip.offsetWidth;
    tip.classList.add('show');

    if (this.flashTimer !== null) clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => {
      tip?.classList.remove('show');
      this.flashTimer = null;
    }, 1200);
  }

  private setOpen(open: boolean): void {
    this.open = open;
    this.panel.classList.toggle('open', open);
    this.toggle.classList.toggle('open', open);
    this.toggle.textContent = open ? '▶' : '◀';
  }

  dispose(): void {
    if (this.flashTimer !== null) clearTimeout(this.flashTimer);
    this.toggle.remove();
    this.panel.remove();
  }
}
