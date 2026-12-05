// 器材注册表：把「器材描述符」与「工厂函数」关联起来。
// 加新器材 = 在这里注册一条，器材库抽屉自动出现该项。

import type { ApparatusDescriptor, IApparatus, Vec2 } from '../types';
import { TestBlock } from './testBlock';
import { Lens } from './lens';
import { Candle } from './candle';
import { Screen } from './screen';
import { Ruler } from './ruler';
import { Prism } from './prism';

/** 器材工厂：给定位置与参数，创建一个器材实例 */
type Factory = (pos: Vec2, params?: Record<string, number>) => IApparatus;

interface RegistryEntry {
  descriptor: ApparatusDescriptor;
  factory: Factory;
}

const registry = new Map<string, RegistryEntry>();

/** 注册一个器材类型 */
export function registerApparatus(
  descriptor: ApparatusDescriptor,
  factory: Factory,
): void {
  registry.set(descriptor.typeId, { descriptor, factory });
}

/** 列出所有已注册器材的描述符（供抽屉展示） */
export function listApparatus(): ApparatusDescriptor[] {
  return [...registry.values()].map((e) => e.descriptor);
}

/** 按类型创建器材实例 */
export function createApparatus(
  typeId: string,
  pos: Vec2,
  params?: Record<string, number>,
): IApparatus | null {
  const entry = registry.get(typeId);
  if (!entry) return null;
  return entry.factory(pos, params);
}

// ---- 内置器材注册 ----

registerApparatus(
  {
    typeId: 'testBlock',
    name: '测试方块',
    icon: '▣',
    desc: '用于验证拖拽与增删的临时器材',
  },
  (pos) => new TestBlock(pos),
);

registerApparatus(
  {
    typeId: 'lens',
    name: '凸透镜',
    icon: '🔍',
    desc: '双凸透镜，可调焦距，与蜡烛配合成像',
  },
  (pos, params) => {
    const l = new Lens(pos);
    if (params?.f) l.params.f = params.f;
    return l;
  },
);

registerApparatus(
  {
    typeId: 'candle',
    name: '蜡烛（物体）',
    icon: '🕯',
    desc: '发光物体，拖动改变物距，自动对齐透镜光轴',
  },
  (pos, params) => {
    const c = new Candle(pos);
    if (params?.h) c.params.h = params.h;
    return c;
  },
);

registerApparatus(
  {
    typeId: 'screen',
    name: '光屏',
    icon: '▯',
    desc: '承接实像，可拖动到像距处',
  },
  (pos) => new Screen(pos),
);

registerApparatus(
  {
    typeId: 'ruler',
    name: '刻度尺',
    icon: '📏',
    desc: '水平标尺，标出光具座刻度（cm）',
  },
  (pos) => new Ruler(pos),
);

registerApparatus(
  {
    typeId: 'prism',
    name: '三棱镜',
    icon: '△',
    desc: '白光经两次折射色散成彩虹',
  },
  (pos) => new Prism(pos),
);
