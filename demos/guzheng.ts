import { renderGuzhengScore } from '../src/index';
import { excerpts } from './guzheng_excerpts';

import {originalRows} from './guzheng_original_rows';
import { completeScore } from './guzheng_full';

const scores = [completeScore, ...excerpts];
const select = document.getElementById('excerpt') as HTMLSelectElement;
const zoom = document.getElementById('zoom') as HTMLSelectElement;
const layout = document.getElementById('layout') as HTMLSelectElement;
const width = document.getElementById('width') as HTMLSelectElement;
const sheet = document.getElementById('sheet')!;
const description = document.getElementById('description')!;

scores.forEach((excerpt) => select.add(new Option(excerpt.label)));
function redraw(): void {
  const excerpt = scores[select.selectedIndex];
  const isOriginal = excerpt === completeScore && layout.value === 'original';
  document.getElementById('layout-label')!.hidden = excerpt !== completeScore;
  const svg = renderGuzhengScore(excerpt.score, {
    width: Number(width.value),
    noteHeight: excerpt.noteHeight,
    systemWidths: isOriginal ? originalRows : undefined,
    measuresPerSystem: isOriginal ? undefined : excerpt.measuresPerSystem
  });
  sheet.textContent = '';
  sheet.appendChild(svg);
  applyZoom();
  description.textContent = isOriginal ? '全曲 216 小节，按底本 48 行的换行位置和小节宽度排版。' : excerpt.description;
  document.getElementById('download')!.textContent =
    excerpt === completeScore ? '导出完整琴谱 SVG' : '导出当前谱例 SVG';
}
function applyZoom(): void {
  const svg = sheet.querySelector('svg');
  if (svg) sheet.style.setProperty('--score-width', svg.viewBox.baseVal.width * Number(zoom.value) + 'px');
}
zoom.addEventListener('change', applyZoom);
layout.addEventListener('change', redraw);
select.addEventListener('change', redraw);
width.addEventListener('change', redraw);
document.getElementById('download')!.addEventListener('click', () => {
  const content = new XMLSerializer().serializeToString(sheet.firstElementChild!);
  const url = URL.createObjectURL(new Blob([content], { type: 'image/svg+xml;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '战台风-' + scores[select.selectedIndex].label + '.svg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
redraw();
