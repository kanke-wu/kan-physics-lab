// 探究模式面板：分步引导 UI。
// 显示当前步骤目标、提示、反馈，支持「上一步/下一步」，自动检测完成状态。

import { Scene } from './scene';
import { lensGuidedSteps, type GuidedStep } from '../experiments/lens';

export class GuidedPanel {
  private el: HTMLElement;
  private scene: Scene;
  private stepIdx = 0;
  private titleEl!: HTMLElement;
  private goalEl!: HTMLElement;
  private hintEl!: HTMLElement;
  private feedbackEl!: HTMLElement;
  private stepEl!: HTMLElement;
  private prevBtn!: HTMLElement;
  private nextBtn!: HTMLElement;
  private exitBtn!: HTMLElement;
  private doneSteps = new Set<number>();

  onExit: (() => void) | null = null;

  constructor(parent: HTMLElement, scene: Scene) {
    this.scene = scene;
    this.el = document.createElement('div');
    this.el.className = 'guided-panel';
    parent.appendChild(this.el);
    this.render();
    this.refreshStep();
  }

  private render(): void {
    this.titleEl = document.createElement('div');
    this.titleEl.className = 'guided-title';
    this.el.appendChild(this.titleEl);

    this.stepEl = document.createElement('div');
    this.stepEl.className = 'guided-step';
    this.el.appendChild(this.stepEl);

    this.goalEl = document.createElement('div');
    this.goalEl.className = 'guided-goal';
    this.el.appendChild(this.goalEl);

    this.hintEl = document.createElement('div');
    this.hintEl.className = 'guided-hint';
    this.el.appendChild(this.hintEl);

    this.feedbackEl = document.createElement('div');
    this.feedbackEl.className = 'guided-feedback';
    this.el.appendChild(this.feedbackEl);

    const btns = document.createElement('div');
    btns.className = 'guided-btns';
    this.el.appendChild(btns);

    this.prevBtn = this.btn('上一步', () => this.goto(this.stepIdx - 1));
    this.nextBtn = this.btn('下一步', () => this.goto(this.stepIdx + 1));
    this.exitBtn = this.btn('退出', () => this.onExit?.());
    this.exitBtn.classList.add('exit');
    btns.append(this.prevBtn, this.nextBtn, this.exitBtn);
  }

  private btn(label: string, onClick: () => void): HTMLElement {
    const b = document.createElement('button');
    b.className = 'guided-btn';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  private goto(i: number): void {
    const n = lensGuidedSteps.length;
    if (i < 0 || i >= n) return;
    this.stepIdx = i;
    this.refreshStep();
  }

  private refreshStep(): void {
    const step: GuidedStep = lensGuidedSteps[this.stepIdx];
    this.doneSteps.has(this.stepIdx) && this.doneSteps.add(this.stepIdx);
    this.stepEl.textContent = `第 ${this.stepIdx + 1} / ${lensGuidedSteps.length} 步 · 已完成 ${this.doneSteps.size} 步`;
    this.titleEl.textContent = step.title;
    this.goalEl.textContent = step.goal;
    this.hintEl.textContent = '💡 ' + step.hint;

    // 自动检测
    const r = step.check(this.scene);
    this.feedbackEl.textContent = r.done ? '✅ ' + r.feedback : r.feedback;
    this.feedbackEl.className = 'guided-feedback ' + (r.done ? 'ok' : '');

    // 按钮状态
    this.prevBtn.classList.toggle('disabled', this.stepIdx === 0);
    this.nextBtn.classList.toggle('disabled', this.stepIdx >= lensGuidedSteps.length - 1);
    // 本步完成时高亮「下一步」
    if (r.done) this.doneSteps.add(this.stepIdx);
    this.nextBtn.classList.toggle('ready', r.done && this.stepIdx < lensGuidedSteps.length - 1);
  }

  /** 每帧检测当前步骤是否完成（用于实时刷新反馈） */
  update(): void {
    const step = lensGuidedSteps[this.stepIdx];
    const r = step.check(this.scene);
    this.feedbackEl.textContent = r.done ? '✅ ' + r.feedback : r.feedback;
    this.feedbackEl.className = 'guided-feedback ' + (r.done ? 'ok' : '');
    if (r.done) this.doneSteps.add(this.stepIdx);
    this.nextBtn.classList.toggle('ready', r.done && this.stepIdx < lensGuidedSteps.length - 1);
  }

  show(): void {
    this.el.style.display = 'block';
  }
  hide(): void {
    this.el.style.display = 'none';
  }

  dispose(): void {
    this.el.remove();
  }
}
