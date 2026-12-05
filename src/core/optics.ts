// 光学计算核心：薄透镜高斯成像公式 + 三线追踪几何。
// 纯函数，不依赖渲染。
//
// 关键：物体由「底部 objectBase + 顶点 objectTip」两个真实世界坐标端点描述。
// 顶点 objectTip 已包含物体的 size（缩放）与 angle（旋转），
// 因此改变物体大小 / 角度后，光路与像会自然联动。
//
// 坐标模型（世界坐标，单位 cm，y 轴向上）：
//   光心 O = (ox, oy)，光轴水平线 y = oy。
//   物距 u = ox - 点.x（点在透镜左侧时 u>0）。
//   任意物点 P 的像点 = (ox + v_p, oy - (P.y - oy) * m_p)，其中 v_p/m_p 由高斯公式求得。
//   两个端点分别成像 → 像也是一条线段（可倾斜、可缩放）。

import type { Vec2 } from '../types';

export type ImagingKind = 'real' | 'virtual' | 'none';

export interface ImagingResult {
  u: number;
  v: number;
  imageBase: Vec2;
  imageTop: Vec2;
  imageHeight: number;
  magnification: number;
  kind: ImagingKind;
  upright: boolean;
  magnified: boolean;
  equalSize: boolean;
}

export interface LensOpticsInput {
  opticalCenter: Vec2;
  focalLength: number;
  /** 物体底部（锚点，世界坐标） */
  objectBase: Vec2;
  /** 物体顶点（世界坐标，已含 size/angle） */
  objectTip: Vec2;
  /** 透镜半高（孔径，cm），用于钳制光线入射点，默认 7 */
  lensHalfHeight?: number;
}

const EPS = 1e-6;

/** 对单个物点做薄透镜成像，返回像点；不成像返回 null */
function imageOfPoint(O: Vec2, f: number, P: Vec2): Vec2 | null {
  const u = O.x - P.x;
  if (u <= 0 || Math.abs(u - f) < 0.02 || f <= 0) return null;
  const v = (f * u) / (u - f);
  const m = v / u;
  return { x: O.x + v, y: O.y - (P.y - O.y) * m };
}

export function computeImaging(input: LensOpticsInput): ImagingResult {
  const O = input.opticalCenter;
  const f = input.focalLength;
  const u = O.x - input.objectBase.x;

  const base = {
    u,
    v: 0,
    imageBase: { x: 0, y: 0 },
    imageTop: { x: 0, y: 0 },
    imageHeight: 0,
    magnification: 1,
    kind: 'real' as ImagingKind,
    upright: true,
    magnified: false,
    equalSize: false,
  };

  if (Math.abs(u - f) < 0.02 || u <= 0 || f <= 0) {
    base.kind = 'none';
    base.v = Number.POSITIVE_INFINITY;
    base.magnification = Number.POSITIVE_INFINITY;
    return base;
  }

  const v = (f * u) / (u - f);
  const m = v / u;

  const imageBase = imageOfPoint(O, f, input.objectBase);
  const imageTop = imageOfPoint(O, f, input.objectTip);

  // 端点不成像（顶点被旋转到透镜右侧 / 焦点等），整体判为不成像
  if (!imageBase || !imageTop) {
    base.kind = 'none';
    base.v = Number.POSITIVE_INFINITY;
    base.magnification = Number.POSITIVE_INFINITY;
    return base;
  }

  const imageHeight = imageTop.y - imageBase.y;
  const kind: ImagingKind = v > 0 ? 'real' : 'virtual';
  const upright = imageHeight > 0;
  const absM = Math.abs(m);

  return {
    u,
    v,
    imageBase,
    imageTop,
    imageHeight,
    magnification: absM,
    kind,
    upright,
    magnified: absM > 1 + EPS,
    equalSize: Math.abs(absM - 1) < 0.02,
  };
}

export interface Ray {
  solid: Vec2[];
  dashed: Vec2[];
}

/**
 * 三条特征光线的精确几何追踪。
 * 光线从物体顶点 objectTip 发出（顶点已含 size/angle），
 * 入射点钳制在透镜孔径内，出射段严格指向像顶，保证三线交会。
 */
export function traceRays(input: LensOpticsInput, res: ImagingResult): Ray[] {
  const O = input.opticalCenter;
  const T: Vec2 = input.objectTip; // 顶点即光源
  const u = res.u;
  const halfH = input.lensHalfHeight ?? 7;

  const clampY = (y: number): number => {
    const top = O.y + halfH;
    const bot = O.y - halfH;
    if (y > top) return top;
    if (y < bot) return bot;
    return y;
  };

  const imageTop: Vec2 =
    res.kind === 'none' ? { x: O.x + 1e4, y: O.y } : res.imageTop;

  const rays: Ray[] = [];

  // ① 平行入射
  {
    const A: Vec2 = { x: O.x, y: clampY(T.y) };
    rays.push(makeRayTo([T, A], A, imageTop, res.kind, u));
  }
  // ② 过光心
  {
    rays.push(makeRayTo([T, O], O, imageTop, res.kind, u));
  }
  // ③ 指向左焦点 F 入射
  {
    const F: Vec2 = { x: O.x - input.focalLength, y: O.y };
    const dx = F.x - T.x;
    const dy = F.y - T.y;
    let B: Vec2;
    if (Math.abs(dx) < 1e-9) {
      B = { x: O.x, y: clampY(T.y) };
    } else {
      const t = (O.x - T.x) / dx;
      B = { x: O.x, y: clampY(T.y + t * dy) };
    }
    rays.push(makeRayTo([T, B], B, imageTop, res.kind, u));
  }

  return rays;
}

function makeRayTo(
  incident: Vec2[],
  exitPoint: Vec2,
  target: Vec2,
  kind: ImagingKind,
  u: number,
): Ray {
  const dx = target.x - exitPoint.x;
  const dy = target.y - exitPoint.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;

  let solid: Vec2[];
  let dashed: Vec2[] = [];

  if (kind === 'real') {
    const d = Math.abs(dx) + 4;
    solid = [
      ...incident,
      { x: exitPoint.x + nx * d, y: exitPoint.y + ny * d },
    ];
  } else if (kind === 'virtual') {
    const d = Math.abs(dx) + 6;
    solid = [
      ...incident,
      { x: exitPoint.x - nx * d, y: exitPoint.y - ny * d },
    ];
    dashed = [
      exitPoint,
      { x: exitPoint.x + nx * (Math.abs(dx) + 3), y: exitPoint.y + ny * (Math.abs(dx) + 3) },
    ];
  } else {
    solid = [
      ...incident,
      { x: exitPoint.x + Math.max(8, 2 * u), y: exitPoint.y },
    ];
  }

  return { solid, dashed };
}

// ============================================================
// 色散：不同波长折射率不同 → 焦距不同（轴向色差）
// 采用 Cauchy 方程 n(λ) = A + B/λ²（参考 hasnain7abbas/optics 的做法）
// ============================================================

const CAUCHY_A = 1.5;     // 无量纲
const CAUCHY_B = 0.0045;  // μm²
const REF_WAVELENGTH = 589; // 基准波长（钠黄光，nm）

/** Cauchy 方程求某波长（nm）的折射率 */
function refractiveIndex(wavelengthNm: number): number {
  const lam = wavelengthNm / 1000; // 转 μm
  return CAUCHY_A + CAUCHY_B / (lam * lam);
}

/** 由基准焦距 f0 求某波长的焦距（薄透镜：f ∝ 1/(n-1)） */
export function focalLengthForWavelength(f0: number, wavelengthNm: number): number {
  const nRef = refractiveIndex(REF_WAVELENGTH);
  const n = refractiveIndex(wavelengthNm);
  return f0 * (nRef - 1) / (n - 1);
}

/** 波长（nm）→ RGB（简化彩虹近似，比完整 CIE 表轻量） */
export function wavelengthToRGB(lambda: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (lambda >= 380 && lambda < 440) {
    r = -(lambda - 440) / (440 - 380);
    b = 1;
  } else if (lambda < 490) {
    g = (lambda - 440) / (490 - 440);
    b = 1;
  } else if (lambda < 510) {
    g = 1;
    b = -(lambda - 510) / (510 - 490);
  } else if (lambda < 580) {
    r = (lambda - 510) / (580 - 510);
    g = 1;
  } else if (lambda < 645) {
    r = 1;
    g = -(lambda - 645) / (645 - 580);
  } else if (lambda <= 780) {
    r = 1;
  }

  let factor = 1;
  if (lambda >= 380 && lambda < 420) {
    factor = 0.3 + 0.7 * (lambda - 380) / (420 - 380);
  } else if (lambda > 700 && lambda <= 780) {
    factor = 0.3 + 0.7 * (780 - lambda) / (780 - 700);
  }

  return [Math.round(255 * r * factor), Math.round(255 * g * factor), Math.round(255 * b * factor)];
}

/** 色散用的可见光谱采样波长（nm），红→紫 */
export const DISPERSION_WAVELENGTHS = [700, 660, 620, 580, 540, 500, 460, 420];
