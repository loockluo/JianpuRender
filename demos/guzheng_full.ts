import { excerpts, Excerpt, Study } from './guzheng_excerpts';
import { part1 } from './full_001_064';
import { part2 } from './full_065_133';
import { part3 } from './full_134_216';

function assembleScore(): Excerpt {
  const full = new Study('战台风');
  part1(full);
  part2(full);
  part3(full);

  // 这些已校对的连续段落与摘录共用同一份事件及跨小节锚点。
  const reused = [34, 134, 163, 178];
  for (const first of reused) {
    const { score } = excerpts.find((entry) => entry.score.measures[0].number === first)!;
    for (const measure of score.measures) {
      full.score.measures.push({ ...measure, systemBreak: false, pageBreak: false });
    }
    for (const mark of score.marks) {
      // 单独展示时第一小节的楔线从页边开始，整谱已从前一小节录入。
      if (
        (first === 134 || first === 163) &&
        mark.kind === 'hairpin' &&
        'measure' in mark.from &&
        mark.from.measure === 'm' + first
      )
        continue;
      full.add({ ...mark, id: 'section-' + first + '-' + mark.id });
    }
  }
  full.score.measures.sort((a, b) => a.number - b.number);
  if (full.score.measures.length !== 216 || full.score.measures.some((m, i) => m.number !== i + 1)) {
    throw new Error('《战台风》整谱小节缺失或重复');
  }
  return {
    label: '全部',
    description: '全曲 216 小节，双手合谱，每行 6 个等宽小节，共 36 行。',
    score: full.score,
    measuresPerSystem: 6
  };
}

export const completeScore = assembleScore();
