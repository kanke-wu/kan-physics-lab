// 大厅界面：三模式入口。
// 自由探索 / 探究实验 / 考试实验，点击进入对应模式。

export type EnterMode = 'sandbox' | 'guided' | 'exam';

interface ModeEntry {
  mode: EnterMode;
  title: string;
  desc: string;
}

// 顺序即展示顺序，序号由下标生成
const MODES: ModeEntry[] = [
  { mode: 'sandbox', title: '自由探索', desc: '随意拖入器材，搭建你自己的实验' },
  { mode: 'guided', title: '探究实验', desc: '分步引导，验证凸透镜成像规律' },
  { mode: 'exam', title: '考试实验', desc: '完成题目与操作，检验掌握程度' },
];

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

    // 顶部光晕层（纯 CSS，无图片）
    const glowLayer = document.createElement('div');
    glowLayer.className = 'lobby-glow';
    this.el.appendChild(glowLayer);

    const eyebrow = document.createElement('div');
    eyebrow.className = 'lobby-eyebrow';
    eyebrow.textContent = 'OPTICS LAB';
    inner.appendChild(eyebrow);

    const title = document.createElement('h1');
    title.className = 'lobby-title';
    title.textContent = '虚拟物理实验室';
    inner.appendChild(title);

    const sub = document.createElement('p');
    sub.className = 'lobby-sub';
    sub.textContent = '凸透镜成像 · 三棱镜色散 · 交互式光学模拟';
    inner.appendChild(sub);

    const divider = document.createElement('div');
    divider.className = 'lobby-divider';
    inner.appendChild(divider);

    const cards = document.createElement('div');
    cards.className = 'lobby-cards';
    MODES.forEach((m, i) => cards.appendChild(this.card(m, i)));
    inner.appendChild(cards);

    const foot = document.createElement('div');
    foot.className = 'lobby-foot';

    const helpBtn = document.createElement('button');
    helpBtn.className = 'lobby-help';
    helpBtn.textContent = '使用说明';
    helpBtn.addEventListener('click', () => this.showHelp());
    foot.appendChild(helpBtn);

    inner.appendChild(foot);

    this.el.appendChild(inner);
  }

  // 横条卡片：左序号 + 说明，右标题
  private card(m: ModeEntry, i: number): HTMLElement {
    const c = document.createElement('button');
    c.className = 'lobby-card';
    c.style.animationDelay = `${160 + i * 80}ms`;

    const idx = document.createElement('span');
    idx.className = 'lobby-idx';
    idx.textContent = String(i + 1).padStart(2, '0');

    const desc = document.createElement('span');
    desc.className = 'lobby-desc';
    desc.textContent = m.desc;

    const name = document.createElement('span');
    name.className = 'lobby-name';
    name.textContent = m.title;

    c.append(idx, desc, name);
    c.addEventListener('click', () => this.onEnter?.(m.mode));
    return c;
  }

  private showHelp(): void {
    const tips = [
      '自由探索：点屏幕右缘的箭头打开器材库，拖入透镜 / 蜡烛 / 光屏 / 三棱镜，自由搭建。',
      '画布操作：单指拖空白处平移，双指捏合缩放；长按器材可删除。',
      '选中器材后，顶部会出现 锁定 / 旋转 / 缩放 按钮。',
      '探究实验：按底部提示把蜡烛拖到指定物距区间，逐步验证成像规律。',
      '考试实验：选择题点选即判，操作题拖动蜡烛自动检测是否到位。',
      '右上齿轮：存档 / 读档 / 一键摆回默认实验。',
    ];
    alert(tips.join('\n\n'));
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
