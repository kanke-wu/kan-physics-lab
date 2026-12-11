// App 根组件：创建画布、驱动渲染循环、路由大厅/自由探索/探究/考试。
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
import { Lobby, type EnterMode } from './core/lobby';
import { GuidedPanel } from './core/guided';
import { ExamPanel } from './core/exam';

type Route = 'lobby' | 'sandbox' | 'guided' | 'exam';

export class App {
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cam: Camera;
  private scene = new Scene();
  private info: InfoPanel | null = null;
  private selection: SelectionUI | null = null;
  private interaction: Interaction | null = null;
  private toolbar: Toolbar | null = null;
  private lobby: Lobby | null = null;
  private guided: GuidedPanel | null = null;
  private exam: ExamPanel | null = null;
  private route: Route = 'lobby';
  private lastT = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.root.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建 2D 画布上下文');
    this.ctx = ctx;
    this.cam = new Camera({ x: 0, y: 0 }, 14);
  }

  start(): void {
    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.interaction = new Interaction(this.canvas, this.cam, this.scene);
    new ApparatusDrawer(this.root, this.scene);
    this.toolbar = new Toolbar(this.root, this.scene);
    this.toolbar.onExit = () => this.goLobby();
    new ParamPanel(this.root, this.scene);
    this.info = new InfoPanel(this.root, this.scene);
    this.selection = new SelectionUI(this.root, this.cam, this.scene, this.interaction);
    this.lobby = new Lobby(this.root);
    this.guided = new GuidedPanel(this.root, this.scene);
    this.exam = new ExamPanel(this.root, this.scene);

    this.lobby.onEnter = (m) => this.enterMode(m);
    this.guided.onExit = () => this.goLobby();
    this.exam.onExit = () => this.goLobby();

    // 初始进大厅，隐藏所有场景 UI
    this.goLobby();

    this.lastT = performance.now();
    this.loop();
  }

  private setupExperiment(): void {
    this.scene.clear();
    // 用 toolbar 的一键摆法
    this.toolbar?.setupLensDemo?.();
  }

  private enterMode(m: EnterMode): void {
    this.root.classList.remove('mode-lobby');
    // 摆好标准实验
    this.setupExperiment();
    if (m === 'sandbox') {
      this.route = 'sandbox';
      this.scene.snapCandleToAxis = false;
      this.lobby?.hide();
      this.guided?.hide();
      this.exam?.hide();
      this.setSandboxUI(true);
    } else if (m === 'guided') {
      this.route = 'guided';
      this.scene.snapCandleToAxis = true;
      this.lobby?.hide();
      this.exam?.hide();
      this.setSandboxUI(false);
      this.guided?.show();
    } else {
      this.route = 'exam';
      this.scene.snapCandleToAxis = true;
      this.lobby?.hide();
      this.guided?.hide();
      this.setSandboxUI(false);
      this.exam?.show();
    }
  }

  private goLobby(): void {
    this.route = 'lobby';
    this.scene.clear();
    this.root.classList.add('mode-lobby');
    this.setSandboxUI(false);
    this.guided?.hide();
    this.exam?.hide();
    this.lobby?.show();
  }

  /** 控制自由探索专属 UI（器材库抽屉/参数面板/选中编辑/信息面板）显隐 */
  private setSandboxUI(on: boolean): void {
    // drawer / param / info / selection 通过 CSS display 控制
    const el = this.root;
    if (on) {
      el.classList.add('mode-sandbox');
    } else {
      el.classList.remove('mode-sandbox');
    }
    this.selection?.setEnabled(on);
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
    const dt = Math.min((now - this.lastT) / 1000, 0.1);
    this.lastT = now;

    if (this.route !== 'lobby') {
      this.scene.update(dt);
      this.info?.update();
      this.selection?.update();
      this.guided?.update();
      this.exam?.update();
    }
    this.render();
  };

  private render(): void {
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    drawGrid(this.ctx, this.cam, w, h);
    if (this.route === 'lobby') return; // 大厅不渲染场景

    for (const a of this.scene.apparatuses) {
      if (a.typeId === 'lens') {
        renderLensImaging(a as Lens, this.scene, this.cam.context(this.ctx));
      }
    }
    this.scene.draw(this.ctx, this.cam);

    for (const a of this.scene.apparatuses) {
      if (a.typeId === 'screen') {
        renderScreenProjection(a as Screen, this.scene, this.cam.context(this.ctx));
      }
    }

    const sel = this.scene.selectedId ? this.scene.get(this.scene.selectedId) : null;
    if (sel && this.selection?.enabled) {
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
