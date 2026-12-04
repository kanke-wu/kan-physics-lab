// 实时数值面板：显示物距 u、像距 v、放大率 m、成像结论。
// 由 App 每帧调用 update 刷新。

import type { Scene } from './scene';
import { computeImaging, type LensOpticsInput } from '../core/optics';
import { candleTip } from '../apparatus/candle';

export class InfoPanel {
  private panel: HTMLElement;
  private scene: Scene;
  private uEl!: HTMLElement;
  private vEl!: HTMLElement;
  private mEl!: HTMLElement;
  private conclEl!: HTMLElement;
  private kindEl!: HTMLElement;

  constructor(parent: HTMLElement, scene: Scene) {
    this.scene = scene;
    this.panel = document.createElement('div');
    this.panel.className = 'info-panel';
    parent.appendChild(this.panel);
    this.render();
  }

  private render(): void {
    const title = document.createElement('div');
    title.className = 'panel-title';
    title.textContent = '成像数据';
    this.panel.appendChild(title);

    const row = (label: string): HTMLElement => {
      const r = document.createElement('div');
      r.className = 'info-row';
      const l = document.createElement('span');
      l.className = 'info-label';
      l.textContent = label;
      const v = document.createElement('span');
      v.className = 'info-val';
      r.append(l, v);
      this.panel.appendChild(r);
      return v;
    };

    this.uEl = row('物距 u');
    this.vEl = row('像距 v');
    this.mEl = row('放大率 m');
    this.kindEl = row('成像类型');
    this.conclEl = document.createElement('div');
    this.conclEl.className = 'info-concl';
    this.panel.appendChild(this.conclEl);
  }

  /** 每帧刷新数值 */
  update(): void {
    const lens = this.scene.apparatuses.find((a) => a.typeId === 'lens');
    const candle = this.scene.apparatuses.find((a) => a.typeId === 'candle');
    if (!lens || !candle) {
      this.uEl.textContent = '—';
      this.vEl.textContent = '—';
      this.mEl.textContent = '—';
      this.kindEl.textContent = '—';
      this.conclEl.textContent = '请先添加凸透镜和蜡烛';
      return;
    }

    const input: LensOpticsInput = {
      opticalCenter: lens.pos,
      focalLength: lens.params.f,
      objectBase: candle.pos,
      objectTip: candleTip(candle),
    };

    if (input.objectBase.x >= input.opticalCenter.x) {
      this.uEl.textContent = '—';
      this.vEl.textContent = '—';
      this.mEl.textContent = '—';
      this.kindEl.textContent = '—';
      this.conclEl.textContent = '物体需在透镜左侧';
      return;
    }

    const res = computeImaging(input);
    const f = input.focalLength;

    this.uEl.textContent = res.u.toFixed(2) + ' cm';
    this.mEl.textContent = res.magnification === Infinity
      ? '∞'
      : res.magnification.toFixed(2) + '×';

    if (res.kind === 'none') {
      this.vEl.textContent = '∞（不成像）';
      this.kindEl.textContent = '不成像';
      this.conclEl.textContent = 'u = f，出射为平行光，不成像';
    } else {
      const vAbs = Math.abs(res.v);
      this.vEl.textContent = vAbs.toFixed(2) + ' cm（' + (res.kind === 'real' ? '实像' : '虚像') + '）';
      this.kindEl.textContent = res.kind === 'real' ? '实像（倒立）' : '虚像（正立）';
      this.conclEl.textContent = this.describe(res.u, f, res);
    }
  }

  /** 生成成像规律文字结论 */
  private describe(u: number, f: number, res: ReturnType<typeof computeImaging>): string {
    const s = (x: string) => x;
    if (res.kind === 'virtual') {
      return s('u < f：正立、放大的虚像（放大镜原理）');
    }
    // 实像区间
    const sz = res.magnified ? '放大' : res.equalSize ? '等大' : '缩小';
    if (u > 2 * f) return s(`u > 2f：倒立、${sz}的实像`);
    if (Math.abs(u - 2 * f) < 0.1) return s('u = 2f：倒立、等大的实像');
    return s(`f < u < 2f：倒立、${sz}的实像`);
  }

  dispose(): void {
    this.panel.remove();
  }
}
