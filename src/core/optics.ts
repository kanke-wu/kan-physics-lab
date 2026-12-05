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
export function refractiveIndex(wavelengthNm: number): number {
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

// ============================================================
// 薄透镜任意光线折射：焦距平面法 + Fresnel 反射率
// 参考 KineticTactic/Reflecta（BSD-3-Clause）：
//   PlaneIdealLensSurface.handle() 与 lib/math.ts 的 Fresnel 反射率。
// 经向量结构适配、偏振平均化后搬入，独立于上方三线追踪，不改变其行为。
//
// 焦距平面法（薄透镜性质）：过光心、平行于任意入射光线的辅助线，
// 与焦平面相交于一点；该入射光线经透镜后，出射方向指向同一点。
// 数学上保证：从同一物点发出的所有光线汇聚到同一像点（与高斯公式自洽）。
// ============================================================

/**
 * Fresnel 反射率（非偏振光，s/p 两偏振平均）。全反射返回 1。
 * @param thetaI 入射角（弧度，相对表面法线）
 */
export function fresnelReflectance(n1: number, n2: number, thetaI: number): number {
  const sinT = (n1 / n2) * Math.sin(thetaI);
  if (sinT >= 1) return 1;
  const thetaT = Math.asin(sinT);
  const cosI = Math.cos(thetaI);
  const cosT = Math.cos(thetaT);
  const rs = (n1 * cosI - n2 * cosT) / (n1 * cosI + n2 * cosT);
  const rp = (n2 * cosI - n1 * cosT) / (n2 * cosI + n1 * cosT);
  return (rs * rs + rp * rp) / 2;
}

/**
 * 焦距平面法：入射光线经竖直薄透镜后的出射方向（单位向量）。
 * 适用于理想薄透镜（无球差/彗差），f>0 为凸、f<0 为凹。
 * @param hitPoint 光线与透镜面的交点（已钳制孔径内）
 * @param dir 入射方向（单位向量）
 */
export function refractThroughThinLens(
  O: Vec2,
  f: number,
  hitPoint: Vec2,
  dir: Vec2,
): Vec2 {
  const dx = dir.x;
  if (Math.abs(dx) < 1e-9) return { x: dir.x, y: dir.y };
  const r1 = f / dx;
  const r2 = -f / dx;
  const r = f > 0 ? Math.max(r1, r2) : Math.min(r1, r2);
  const fp = { x: O.x + r * dir.x, y: O.y + r * dir.y };
  const sx = fp.x - hitPoint.x;
  const sy = fp.y - hitPoint.y;
  const len = Math.hypot(sx, sy) || 1;
  const s = f > 0 ? 1 : -1;
  return { x: (s * sx) / len, y: (s * sy) / len };
}

/** 单条光线经竖直薄透镜的一次完整折射结果。 */
export interface RayRefraction {
  /** 入射点（已钳制孔径内）；null 表示光线未命中透镜 */
  hitPoint: Vec2 | null;
  /** 出射方向（单位向量） */
  outDir: Vec2;
  /** 该入射角下的 Fresnel 反射率（0~1） */
  reflectance: number;
}

/**
 * 求交 + 孔径钳制 + Fresnel 反射率 + 焦距平面法出射方向，一次算完。
 * 供「多光线扇」等任意光线追迹复用（单条光线调用一次）。
 */
export function refractRayAtLens(
  O: Vec2,
  f: number,
  halfH: number,
  from: Vec2,
  dir: Vec2,
  n1 = 1.0,
  n2 = 1.5,
): RayRefraction {
  if (Math.abs(dir.x) < 1e-9) {
    return { hitPoint: null, outDir: { x: dir.x, y: dir.y }, reflectance: 0 };
  }
  const t = (O.x - from.x) / dir.x;
  if (t < 0) {
    return { hitPoint: null, outDir: { x: dir.x, y: dir.y }, reflectance: 0 };
  }
  const py = from.y + t * dir.y;
  const clampedY = Math.min(O.y + halfH, Math.max(O.y - halfH, py));
  const hit: Vec2 = { x: O.x, y: clampedY };
  const thetaI = Math.acos(Math.min(1, Math.abs(dir.x)));
  const reflectance = fresnelReflectance(n1, n2, thetaI);
  const outDir = refractThroughThinLens(O, f, hit, dir);
  return { hitPoint: hit, outDir, reflectance };
}

// ============================================================
// Snell 定律折射（向量形式），供三棱镜等透射器材复用。
// 约定：N 为界面法线单位向量，指向「入射光来源介质」一侧
//      （即 N 与入射方向 I 的点积 < 0）。
// 全反射（sinθ_t > 1）返回 null。
// ============================================================

/** Snell 定律：I 入射方向（单位向量），N 法线（指向入射介质），n1 入射介质、n2 出射介质折射率 */
export function snellRefract(
  I: Vec2,
  N: Vec2,
  n1: number,
  n2: number,
): Vec2 | null {
  const eta = n1 / n2;
  const cosI = -(I.x * N.x + I.y * N.y);
  const sinT2 = eta * eta * (1 - cosI * cosI);
  if (sinT2 > 1) return null; // 全反射
  const cosT = Math.sqrt(1 - sinT2);
  return {
    x: eta * I.x + (eta * cosI - cosT) * N.x,
    y: eta * I.y + (eta * cosI - cosT) * N.y,
  };
}
