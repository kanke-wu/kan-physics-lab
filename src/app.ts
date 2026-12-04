// App 根组件：创建画布、驱动渲染循环、挂载场景 / 交互 / 器材库抽屉。
// M1 阶段：自由探索的地基——器材动态增删、拖拽、选中。

import { Camera, drawGrid } from './core/renderer';
import { Scene } from './core/scene';
import { Interaction } from './core/interaction';
import { ApparatusDrawer } from './core/drawer';
import { Toolbar } from './core/toolbar';
import { Lens, renderLensImaging } from './apparatus/lens';
import { Screen, renderScreenProjection } from './apparatus/screen';
import { ParamPanel } from './core/panel';
import { InfoPanel } from './core/info';
import { SelectionUI } from './core/selection';

export class App {
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cam: Camera;
  private scene = new Scene();
  private info: InfoPanel | null = null;
  private selection: SelectionUI | null = null;
  private interaction: Interaction | null = null;
  private lastT = 0;

  constructor(root: HTMLElement) {
    this.root = root;

    this.canvas = document.createElement('canvas');
    this.root.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建 2D 画布上下文');
    this.ctx = ctx;

    // 初始相机：原点在画布中心，缩放 1cm ≈ 14px
    this.cam = new Camera({ x: 0, y: 0 }, 14);
  }

  start(): void {
    this.resize();
    window.addEventListener('resize', () => this.resize());

    // 挂载交互与器材库
    this.interaction = new Interaction(this.canvas, this.cam, this.scene);
    new ApparatusDrawer(this.root, this.scene);
    new Toolbar(this.root, this.scene);
    new ParamPanel(this.root, this.scene);
    this.info = new InfoPanel(this.root, this.scene);
    if (this.interaction) this.selection = new SelectionUI(this.root, this.cam, this.scene, this.interaction);

    this.lastT = performance.now();
    this.loop();
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cam.origin = { x: w / 2, y: h / 2 };
  }

  private loop = (): void => {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min((now - this.lastT) / 1000, 0.1); // 上限 100ms 防跳变
    this.lastT = now;

    this.scene.update(dt);
    this.info?.update();
    this.selection?.update();
    this.render();
  };

  private render(): void {
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    drawGrid(this.ctx, this.cam, w, h);
    // 成像渲染（光线与像画在器材下层）
    for (const a of this.scene.apparatuses) {
      if (a.typeId === 'lens') {
        renderLensImaging(a as Lens, this.scene, this.cam.context(this.ctx));
      }
    }
    this.scene.draw(this.ctx, this.cam);

    // 光屏投影（画在光屏本体之上）
    for (const a of this.scene.apparatuses) {
      if (a.typeId === 'screen') {
        renderScreenProjection(a as Screen, this.scene, this.cam.context(this.ctx));
      }
    }

    // 选中高亮框（画在器材之上）
    const sel = this.scene.selectedId ? this.scene.get(this.scene.selectedId) : null;
    if (sel) {
      const s = this.cam.toScreen(sel.pos);
      this.ctx.save();
      this.ctx.strokeStyle = '#f5a623';
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([5, 4]);
      this.ctx.strokeRect(s.x - 14, s.y - 14, 28, 28);
      this.ctx.setLineDash([]);
      this.ctx.restore();
    }
  }
}
