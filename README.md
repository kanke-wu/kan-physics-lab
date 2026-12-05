# 虚拟物理实验室（physics-lab）

一个基于浏览器的交互式物理模拟实验室。用可拖拽的「器材」自由搭建实验场景，实时观看光线传播与成像变化。凸透镜成像为第一个落地实验，架构为后续更多实验（单摆、电路、几何光学等）预留了扩展位。

## ✨ 功能特性

- **凸透镜成像**：光具座场景 + 三条特征光线实时追踪，实像 / 虚像 / 不成像自动判定
- **自由探索**：器材库抽屉任意拖入器材，组合出你自己的实验
- **光屏投影**：实像清晰成像、偏离像距模糊弥散圆、平行光、虚像无法承接，全情况物理正确
- **物体编辑**：选中物体后可锁定 / 旋转角度 / 缩放大小，光路与像实时联动
- **画布操作**：单指平移、双指捏合缩放、滚轮缩放
- **参数调节**：滑杆调节焦距 f、物高 h
- **实时数据**：物距 u、像距 v、放大率 m、成像规律结论实时显示
- **存档 / 读档**：场景保存到浏览器 localStorage
- **单文件交付**：构建产物可内联成单个 HTML，离线双击即用、可微信/QQ 转发

## 🚀 快速开始

### 环境要求
- Node.js ≥ 24（Capacitor 9 要求 Node ≥24；本项目在 Node 24 下开发）

### 安装与开发

```bash
npm install
npm run dev        # 启动开发服务器
npm run build      # 类型检查 + 打包到 dist/
npm run typecheck  # 仅类型检查
```

### 打包单文件 HTML

```bash
node inline.mjs   # 读取 dist/ 产物，输出「凸透镜成像实验室.html」
```

## 📁 项目结构

```
physics-lab/
├── index.html               # 入口 HTML
├── vite.config.ts           # Vite 配置
├── tsconfig.json            # TypeScript 配置
├── inline.mjs               # 单文件打包脚本
├── src/
│   ├── main.ts              # 挂载入口
│   ├── app.ts               # 根组件：渲染循环、场景/交互/UI 装配
│   ├── style.css            # 全局样式（深黑实验台 + 抽屉/面板 UI）
│   ├── types.ts             # 接口契约：IApparatus / IExperiment / IPort…
│   ├── core/                # 引擎层（不依赖具体器材）
│   │   ├── renderer.ts      # 相机、坐标变换、背景绘制
│   │   ├── scene.ts         # 场景：器材增删/选中/旋转缩放渲染/存档
│   │   ├── interaction.ts   # 指针事件：拖拽/平移/缩放/旋转/缩放编辑
│   │   ├── optics.ts        # 薄透镜高斯成像 + 三线追踪（纯函数）
│   │   ├── drawer.ts        # 器材库抽屉（右侧滑出）
│   │   ├── toolbar.ts       # 齿轮设置菜单
│   │   ├── panel.ts         # 参数面板（焦距/物高滑杆）
│   │   ├── info.ts          # 实时数值面板
│   │   └── selection.ts     # 选中物体操作按钮（锁定/角度/大小）
│   └── apparatus/           # 器材库（原子组件）
│       ├── registry.ts      # 器材注册表（加新器材只改这里）
│       ├── lens.ts          # 凸透镜 + 成像渲染
│       ├── candle.ts        # 蜡烛（物体 + 像共用绘制）
│       ├── screen.ts        # 光屏 + 投影
│       ├── ruler.ts         # 刻度尺
│       └── testBlock.ts     # 测试方块（示例器材）
└── docs/                    # 文档
```

## 🧩 核心架构

三层解耦：**器材（Apparatus）→ 场景（Scene）→ 模式（Mode）**。

- **器材** 是原子单元（凸透镜、蜡烛、光屏、刻度尺…），每个器材实现 `IApparatus` 接口（渲染、更新、命中检测、序列化）。
- **场景** 管理器材的增删、选中、旋转/缩放变换、存档。
- **模式** 决定「怎么用这些器材」：`sandbox`（自由探索，已实现）、`guided`（探究实验，规划中）、`exam`（考试实验，规划中）。

引擎不认识任何具体器材 / 实验 / 模式，只按接口调度——**加新实验 = 新增一个器材 + 注册，不改核心代码**。

详见 [docs/architecture.md](docs/architecture.md) 与 [docs/add-experiment.md](docs/add-experiment.md)。

## 🛠 技术栈

- **TypeScript + Vite** —— 构建与类型安全
- **Canvas 2D** —— 渲染
- 纯前端，无运行时依赖，可离线运行

## 📄 许可

[MIT](LICENSE)
