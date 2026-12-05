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

    const helpBtn = document.createElement('button');
    helpBtn.className = 'lobby-help';
    helpBtn.textContent = '❓ 使用说明';
    helpBtn.addEventListener('click', () => this.showHelp());
    inner.appendChild(helpBtn);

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

  private showHelp(): void {
    const tips = [
      '🧪 自由探索：点右侧 ◀ 打开器材库，拖入透镜/蜡烛/光屏，自由搭建。',
      '🖐 单指拖空白处平移画面，双指捏合缩放。',
      '🎯 选中物体后点上方按钮：🔒锁定、↻旋转、⤢缩放。',
      '📖 探究实验：按底部提示，拖动蜡烛到指定物距区间。',
      '📝 考试实验：选择题点选即判，操作题拖动蜡烛自动检测。',
      '💡 长按器材可删除。右上 ⚙ 可存档/读档/摆默认实验。',
    ];
    alert(tips.join("\n\n"));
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
