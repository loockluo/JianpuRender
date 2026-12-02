// 古筝谱采用独立 SVG 图元，导出时无需音乐符号字体。
import { SVGNS } from './svg_tools';

export function svgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: { [key: string]: string | number } = {},
  parent?: SVGElement
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVGNS, tag);
  Object.keys(attributes).forEach((name) => element.setAttribute(name, String(attributes[name])));
  if (parent) parent.appendChild(element);
  return element;
}

export function inkPath(parent: SVGElement, d: string, width = 1.25): SVGPathElement {
  return svgElement(
    'path',
    {
      d,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': width,
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round'
    },
    parent
  );
}

export function inkText(
  parent: SVGElement,
  value: string,
  x: number,
  y: number,
  size: number,
  anchor: 'middle' | 'start' | 'end' = 'middle'
): SVGTextElement {
  const text = svgElement('text', { x, y, 'text-anchor': anchor, 'font-size': size }, parent);
  text.textContent = value;
  return text;
}

// 字形坐标基于中心为 (0,0) 的 12×12 方框。谱本特有的组合按图形名录入。
const strokes: Record<string, string> = {
  horizontal: 'M -4 2 H 4',
  corner: 'M -4 -3 V 2 H 4',
  reverseCorner: 'M -4 -2 H 4 V 3',
  slash: 'M -3 -3 L 3 3',
  backslash: 'M -3 3 L 3 -3',
  arch: 'M -5 2 Q 0 -5 5 2',
  reversedArch: 'M -5 -2 Q 0 5 5 -2',
  hook: 'M -4 2 Q 1 -4 4 -2 L 4 2',
  reverseHook: 'M -4 -2 Q 1 4 4 2 L 4 -2',
  cross: 'M -4 -4 L 4 4 M 4 -4 L -4 4',
  doubleArch: 'M -5 -1 Q 0 -7 5 -1 M -5 3 Q 0 -3 5 3',
  tripleArch: 'M -5 -3 Q 0 -9 5 -3 M -5 0 Q 0 -6 5 0 M -5 3 Q 0 -3 5 3',
  // 第65、100小节指法框第一格的双弧与横折；第98–99小节的括号横线。
  archedCorner: 'M -5 -2 Q 0 -7 5 -2 M -5 0 Q 0 -5 5 0 M -5 2 H 4 V 5',
  barredParentheses: 'M -3 -4 Q -6 0 -3 4 M 3 -4 Q 6 0 3 4 M -6 0 H 6',
  // 底本第 36 小节：两条平行横线，左竖向上出头，右竖向下出头。
  boxStroke: 'M -5.8 -3.9 V 1.6 H 5.8 M -5.8 -1.6 H 5.8 V 3.9',
  wave: 'M -6 1 Q -4 -4 -2 0 T 2 0 T 6 0',
  up: 'M -4 4 Q 2 3 3 -4 M 0 -2 L 3 -5 L 5 -2',
  down: 'M -4 -4 Q 2 -3 3 4 M 0 2 L 3 5 L 5 2',
  accent: 'M -4 -3 L 4 0 L -4 3',
  fermata: 'M -6 1 Q 0 -10 6 1',
  v: 'M -4 -3 L 0 4 L 4 -3',
  harmonic: 'M 0 -4 a4 4 0 1 0 .01 0',
  smallCuo: 'M -5 -2 L 0 3 L 5 -2',
  largeCuo: 'M -5 2 Q 0 -6 5 2 M -5 2 L 0 5 L 5 2'
};

export function drawGlyph(parent: SVGElement, glyph: string, x: number, y: number, scale = 1): SVGGElement {
  const g = svgElement(
    'g',
    { 'data-glyph': glyph, transform: `translate(${x} ${y}) scale(${scale})` },
    parent
  );
  if (strokes[glyph]) {
    inkPath(g, strokes[glyph]);
    if (glyph === 'fermata') svgElement('circle', { cx: 0, cy: 0, r: 1.35 }, g);
  } else {
    inkText(g, glyph, 0, 4, 12);
  }
  return g;
}

export function drawStepLine(parent: SVGElement, x1: number, y1: number, x2: number, y2: number, h: number): void {
  // 折级的数量跟随跨度，笔画之间留出可见空隙。
  const dx = x2 - x1, dy = y2 - y1;
  const steps = Math.max(1, Math.round(Math.hypot(dx, dy) / (h * 0.8)));
  const stepX = dx / steps, stepY = dy / steps;
  const gap = 0.18;
  let d = '';
  for (let i = 0; i < steps; i++) {
    const x = x1 + i * stepX, y = y1 + i * stepY;
    d += `M ${x + stepX * gap / 2} ${y} H ${x + stepX / 2} V ${y + stepY} H ${x + stepX * (1 - gap / 2)} `;
  }
  inkPath(parent, d.trim(), h * 0.066).setAttribute('data-connector', 'stairs');
}

export function drawArpeggio(parent: SVGElement, x: number, top: number, bottom: number): void {
  const n = Math.max(2, Math.ceil((bottom - top) / 4));
  const unit = (bottom - top) / n;
  let d = `M ${x} ${top}`;
  for (let i = 0; i < n; i++) d += ` q ${i % 2 ? 3 : -3} ${unit / 2} 0 ${unit}`;
  inkPath(parent, d);
}
