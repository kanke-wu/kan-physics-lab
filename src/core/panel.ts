// 参数面板：滑杆调节焦距 f、物高 h。
// 直接修改场景中第一个凸透镜 / 蜡烛的参数。

import type { Scene } from './scene';

export class ParamPanel {
  private panel: HTMLElement;
  private scene: Scene;
  private fSlider!: HTMLInputElement;
  private fValue!: HTMLElement;
  private hSlider!: HTMLInputElement;
  private hValue!: HTMLElement;

  constructor(parent: HTMLElement, scene: Scene) {
    this.scene = scene;
    this.panel = document.createElement('div');
    this.panel.className = 'param-panel';
    parent.appendChild(this.panel);
    this.render();
    this.sync();
  }

  private lens() {
    return this.scene.apparatuses.find((a) => a.typeId === 'lens');
  }
  private candle() {
    return this.scene.apparatuses.find((a) => a.typeId === 'candle');
  }

  private render(): void {
    const title = document.createElement('div');
    title.className = 'panel-title';
    title.textContent = '参数';
    this.panel.appendChild(title);

    // 焦距
    const fRow = document.createElement('div');
    fRow.className = 'panel-row';
    const fLabel = document.createElement('span');
    fLabel.className = 'panel-label';
    fLabel.textContent = '焦距 f';
    this.fValue = document.createElement('span');
    this.fValue.className = 'panel-val';
    this.fSlider = document.createElement('input');
    this.fSlider.type = 'range';
    this.fSlider.min = '3';
    this.fSlider.max = '20';
    this.fSlider.step = '0.5';
    fRow.append(fLabel, this.fValue, this.fSlider);
    this.panel.appendChild(fRow);

    // 物高
    const hRow = document.createElement('div');
    hRow.className = 'panel-row';
    const hLabel = document.createElement('span');
    hLabel.className = 'panel-label';
    hLabel.textContent = '物高 h';
    this.hValue = document.createElement('span');
    this.hValue.className = 'panel-val';
    this.hSlider = document.createElement('input');
    this.hSlider.type = 'range';
    this.hSlider.min = '1';
    this.hSlider.max = '8';
    this.hSlider.step = '0.5';
    hRow.append(hLabel, this.hValue, this.hSlider);
    this.panel.appendChild(hRow);

    // 色散开关
    const dRow = document.createElement('div');
    dRow.className = 'panel-row';
    const dLabel = document.createElement('span');
    dLabel.className = 'panel-label';
    dLabel.textContent = '色散';
    const dToggle = document.createElement('button');
    dToggle.className = 'dispersion-toggle';
    dToggle.textContent = '关';
    dToggle.addEventListener('click', () => {
      const on = !this.scene.dispersion;
      this.scene.dispersion = on;
      dToggle.textContent = on ? '开' : '关';
      dToggle.classList.toggle('on', on);
    });
    dRow.append(dLabel, dToggle);
    this.panel.appendChild(dRow);

    // 多光线扇开关
    const rayRow = document.createElement('div');
    rayRow.className = 'panel-row';
    const rayLabel = document.createElement('span');
    rayLabel.className = 'panel-label';
    rayLabel.textContent = '多光线';
    const rayToggle = document.createElement('button');
    rayToggle.className = 'dispersion-toggle';
    rayToggle.textContent = '关';
    rayToggle.addEventListener('click', () => {
      const on = !this.scene.rayFan;
      this.scene.rayFan = on;
      rayToggle.textContent = on ? '开' : '关';
      rayToggle.classList.toggle('on', on);
    });
    rayRow.append(rayLabel, rayToggle);
    this.panel.appendChild(rayRow);
    this.panel.appendChild(hRow);

    this.fSlider.addEventListener('input', () => {
      const lens = this.lens();
      if (lens) lens.params.f = parseFloat(this.fSlider.value);
      this.fValue.textContent = this.fSlider.value + ' cm';
    });
    this.hSlider.addEventListener('input', () => {
      const candle = this.candle();
      if (candle) candle.params.h = parseFloat(this.hSlider.value);
      this.hValue.textContent = this.hSlider.value + ' cm';
    });
  }

  /** 从场景当前参数同步滑杆（器材变化后调用） */
  sync(): void {
    const lens = this.lens();
    const candle = this.candle();
    if (lens && this.fSlider) {
      this.fSlider.value = String(lens.params.f);
      this.fValue.textContent = lens.params.f + ' cm';
    }
    if (candle && this.hSlider) {
      this.hSlider.value = String(candle.params.h);
      this.hValue.textContent = candle.params.h + ' cm';
    }
  }

  dispose(): void {
    this.panel.remove();
  }
}
