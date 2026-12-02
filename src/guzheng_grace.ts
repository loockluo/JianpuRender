import { GuzhengPitch } from './guzheng_score';

/** 以主音字号为单位，从主音向左排列装饰音；上下八度点共用数字的中心线。 */
export function graceGeometry(pitches: GuzhengPitch[]) {
  const centers = new Array<number>(pitches.length);
  const right = -0.32;
  let left = right;
  for (let i = pitches.length - 1; i >= 0; i--) {
    const p = pitches[i];
    const half = p.enclosure ? 0.40 : 0.18;
    const rightExtent = p.stringNumber === undefined ? half : 1.4;
    centers[i] = left - rightExtent;
    left = centers[i] - (p.accidental ? 0.64 : half);
    if (i > 0) left -= 0.06;
  }
  return { centers, left, right };
}
