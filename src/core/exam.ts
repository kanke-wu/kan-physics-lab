// 考试模式面板：题目 + 自动评分 UI。
// 选择题点选即判；操作题实时检测场景状态。

import { Scene } from './scene';
import { lensExamQuestions, type ExamQuestion } from '../experiments/lens';

export class ExamPanel {
  private el: HTMLElement;
  private scene: Scene;
  private qIdx = 0;
  private answered: boolean[] = [];
  private score = 0;
  private bodyEl!: HTMLElement;
  private feedbackEl!: HTMLElement;
  private scoreEl!: HTMLElement;
  private prevBtn!: HTMLElement;
  private nextBtn!: HTMLElement;
  private exitBtn!: HTMLElement;
  private resetBtn!: HTMLElement;

  onExit: (() => void) | null = null;

  constructor(parent: HTMLElement, scene: Scene) {
    this.scene = scene;
    this.answered = lensExamQuestions.map(() => false);
    this.el = document.createElement('div');
    this.el.className = 'exam-panel';
    parent.appendChild(this.el);
    this.render();
    this.renderQuestion();
  }

  private render(): void {
    this.scoreEl = document.createElement('div');
    this.scoreEl.className = 'exam-score';
    this.el.appendChild(this.scoreEl);

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'exam-body';
    this.el.appendChild(this.bodyEl);

    this.feedbackEl = document.createElement('div');
    this.feedbackEl.className = 'exam-feedback';
    this.el.appendChild(this.feedbackEl);

    const btns = document.createElement('div');
    btns.className = 'exam-btns';
    this.el.appendChild(btns);

    this.prevBtn = this.btn('上一题', () => this.goto(this.qIdx - 1));
    this.nextBtn = this.btn('下一题', () => this.goto(this.qIdx + 1));
    this.resetBtn = this.btn('重新作答', () => this.reset());
    this.exitBtn = this.btn('退出', () => this.onExit?.());
    this.exitBtn.classList.add('exit');
    btns.append(this.prevBtn, this.nextBtn, this.resetBtn, this.exitBtn);
  }

  private btn(label: string, onClick: () => void): HTMLElement {
    const b = document.createElement('button');
    b.className = 'exam-btn';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  private goto(i: number): void {
    const n = lensExamQuestions.length;
    if (i < 0 || i >= n) return;
    this.qIdx = i;
    this.renderQuestion();
  }

  private renderQuestion(): void {
    const q: ExamQuestion = lensExamQuestions[this.qIdx];
    this.scoreEl.textContent = `第 ${this.qIdx + 1} / ${lensExamQuestions.length} 题 · 得分 ${this.score}`;

    this.bodyEl.innerHTML = '';
    const text = document.createElement('div');
    text.className = 'exam-text';
    text.textContent = q.text;
    this.bodyEl.appendChild(text);

    this.feedbackEl.textContent = '';
    this.feedbackEl.className = 'exam-feedback';

    if (q.type === 'choice' && q.options) {
      for (const opt of q.options) {
        const b = document.createElement('button');
        b.className = 'exam-option';
        b.textContent = opt;
        b.addEventListener('click', () => this.answerChoice(opt));
        this.bodyEl.appendChild(b);
      }
    } else if (q.type === 'operate') {
      const tip = document.createElement('div');
      tip.className = 'exam-operate-tip';
      tip.textContent = '🎯 请在场景中操作完成，系统会自动检测。';
      this.bodyEl.appendChild(tip);
    }

    this.prevBtn.classList.toggle('disabled', this.qIdx === 0);
    this.nextBtn.classList.toggle('disabled', this.qIdx >= lensExamQuestions.length - 1);
  }

  private answerChoice(opt: string): void {
    const q = lensExamQuestions[this.qIdx];
    if (this.answered[this.qIdx]) return; // 已答不可重复
    this.answered[this.qIdx] = true;
    const correct = opt === q.answer;
    if (correct) this.score++;
    this.feedbackEl.textContent = correct ? '✅ 正确！' : `❌ 错误，正确答案：${q.answer}`;
    this.feedbackEl.className = 'exam-feedback ' + (correct ? 'ok' : 'wrong');
    this.scoreEl.textContent = `第 ${this.qIdx + 1} / ${lensExamQuestions.length} 题 · 得分 ${this.score}`;
  }

  /** 每帧检测操作题是否完成 */
  update(): void {
    const q = lensExamQuestions[this.qIdx];
    if (q.type !== 'operate' || !q.check || this.answered[this.qIdx]) return;
    const r = q.check(this.scene);
    if (r.correct) {
      this.answered[this.qIdx] = true;
      this.score++;
      this.feedbackEl.textContent = '✅ ' + r.feedback;
      this.feedbackEl.className = 'exam-feedback ok';
      this.scoreEl.textContent = `第 ${this.qIdx + 1} / ${lensExamQuestions.length} 题 · 得分 ${this.score}`;
    }
  }

  private reset(): void {
    this.answered = lensExamQuestions.map(() => false);
    this.score = 0;
    this.qIdx = 0;
    this.renderQuestion();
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
