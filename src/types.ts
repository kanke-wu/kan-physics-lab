// ============================================================
// 全局类型与接口契约
// 整个实验室的三层核心：
//   器材 (Apparatus)  →  场景 (Scene)  →  模式 (Mode)
// 引擎只按接口调度，不认识任何具体器材 / 实验 / 模式。
// ============================================================

/** 二维向量（世界坐标，单位：物理单位，如 cm） */
export interface Vec2 {
  x: number;
  y: number;
}

/** 矩形包围盒（世界坐标） */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 器材的连接点（为电路 / 光学串联预留） */
export interface IPort {
  /** 端口唯一 id（器材内唯一） */
  id: string;
  /** 显示名，如「正极」「焦点」 */
  label: string;
  /** 端口相对器材锚点的本地坐标 */
  local: Vec2;
  /** 端口类型，同类才能互连 */
  kind: string;
}

/** 器材描述符：器材库抽屉里的一条 */
export interface ApparatusDescriptor {
  /** 器材类型 id，如 'lens' | 'candle' | 'screen' | 'ruler' */
  typeId: string;
  /** 显示名，如「凸透镜」「蜡烛」 */
  name: string;
  /** 图标字符（emoji / 简笔画） */
  icon: string;
  /** 一句话说明 */
  desc: string;
  /** 默认参数（创建时透传给器材） */
  defaults?: Record<string, unknown>;
}

/**
 * 器材接口：每个可拖入场景的物理器材都必须实现。
 * 引擎不认识任何具体器材，只按此接口调度生命周期与渲染。
 */
export interface IApparatus {
  /** 实例唯一 id */
  readonly id: string;
  /** 器材类型 id（对应 ApparatusDescriptor.typeId） */
  readonly typeId: string;
  /** 器材名称 */
  readonly name: string;
  /** 锚点（世界坐标），拖拽时移动它 */
  pos: Vec2;
  /** 可选参数（焦距、物高等），面板据此生成控件 */
  params: Record<string, number>;
  /** 连接点列表 */
  ports: IPort[];
  /** 旋转角度（度，绕锚点） */
  angle: number;
  /** 缩放倍率（默认 1） */
  size: number;
  /** 是否锁定（位置与角度） */
  locked: boolean;

  /** 每帧物理 / 逻辑更新，dt 秒 */
  update(dt: number, ctx: SceneContext): void;
  /** 渲染自身，ctx 提供画布与世界→屏幕变换 */
  draw(ctx: RenderContext): void;
  /** 命中检测：屏幕坐标是否落在本器材上（用于选中/拖拽） */
  hitTest(p: Vec2): boolean;
  /** 序列化为可存档数据 */
  serialize(): unknown;
  /** 从存档恢复 */
  deserialize(data: unknown): void;
}

/** 场景上下文：器材 update 时可读取的共享信息 */
export interface SceneContext {
  /** 所有器材（只读快照） */
  readonly apparatuses: ReadonlyArray<IApparatus>;
  /** 当前时间（秒，自场景启动起） */
  readonly time: number;
  /** 当前被拖拽的器材 id，null 表示无 */
  readonly draggingId: string | null;
  /** 白光色散开关 */
  readonly dispersion: boolean;
  /** 记录一条实验数据 */
  record(key: string, value: number): void;
}

/** 渲染上下文：世界坐标 ↔ 屏幕坐标变换 */
export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  /** 世界坐标 → 屏幕坐标 */
  toScreen(p: Vec2): Vec2;
  /** 世界长度 → 屏幕长度（缩放比） */
  scale: number;
}

/**
 * 实验模板：一份「器材清单 + 初始布局 + 规则」。
 * 同一套器材库可组合出无数模板，挂到不同模式下运行。
 */
export interface IExperiment {
  /** 模板 id */
  id: string;
  /** 名称 */
  name: string;
  /** 简述 */
  desc: string;
  /** 默认运行模式 */
  mode: ModeId;
  /** 初始器材：typeId → 默认参数与初始位置 */
  initial: Array<{
    typeId: string;
    pos: Vec2;
    params?: Record<string, number>;
  }>;
}

/** 模式 id */
export type ModeId = 'sandbox' | 'guided' | 'exam';
