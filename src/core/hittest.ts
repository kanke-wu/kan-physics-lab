// 命中检测辅助：把世界坐标点变换到器材的「局部坐标系」。
// 器材在世界空间中绕锚点 pos 旋转 angle 度（世界坐标 y 向上，逆时针为正）、缩放 size 倍。
// 本函数做逆变换（逆旋转 + 逆缩放 + 平移），使调用方可以用「原始尺寸」判断命中，
// 这样器材放大/旋转后仍能正确点中。
import type { Vec2 } from '../types';

export function toLocal(pos: Vec2, angle: number, size: number, p: Vec2): Vec2 {
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = (p.x - pos.x) / size;
  const dy = (p.y - pos.y) / size;
  // 逆时针旋转 -angle（即顺时针 angle）
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos,
  };
}
