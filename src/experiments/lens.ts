// 凸透镜成像实验定义：探究步骤 + 考试题目 + 模板。
// 复用 optics.ts 的成像计算，供 guided / exam 模式检测场景状态。

import type { IExperiment } from '../types';
import type { Scene } from '../core/scene';
import { computeImaging, type LensOpticsInput, type ImagingResult } from '../core/optics';
import { candleTip } from '../apparatus/candle';

/** 实验模板（凸透镜成像） */
export const lensExperiment: IExperiment = {
  id: 'lens',
  name: '凸透镜成像',
  desc: '拖动蜡烛改变物距，观察凸透镜成像规律',
  mode: 'guided',
  initial: [
    { typeId: 'lens', pos: { x: 0, y: 0 }, params: { f: 10 } },
    { typeId: 'candle', pos: { x: -20, y: 0 }, params: { h: 3 } },
    { typeId: 'screen', pos: { x: 20, y: 0 } },
    { typeId: 'ruler', pos: { x: -25, y: -6 }, params: { length: 50 } },
  ],
};

/** 取场景中的透镜 / 蜡烛 / 光屏 */
function findApparatus(scene: Scene) {
  const lens = scene.apparatuses.find((a) => a.typeId === 'lens');
  const candle = scene.apparatuses.find((a) => a.typeId === 'candle');
  const screen = scene.apparatuses.find((a) => a.typeId === 'screen');
  return { lens, candle, screen };
}

/** 计算当前成像结果（复用 optics），无透镜/蜡烛或物体在右侧时返回 null */
function imagingOf(scene: Scene): ImagingResult | null {
  const { lens, candle } = findApparatus(scene);
  if (!lens || !candle) return null;
  const input: LensOpticsInput = {
    opticalCenter: lens.pos,
    focalLength: lens.params.f,
    objectBase: candle.pos,
    objectTip: candleTip(candle),
    lensHalfHeight: 7,
  };
  if (input.objectBase.x >= input.opticalCenter.x) return null;
  return computeImaging(input);
}

/** 当前物距 u（无透镜/蜡烛返回 null） */
function currentU(scene: Scene): number | null {
  const { lens, candle } = findApparatus(scene);
  if (!lens || !candle) return null;
  return lens.pos.x - candle.pos.x;
}

// ============================================================
// 探究模式：分步引导
// ============================================================

export interface GuidedStep {
  title: string;
  goal: string;
  hint: string;
  /** 检测当前场景是否满足本步骤完成条件 */
  check: (scene: Scene) => { done: boolean; feedback: string };
}

export const lensGuidedSteps: GuidedStep[] = [
  {
    title: '认识光具座',
    goal: '观察场景中的凸透镜、蜡烛、光屏，认识焦点 F 与 2F 标记。',
    hint: '透镜两侧的 F、2F 标记是焦距和一倍焦距位置。',
    check: (scene) => {
      const { lens, candle, screen } = findApparatus(scene);
      if (lens && candle && screen) {
        return { done: true, feedback: '器材齐全，进入下一步吧！' };
      }
      return { done: false, feedback: '请先摆放好透镜、蜡烛和光屏。' };
    },
  },
  {
    title: '物距 u > 2f',
    goal: '把蜡烛拖到 2 倍焦距以外（u > 2f），观察像的特点。',
    hint: '蜡烛到透镜的距离大于 20cm（2 倍焦距）。',
    check: (scene) => {
      const u = currentU(scene);
      const { lens } = findApparatus(scene);
      if (u == null || !lens) return { done: false, feedback: '缺少透镜或蜡烛。' };
      const f = lens.params.f;
      if (u > 2 * f + 0.5) {
        return { done: true, feedback: `u=${u.toFixed(1)}cm > 2f，成倒立缩小的实像。` };
      }
      return { done: false, feedback: `当前 u=${u.toFixed(1)}cm，请拖到 ${(2 * f + 0.5).toFixed(1)}cm 以外。` };
    },
  },
  {
    title: '物距 u = 2f',
    goal: '把蜡烛拖到 2 倍焦距处（u ≈ 2f），观察像的特点。',
    hint: '蜡烛到透镜的距离约 20cm（正好 2 倍焦距）。',
    check: (scene) => {
      const u = currentU(scene);
      const { lens } = findApparatus(scene);
      if (u == null || !lens) return { done: false, feedback: '缺少透镜或蜡烛。' };
      const f = lens.params.f;
      if (Math.abs(u - 2 * f) < 0.5) {
        return { done: true, feedback: 'u = 2f，成倒立等大的实像。' };
      }
      return { done: false, feedback: `当前 u=${u.toFixed(1)}cm，请拖到约 ${(2 * f).toFixed(1)}cm。` };
    },
  },
  {
    title: '物距 f < u < 2f',
    goal: '把蜡烛拖到 1~2 倍焦距之间，观察像的特点。',
    hint: '蜡烛到透镜的距离在 10~20cm 之间。',
    check: (scene) => {
      const u = currentU(scene);
      const { lens } = findApparatus(scene);
      if (u == null || !lens) return { done: false, feedback: '缺少透镜或蜡烛。' };
      const f = lens.params.f;
      if (u > f + 0.5 && u < 2 * f - 0.5) {
        return { done: true, feedback: `u=${u.toFixed(1)}cm，成倒立放大的实像。` };
      }
      return { done: false, feedback: `当前 u=${u.toFixed(1)}cm，请拖到 ${(f + 0.5).toFixed(1)}~${(2 * f - 0.5).toFixed(1)}cm 之间。` };
    },
  },
  {
    title: '物距 u < f',
    goal: '把蜡烛拖到 1 倍焦距以内，观察虚像。',
    hint: '蜡烛到透镜的距离小于 10cm，此时光屏上无法承接像，要从透镜另一侧看虚像。',
    check: (scene) => {
      const u = currentU(scene);
      const { lens } = findApparatus(scene);
      if (u == null || !lens) return { done: false, feedback: '缺少透镜或蜡烛。' };
      const f = lens.params.f;
      if (u > 0 && u < f - 0.5) {
        return { done: true, feedback: `u=${u.toFixed(1)}cm < f，成正立放大的虚像（放大镜原理）。` };
      }
      return { done: false, feedback: `当前 u=${u.toFixed(1)}cm，请拖到 ${(f - 0.5).toFixed(1)}cm 以内。` };
    },
  },
  {
    title: '总结规律',
    goal: '回顾五个区间的成像规律，完成本次探究。',
    hint: '你已经掌握了凸透镜成像的全部规律！',
    check: () => ({ done: true, feedback: '探究完成！可以退出或重复练习。' }),
  },
];

// ============================================================
// 考试模式：题目 + 自动评分
// ============================================================

export interface ExamQuestion {
  type: 'choice' | 'operate';
  text: string;
  /** 选择题选项（仅 choice） */
  options?: string[];
  /** 选择题正确答案（仅 choice，填选项文字） */
  answer?: string;
  /** 操作题检测（仅 operate） */
  check?: (scene: Scene) => { correct: boolean; feedback: string };
}

export const lensExamQuestions: ExamQuestion[] = [
  {
    type: 'operate',
    text: '把蜡烛拖到 2 倍焦距以外，观察光屏上的像，它的性质是？',
    check: (scene) => {
      const res = imagingOf(scene);
      if (!res) return { correct: false, feedback: '请先摆好透镜和蜡烛。' };
      const { lens } = findApparatus(scene);
      if (!lens) return { correct: false, feedback: '缺少透镜。' };
      const u = res.u;
      const f = lens.params.f;
      if (u > 2 * f) {
        return { correct: true, feedback: '正确！u > 2f 成倒立缩小的实像。' };
      }
      return { correct: false, feedback: `当前 u=${u.toFixed(1)}cm，还没到 2f(${(2*f).toFixed(1)}cm) 以外。` };
    },
  },
  {
    type: 'choice',
    text: '物体放在 1 倍焦距以内（u < f），成什么像？',
    options: ['倒立缩小的实像', '倒立放大的实像', '正立放大的虚像', '不成像'],
    answer: '正立放大的虚像',
  },
  {
    type: 'choice',
    text: '物体放在 2 倍焦距处（u = 2f），成什么像？',
    options: ['倒立等大的实像', '倒立放大的实像', '正立缩小的虚像', '不成像'],
    answer: '倒立等大的实像',
  },
  {
    type: 'operate',
    text: '把蜡烛拖到 1 倍焦距以内，此时光屏上能承接到像吗？',
    check: (scene) => {
      const res = imagingOf(scene);
      if (!res) return { correct: false, feedback: '请先摆好透镜和蜡烛。' };
      if (res.kind === 'virtual') {
        return { correct: true, feedback: '正确！u < f 成虚像，光屏无法承接。' };
      }
      if (res.kind === 'none') {
        return { correct: false, feedback: '当前 u≈f，不成像，请继续往透镜方向拖。' };
      }
      return { correct: false, feedback: `当前是实像（u=${res.u.toFixed(1)}cm），请拖到 1 倍焦距以内。` };
    },
  },
];
