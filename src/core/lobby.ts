// 大厅界面：三模式入口。
// 自由探索 / 探究实验 / 考试实验，点击进入对应模式。

export type EnterMode = 'sandbox' | 'guided' | 'exam';

export class Lobby {
  private el: HTMLElement;
  onEnter: ((mode: EnterMode) => void) | null = null;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'lobby';
    parent.appendChild(this.el);
    this.render();
  }

  private render(): void {
    const inner = document.createElement('div');
    inner.className = 'lobby-inner';

    const title = document.createElement('h1');
    title.className = 'lobby-title';
    title.textContent = '虚拟物理实验室';
    inner.appendChild(title);

    const sub = document.createElement('p');
    sub.className = 'lobby-sub';
    sub.textContent = '凸透镜成像 · 交互式光学模拟';
    inner.appendChild(sub);

    const cards = document.createElement('div');
    cards.className = 'lobby-cards';
    inner.appendChild(cards);

    cards.appendChild(this.card(
      '🧪', '自由探索', '随意拖入器材，搭建你自己的实验',
      'sandbox',
    ));
    cards.appendChild(this.card(
      '📖', '探究实验', '分步引导，验证凸透镜成像规律',
      'guided',
    ));
    cards.appendChild(this.card(
      '📝', '考试实验', '完成题目与操作，检验掌握程度',
      'exam',
    ));

    this.el.appendChild(inner);
  }

  private card(icon: string, title: string, desc: string, mode: EnterMode): HTMLElement {
    const c = document.createElement('button');
    c.className = 'lobby-card';
    c.innerHTML = `<div class="lobby-icon">${icon}</div><div class="lobby-name">${title}</div><div class="lobby-desc">${desc}</div>`;
    c.addEventListener('click', () => this.onEnter?.(mode));
    return c;
  }

  show(): void {
    this.el.style.display = 'flex';
  }
  hide(): void {
    this.el.style.display = 'none';
  }

  dispose(): void {
    this.el.remove();
  }
}
