# 架构说明

## 总览

physics-lab 是一个「虚拟器材库 + 场景引擎 + 模式」的物理模拟实验室。核心思想：**把「器材」做成原子组件，把「实验」做成器材的组合，把「模式」做成使用器材的方式**。

```
┌─────────────────────────────────────────────┐
│                  App（装配层）                │
│  渲染循环 / 场景装配 / 各 UI 模块挂载         │
└─────────────────────────────────────────────┘
        │ 按接口调用（不认识具体实现）
        ▼
┌─────────────────────────────────────────────┐
│              引擎层 core/                     │
│  renderer  scene  interaction  optics        │
│  drawer    toolbar  panel  info  selection    │
└─────────────────────────────────────────────┘
        │ 通过 IApparatus 接口调度
        ▼
┌─────────────────────────────────────────────┐
│            器材层 apparatus/                  │
│  lens  candle  screen  ruler  testBlock      │
│  registry（注册表：加器材只改这里）            │
└─────────────────────────────────────────────┘
```

## 三个核心契约

### 1. `IApparatus`（器材接口）

定义在 `src/types.ts`。每个可拖入场景的物理器材必须实现：

```ts
interface IApparatus {
  readonly id: string;
  readonly typeId: string;     // 对应注册表里的 typeId
  readonly name: string;
  pos: Vec2;                   // 锚点（世界坐标）
  params: Record<string, number>; // 焦距、物高等参数
  ports: IPort[];              // 连接点（为电路/光学串联预留）
  angle: number;               // 旋转角度（度）
  size: number;                // 缩放倍率
  locked: boolean;             // 是否锁定

  update(dt: number, ctx: SceneContext): void;
  draw(ctx: RenderContext): void;
  hitTest(p: Vec2): boolean;
  serialize(): unknown;
  deserialize(data: unknown): void;
}
```

引擎只按这个接口调度，**不认识任何具体器材**。

### 2. `IExperiment`（实验模板）

定义在 `src/types.ts`。一份「器材清单 + 初始布局 + 规则」：

```ts
interface IExperiment {
  id: string;
  name: string;
  desc: string;
  mode: ModeId;               // sandbox / guided / exam
  initial: Array<{ typeId: string; pos: Vec2; params?: Record<string, number> }>;
}
```

同一套器材库可组合出无数模板，挂到不同模式下运行。

### 3. `ModeId`（模式）

```ts
type ModeId = 'sandbox' | 'guided' | 'exam';
```

| 模式 | 器材来源 | 引导 | 判定/评分 |
|---|---|---|---|
| `sandbox`（已实现） | 全器材库 | 无 | 无 |
| `guided`（规划中） | 模板预置 | 分步提示 | 记录数据验证规律 |
| `exam`（规划中） | 模板预置 | 只给题目 | 自动评分 |

## 坐标系统

- **世界坐标**：物理单位（cm），y 轴向上为正。
- **屏幕坐标**：像素，y 轴向下为正。
- 相机（`Camera`）负责两者转换：`toScreen` / `toWorld`，支持缩放 `scale` 与原点 `origin`。

## 渲染管线（每帧顺序）

1. `drawGrid` —— 深黑实验台背景 + 淡化网格 + 光轴
2. `renderLensImaging` —— 透镜成像（先画像、再画光线，保证光路压在像上方）
3. `scene.draw` —— 绘制所有器材（每个器材应用「绕锚点旋转 + 缩放」变换）
4. `renderScreenProjection` —— 光屏投影（画在光屏本体之上）
5. 选中高亮框 + 选中操作按钮（DOM，由 `SelectionUI` 每帧定位）

## 光学核心（`optics.ts`）

纯函数，不依赖渲染，便于单测。

- `computeImaging(input)` —— 高斯公式求像。物体由「底部 + 顶点」两个真实世界端点描述，顶点已含 size/angle，故物体旋转/缩放后光路与像自动联动。
- `traceRays(input, res)` —— 三条特征光线（平行 / 过光心 / 过焦点），入射点钳制在透镜孔径内，出射段严格指向像顶，保证三线交会。

## 交互模型（`interaction.ts`）

统一 PointerEvent，一套逻辑覆盖触屏与鼠标：

| 操作 | 行为 |
|---|---|
| 单指点中器材 | 拖拽器材（`editMode='none'` 时移动） |
| 单指点空白 | 平移画面 |
| 双指捏合 | 缩放画面（以两指中点为锚点） |
| 滚轮 | 缩放画面 |
| 长按器材 | 删除确认 |
| 选中后点「↻」 | 旋转编辑模式（拖拽改角度，位置锁定） |
| 选中后点「⤢」 | 缩放编辑模式（拖拽改大小，位置锁定） |
| 选中后点「🔒」 | 锁定 / 解锁 |

编辑模式按物体隔离：切换选中物体时自动重置为「普通移动」。

## 存档

`Scene.serialize()` 把器材列表（含 pos/params/angle/size/locked）序列化为 JSON，存入 `localStorage`。`deserialize` 反向重建。加新器材时只需保证其 `serialize`/`deserialize` 正确，存档自动兼容。
