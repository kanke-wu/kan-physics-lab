// 选中操作 UI：物体被选中后，在其上方显示三个小按钮：
//   🔒/🔓 锁定（toggle）
//   ↻ 角度（进入旋转编辑模式）
//   ⤢ 大小（进入缩放编辑模式）
// 每个物体的编辑状态独立：切换选中物体时，编辑模式自动重置为「普通移动」。

import { Camera } from './renderer';
import { Scene } from './scene';
import { Interaction, type EditMode } from './interaction';

export class SelectionUI {
  private el: HTMLElement;
  private camera: Camera;
  private scene: Scene;
  private interaction: Interaction;
  private lockBtn!: HTMLElement;
  private rotateBtn!: HTMLElement;
  private scaleBtn!: HTMLElement;
  private activeEdit: EditMode = 'none';
  private lastSelectedId: string | null = null;
  enabled = true;

  constructor(parent: HTMLElement, camera: Camera, scene: Scene, interaction: Interaction) {
    this.camera = camera;
    this.scene = scene;
    this.interaction = interaction;

    this.el = document.createElement('div');
    this.el.className = 'selection-ui';
    this.el.style.display = 'none';
    parent.appendChild(this.el);

    this.lockBtn = this.makeBtn('🔒', '锁定');
    this.rotateBtn = this.makeBtn('↻', '角度');
    this.scaleBtn = this.makeBtn('⤢', '大小');

    this.lockBtn.addEventListener('click', () => this.toggleLock());
    this.rotateBtn.addEventListener('click', () => this.toggleEdit('rotate'));
    this.scaleBtn.addEventListener('click', () => this.toggleEdit('scale'));
  }

  private makeBtn(icon: string, label: string): HTMLElement {
    const b = document.createElement('button');
    b.className = 'sel-btn';
    b.innerHTML = icon;
    b.title = label;
    this.el.appendChild(b);
    return b;
  }

  private toggleLock(): void {
    const a = this.scene.get(this.scene.selectedId ?? '');
    if (!a) return;
    a.locked = !a.locked;
    if (a.locked) {
      this.setEdit('none');
    }
    this.refresh();
  }

  private toggleEdit(mode: EditMode): void {
    if (this.activeEdit === mode) {
      this.setEdit('none');
    } else {
      this.setEdit(mode);
    }
  }

  private setEdit(mode: EditMode): void {
    this.activeEdit = mode;
    this.interaction.setEditMode(mode);
    this.refresh();
  }

  /** 每帧更新位置与按钮状态；切换选中物体时重置编辑模式 */
  update(): void {
    if (!this.enabled) {
      this.el.style.display = 'none';
      return;
    }
    const a = this.scene.get(this.scene.selectedId ?? '');
    if (!a) {
      this.el.style.display = 'none';
      this.lastSelectedId = null;
      return;
    }

    // 切换了选中的物体 → 重置编辑模式为普通移动
    if (this.lastSelectedId !== a.id) {
      this.lastSelectedId = a.id;
      this.setEdit('none');
    }

    this.el.style.display = 'flex';
    const s = this.camera.toScreen(a.pos);
    this.el.style.left = s.x + 'px';
    this.el.style.top = s.y - 52 + 'px';
    this.refresh();
  }

  private refresh(): void {
    const a = this.scene.get(this.scene.selectedId ?? '');
    if (!a) return;
    this.lockBtn.innerHTML = a.locked ? '🔓' : '🔒';
    this.lockBtn.classList.toggle('active', a.locked);
    this.rotateBtn.classList.toggle('active', this.activeEdit === 'rotate');
    this.scaleBtn.classList.toggle('active', this.activeEdit === 'scale');
  }

  setEnabled(v: boolean): void {
    this.enabled = v;
  }

  dispose(): void {
    this.el.remove();
  }
}
