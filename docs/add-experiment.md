# 如何添加一个新器材 / 新实验

本指南面向希望扩展 physics-lab 的开发者。核心原则：**加新器材不改核心代码，只新增文件 + 注册一条**。

## 一、添加一个新器材

假设要加一个「凹透镜」（`concaveLens`）。

### 第 1 步：新建器材文件

在 `src/apparatus/` 下新建 `concaveLens.ts`，实现 `IApparatus` 接口：

```ts
import type { IApparatus, Vec2, RenderContext, SceneContext } from '../types';

let seq = 0;

export class ConcaveLens implements IApparatus {
  readonly id: string;
  readonly typeId = 'concaveLens';
  readonly name = '凹透镜';
  pos: Vec2;
  params: Record<string, number> = { f: -10 }; // 凹透镜焦距为负
  ports = [];
  angle = 0;
  size = 1;
  locked = false;

  constructor(pos: Vec2, id?: string) {
    this.id = id ?? `concaveLens-${++seq}`;
    this.pos = { ...pos };
  }

  update(_dt: number, _ctx: SceneContext): void {}

  draw(rc: RenderContext): void {
    // 用 rc.ctx 和 rc.toScreen(this.pos) 画透镜
  }

  hitTest(p: Vec2): boolean {
    return Math.abs(p.x - this.pos.x) <= 0.5 && Math.abs(p.y - this.pos.y) <= 4;
  }

  serialize(): unknown {
    return { typeId: this.typeId, id: this.id, pos: this.pos, params: this.params, angle: this.angle, size: this.size, locked: this.locked };
  }

  deserialize(data: unknown): void {
    const d = data as { pos: Vec2; params?: Record<string, number> };
    this.pos = { ...d.pos };
    if (d.params) this.params = { ...d.params };
  }
}
```

### 第 2 步：注册

在 `src/apparatus/registry.ts` 里加一条：

```ts
import { ConcaveLens } from './concaveLens';

registerApparatus(
  {
    typeId: 'concaveLens',
    name: '凹透镜',
    icon: '🔍',
    desc: '发散透镜，虚像',
  },
  (pos, params) => {
    const l = new ConcaveLens(pos);
    if (params?.f) l.params.f = params.f;
    return l;
  },
);
```

**完成**。器材库抽屉会自动出现这个器材，可拖入、可选中、可旋转缩放、可存档。

## 二、添加一个新实验（模板）

假设要加「凸透镜成像标准实验」。

在 `src/experiments/`（如目录不存在则新建）下建模板，定义 `IExperiment`：

```ts
import type { IExperiment } from '../types';

export const lensExperiment: IExperiment = {
  id: 'lens',
  name: '凸透镜成像',
  desc: '拖动蜡烛改变物距，观察成像规律',
  mode: 'sandbox',
  initial: [
    { typeId: 'lens', pos: { x: 0, y: 0 }, params: { f: 10 } },
    { typeId: 'candle', pos: { x: -20, y: 0 }, params: { h: 3 } },
    { typeId: 'screen', pos: { x: 20, y: 0 } },
    { typeId: 'ruler', pos: { x: -25, y: -6 }, params: { length: 50 } },
  ],
};
```

> 当前 `guided` / `exam` 模式尚未实现。模板的 `initial` 已被 `toolbar.ts` 的「默认实验」按钮以类似方式使用——参考那里即可。

## 三、给光学器材加「成像联动」

如果新器材要参与成像（如凹透镜、平面镜），需要在光学核心 `optics.ts` 里扩展：

1. 确定该光学元件的成像公式（如凹透镜：`1/v = 1/f + 1/u`，f 为负）。
2. 复用 `imageOfPoint` / `traceRays` 的结构，或新增对应的纯函数。
3. 在 `app.ts` 的 `render()` 里仿照 `renderLensImaging` 加一段遍历调用。

## 四、注意事项

- **序列化**：`serialize` 必须带上 `typeId`、`id`、`pos`，以及 `params/angle/size/locked`，否则存档/读档会丢状态。
- **字段初始化**：`angle = 0`、`size = 1`、`locked = false`、`ports = []` 四个字段每个器材都要声明，否则选中操作 / 存档会报错。
- **类型检查**：改完跑 `npm run typecheck`，保证 `noUnusedLocals` 等严格选项通过。
- **构建**：本机开发环境在 proot 内（`/root/build/physics-lab`），源码真身在 `/sdcard`。构建前需 `cp` 同步源码到 `/root` 再 `vite build`。
