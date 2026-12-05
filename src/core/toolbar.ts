// 工具栏：齿轮键 + 展开菜单（默认实验 / 存档 / 读档 / 清空）。
// 齿轮键固定在右上角，点击后菜单展开/收起。

import { Scene } from './scene';
import { createApparatus } from '../apparatus/registry';

const STORAGE_KEY = 'physics-lab-scene';

export class Toolbar {
  private wrap: HTMLElement;
  private gear: HTMLElement;
  private menu: HTMLElement;
  private scene: Scene;
  private open = false;
  onExit: (() => void) | null = null;

  constructor(parent: HTMLElement, scene: Scene) {
    this.scene = scene;

    this.wrap = document.createElement('div');
    this.wrap.className = 'toolbar';
    parent.appendChild(this.wrap);

    this.gear = document.createElement('button');
    this.gear.className = 'gear-btn';
    this.gear.innerHTML = '⚙';
    this.gear.title = '设置';
    this.wrap.appendChild(this.gear);

    this.menu = document.createElement('div');
    this.menu.className = 'toolbar-menu';
    this.wrap.appendChild(this.menu);

    this.btn('返回主页', () => this.onExit?.());
    this.btn('默认实验', () => this.setupLensDemo());
    this.btn('存档', () => this.save());
    this.btn('读档', () => this.load());
    this.btn('清空', () => this.clear());

    this.gear.addEventListener('click', () => this.setOpen(!this.open));
  }

  private btn(label: string, onClick: () => void): void {
    const b = document.createElement('button');
    b.className = 'toolbar-btn';
    b.textContent = label;
    b.addEventListener('click', () => {
      onClick();
      this.setOpen(false);
    });
    this.menu.appendChild(b);
  }

  private setOpen(open: boolean): void {
    this.open = open;
    this.menu.classList.toggle('open', open);
  }

  setupLensDemo(): void {
    this.scene.clear();
    const f = 10;
    const lens = createApparatus('lens', { x: 0, y: 0 }, { f });
    const candle = createApparatus('candle', { x: -20, y: 0 }, { h: 3 });
    const screen = createApparatus('screen', { x: 20, y: 0 });
    const ruler = createApparatus('ruler', { x: -25, y: -6 }, { length: 50 });
    if (lens) this.scene.add(lens);
    if (candle) this.scene.add(candle);
    if (screen) this.scene.add(screen);
    if (ruler) this.scene.add(ruler);
    this.flash('已摆好默认实验');
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, this.scene.serialize());
      this.flash('已存档');
    } catch {
      this.flash('存档失败');
    }
  }

  private load(): void {
    const json = localStorage.getItem(STORAGE_KEY);
    if (!json) {
      this.flash('暂无存档');
      return;
    }
    this.scene.deserialize(json);
    this.flash('已读档');
  }

  private clear(): void {
    if (this.scene.apparatuses.length === 0) return;
    if (window.confirm('清空场景？')) {
      this.scene.clear();
      this.flash('已清空');
    }
  }

  private flash(msg: string): void {
    const tip = document.createElement('div');
    tip.className = 'toolbar-tip';
    tip.textContent = msg;
    this.wrap.appendChild(tip);
    setTimeout(() => tip.remove(), 1200);
  }

  dispose(): void {
    this.wrap.remove();
  }
}
