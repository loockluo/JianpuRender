import { graceGeometry } from './guzheng_grace';
import { GuzhengEvent, GuzhengGlyph, GuzhengPitch, GuzhengScore } from './guzheng_score';
import {
  PITCH_LABEL_SCALE,
  tuningColumns,
  chordOffsets,
  GuzhengLayoutOptions,
  GuzhengSystem,
  layoutGuzhengScore,
  MarkSegment,
  PlacedEvent,
  PlacedMeasure
} from './guzheng_layout';
import { drawArpeggio, drawGlyph, drawStepLine, inkPath, inkText, svgElement } from './guzheng_glyphs';

const glyphShape: Partial<Record<GuzhengGlyph, string>> = {
  tuo: 'corner',
  pi: 'reverseCorner',
  mo: 'slash',
  tiao: 'backslash',
  gou: 'arch',
  ti: 'reversedArch',
  da: 'hook',
  zhai: 'reverseHook',
  largeCuo: 'largeCuo',
  smallCuo: 'smallCuo',
  yaozhi: 'boxStroke',
  vibrato: 'wave',
  rou: 'doubleArch',
  press: 'v',
  slideUp: 'up',
  slideDown: 'down',
  harmonic: 'harmonic',
  damp: 'cross',
  accent: 'accent',
  fermata: 'fermata'
};

function numeral(parent: SVGElement, value: string, x: number, y: number, h: number) {
  const t = inkText(parent, value, x, y + h * 0.34, h);
  t.setAttribute('font-family', 'Georgia, "Times New Roman", serif');
  t.setAttribute('font-weight', 'bold');
  return t;
}

function pitch(parent: SVGElement, p: GuzhengPitch, x: number, y: number, h: number, beams = 0) {
  const octave = p.octave || 0;
  // 底本将数字和八度点一起圈住。保持圈的锚点，居中缩放圈内内容。
  if (p.enclosure === 'circle') {
    const radius = h * 0.53;
    svgElement(
      'ellipse',
      { cx: x, cy: y, rx: radius, ry: radius, fill: 'none', stroke: 'currentColor', 'stroke-width': h * 0.052 },
      parent
    );
    const dotsHeight = octave ? 0.65 + (Math.abs(octave) - 1) * 0.22 : 0;
    const upper = octave > 0 ? dotsHeight : 0.4;
    const lower = octave < 0 ? dotsHeight : 0.4;
    h *= Math.min(0.9, 0.85 / (upper + lower));
    y += (h * (upper - lower)) / 2;
    beams = 0;
  }
  const digit = numeral(parent, String(p.degree), x, y, h);
  if (p.enclosure === 'circle') {
    digit.setAttribute('font-family', 'Verdana, Arial, sans-serif');
    digit.setAttribute('font-weight', '600');
    digit.setAttribute('data-circled-digit', String(p.degree));
  }
  if (p.accidental)
    inkText(parent, { '#': '♯', b: '♭', natural: '♮' }[p.accidental], x - 0.42 * h, y, h * 0.7, 'end');
  if (p.enclosure === 'parentheses') {
    inkText(parent, '(', x - h * 0.44, y + h * 0.28, h * 0.85);
    inkText(parent, ')', x + h * 0.44, y + h * 0.28, h * 0.85);
  }
  if (p.stringNumber !== undefined) {
    inkText(parent, p.stringNumber + '弦', x + h * 0.64, y + h * 0.15, h * 0.44, 'start');
  }
  for (let i = 0; i < Math.abs(octave); i++) {
    const distance = h * (0.58 + i * 0.22 + (octave < 0 ? 0.17 * beams : 0));
    svgElement('circle', { cx: x, cy: y + Math.sign(octave) * -distance, r: h * 0.065 }, parent);
  }
}

function beamCount(event: GuzhengEvent) {
  if (event.beams !== undefined) return event.beams;
  // Written tuplets can override their printed value explicitly.
  const base = event.duration / (2 - Math.pow(0.5, event.dots || 0));
  return Math.max(0, Math.min(4, Math.floor(-Math.log2(base) + 1e-8)));
}

function drawEvent(
  parent: SVGElement,
  placed: PlacedEvent,
  measure: PlacedMeasure,
  h: number,
  groupBeams: number
) {
  const { event, x, y } = placed;
  const g = svgElement(
    'g',
    { 'data-event-id': event.id, 'data-voice': event.voice, 'data-event-kind': event.kind },
    parent
  );
  const levels =
    event.beams !== undefined ? Math.max(groupBeams, event.beams) : groupBeams || beamCount(event);
  if (event.kind === 'note') {
    const offsets = chordOffsets(event, h);
    event.pitches!.forEach((p, i) => pitch(g, p, x, y + offsets[i], h, i === 0 ? levels : 0));
  } else {
    numeral(g, event.kind === 'rest' ? '0' : '–', x, y, h);
  }
  const grace = event.grace || [];
  if (grace.length) {
    const levels = event.graceBeams === undefined ? 1 : event.graceBeams;
    const geometry = graceGeometry(grace);
    const graceY = y - h * (0.66 + Math.max(0, levels - 1) * 0.1);
    const group = svgElement('g', { 'data-role': 'grace-notes' }, g);
    grace.forEach((p, i) => pitch(group, p, x + h * geometry.centers[i], graceY, h * 0.64, levels));
    const left = x + geometry.left * h,
      right = x + geometry.right * h;
    for (let i = 0; i < levels; i++) {
      const lineY = graceY + h * (0.32 + i * 0.085);
      inkPath(group, `M ${left} ${lineY} H ${right}`, h * 0.048);
    }
    const hook = grace.length === 1 ? x + h * geometry.centers[0] : (left + right) / 2;
    const hookY = graceY + h * (0.37 + Math.max(0, levels - 1) * 0.085);
    inkPath(group, `M ${hook} ${hookY} q 0 ${h * 0.16} ${h * 0.2} ${h * 0.16}`, h * 0.048);
  }
  if (event.dots) {
    const rows = event.kind === 'note' ? chordOffsets(event, h) : [0];
    rows.forEach((offset) => {
      for (let i = 0; i < event.dots!; i++) {
        svgElement('circle', { cx: x + h * (0.44 + 0.2 * i), cy: y + offset + h * 0.12, r: h * 0.069 }, g);
      }
    });
  }
  for (let i = groupBeams; i < levels; i++) {
    const yy = y + h * (0.51 + i * 0.17);
    inkPath(g, `M ${x - h * 0.29} ${yy} h ${h * 0.58}`, h * 0.065);
  }
  // Each whole extra beat of an undotted long event has a sustain dash.
  const beats = Math.floor(event.duration / (2 - Math.pow(0.5, event.dots || 0)) + 1e-8);
  if (event.kind !== 'dash') {
    for (let beat = 1; beat < beats; beat++) {
      numeral(g, '–', measure.xAt(event.at + beat), y, h);
    }
  }
}

function bar(
  parent: SVGElement,
  x: number,
  y: number,
  h: number,
  type: 'single' | 'start' | 'end' | 'final'
) {
  const top = y - h * 0.78,
    bottom = y + h * 0.78;
  const line = (xx: number, w: number) => inkPath(parent, `M ${xx} ${top} V ${bottom}`, w);
  if (type === 'single') {
    line(x, 1);
    return;
  }
  const sign = type === 'start' ? 1 : -1;
  line(x, 3);
  line(x + sign * 4, 1);
  if (type !== 'final')
    [-0.21, 0.21].forEach((offset) =>
      svgElement('circle', { cx: x + sign * 8, cy: y + offset * h, r: 1.5 }, parent)
    );
}

function drawMeter(parent: SVGElement, measure: PlacedMeasure, x: number, y: number, h: number) {
  const meter = measure.measure.meter;
  if (!meter) return;
  if (meter === 'free') {
    inkText(parent, '艹', x, y + h * 0.3, h * 0.8);
    return;
  }
  numeral(parent, String(meter[0]), x, y - h * 0.42, h * 0.78);
  numeral(parent, String(meter[1]), x, y + h * 0.48, h * 0.78);
  inkPath(parent, `M ${x - h * 0.3} ${y} h ${h * 0.6}`);
}

function waveLine(parent: SVGElement, x1: number, y1: number, x2: number, y2: number, h: number) {
  const dx = x2 - x1,
    dy = y2 - y1,
    length = Math.hypot(dx, dy);
  if (!length) return;
  const g = svgElement(
    'g',
    { transform: `translate(${x1} ${y1}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})` },
    parent
  );
  const count = Math.max(2, Math.round(length / (h * 0.24))),
    step = length / count;
  let d = 'M 0 0';
  for (let i = 0; i < count; i++) d += ` q ${step / 2} ${(i % 2 ? 1 : -1) * h * 0.15} ${step} 0`;
  inkPath(g, d);
}

function drawMark(parent: SVGElement, seg: MarkSegment, h: number, eventMap: Map<string, PlacedEvent>) {
  const { mark, x1, x2, y, first, last, t1, t2 } = seg;
  const g = svgElement(
    'g',
    {
      'data-mark-id': mark.id,
      'data-mark-kind': mark.kind,
      'data-segment': first ? (last ? 'whole' : 'first') : last ? 'last' : 'middle'
    },
    parent
  );
  if (mark.hand) g.setAttribute('data-hand', mark.hand);
  const width = x2 - x1;
  switch (mark.kind) {
    case 'glyph':
      drawGlyph(g, glyphShape[mark.glyph] || mark.glyph, x1, y, h / 17);
      break;
    case 'text': {
      const label = inkText(g, mark.text, x1, y + h * 0.24, h * 0.78, 'start');
      if (/^(p{1,4}|f{1,4}|m[pf]|s?fz|rit\.)$/.test(mark.text)) label.setAttribute('font-style', 'italic');
      break;
    }
    case 'pitchLabel':
      pitch(g, mark.pitch, x1, y, seg.labelHeight ?? h * PITCH_LABEL_SCALE);
      break;
    case 'arpeggio': {
      const ev = 'event' in mark.from ? eventMap.get(mark.from.event) : undefined;
      const offsets = ev ? chordOffsets(ev.event, h) : [0];
      const bottom = ev ? ev.y : y,
        top = bottom + Math.min(...offsets);
      drawArpeggio(g, x1 - h * 0.57, top - h * 0.42, bottom + h * 0.42);
      break;
    }
    case 'beam':
      for (let i = 0; i < mark.levels; i++)
        inkPath(
          g,
          `M ${x1 - (first ? h * 0.28 : 0)} ${y + i * h * 0.17} H ${x2 + (last ? h * 0.28 : 0)}`,
          h * 0.065
        );
      break;
    case 'tuplet': {
      const rise = h * 0.28;
      inkPath(
        g,
        `M ${x1} ${y + (first ? rise : 0)} Q ${x1 + Math.min(6, width / 4)} ${y} ${x1 + Math.min(9, width / 3)} ${y} H ${x2 - Math.min(9, width / 3)} Q ${x2} ${y} ${x2} ${y + (last ? rise : 0)}`
      );
      if (first) {
        const label = inkText(g, String(mark.count), (x1 + x2) / 2, y + h * 0.17, h * 0.66);
        label.setAttribute('font-style', 'italic');
        label.setAttribute('paint-order', 'stroke');
        label.setAttribute('stroke', 'white');
        label.setAttribute('stroke-width', '3');
      }
      break;
    }
    case 'slur':
    case 'tie': {
      const sign = mark.side === 'below' ? -1 : 1;
      const sag = h * 0.5 * sign;
      inkPath(
        g,
        `M ${x1} ${y + (first ? sag : 0)} Q ${(x1 + x2) / 2} ${y - sag * 0.65} ${x2} ${y + (last ? sag : 0)}`
      );
      break;
    }
    case 'ending':
      inkPath(
        g,
        `M ${x1} ${y + (first ? h * 0.68 : 0)} V ${y} H ${x2} v ${last && mark.closed !== false ? h * 0.68 : 0}`
      );
      if (first) inkText(g, mark.label, x1 + 3, y + h * 0.56, h * 0.55, 'start');
      break;
    case 'dashed': {
      let start = x1;
      if (mark.systemGlyph && width >= h) {
        drawGlyph(g, glyphShape[mark.systemGlyph] || mark.systemGlyph, x1 + h * 0.27, y, h / 17);
        start += h * 0.65;
      }
      inkPath(g, `M ${start} ${y} H ${x2}`).setAttribute('stroke-dasharray', '4 3');
      break;
    }
    case 'wave':
      waveLine(g, x1, y, x2, y, h);
      break;
    case 'hairpin': {
      const a = h * 0.27 * (mark.direction === 'crescendo' ? t1 : 1 - t1);
      const b = h * 0.27 * (mark.direction === 'crescendo' ? t2 : 1 - t2);
      inkPath(g, `M ${x1} ${y - a} L ${x2} ${y - b} M ${x1} ${y + a} L ${x2} ${y + b}`);
      break;
    }
    case 'fingerBox': {
      const boxWidth = Math.max(h * 0.72, width);
      svgElement(
        'rect',
        {
          x: x1 - h * 0.3,
          y: y - h * 0.43,
          width: boxWidth + h * 0.6,
          height: h * 0.86,
          stroke: 'currentColor',
          fill: 'none'
        },
        g
      );
      mark.glyphs.forEach((symbol, i) => {
        const t = (i + 0.5) / mark.glyphs.length;
        if (t >= t1 && (t < t2 || (last && t === t2)))
          drawGlyph(g, glyphShape[symbol] || symbol, x1 + ((t - t1) / (t2 - t1 || 1)) * boxWidth, y, h / 20);
      });
      break;
    }
    case 'diagram': {
      const px = (t: number) => x1 + ((t - t1) / (t2 - t1 || 1)) * width;
      // 实际音符作为图形终点时，它自身绘制数字、减时线和线下八度点。
      const landing = 'event' in mark.to && mark.to.edge !== 'end' ? eventMap.get(mark.to.event) : undefined;
      const member = 'event' in mark.to ? mark.to.pitchIndex || 0 : 0;
      const target = landing?.event.pitches?.[member];
      for (let i = 0; i < mark.points.length; i++) {
        const p = mark.points[i],
          prev = mark.points[i - 1];
        if (prev && p.join && p.join !== 'none' && p.x > prev.x && p.x > t1 && prev.x < t2) {
          const a = Math.max(prev.x, t1),
            b = Math.min(p.x, t2);
          const py = (t: number) => y + h * (prev.y + ((p.y - prev.y) * (t - prev.x)) / (p.x - prev.x));
          let ax = px(a),
            ay = py(a),
            bx = px(b),
            by = py(b);
          const dx = bx - ax,
            dy = by - ay,
            len = Math.hypot(dx, dy);
          if (len > h * 0.93) {
            const pad = p.join === 'stairs'
              ? Math.min(0.39, Math.max(h * 0.85 / len, 0.12))
              : h * 0.44 / len;
            if (a === prev.x) {
              ax += dx * pad;
              ay += dy * pad;
            }
            if (b === p.x) {
              bx -= dx * pad;
              by -= dy * pad;
            }
            if (p.join === 'wave') waveLine(g, ax, ay, bx, by, h);
            else drawStepLine(g, ax, ay, bx, by, h);
          }
        }
        if (p.x >= t1 && (p.x < t2 || (last && p.x === t2))) {
          const sharedEnd =
            last && p.x === 1 && landing && target &&
            Math.abs(y + h * p.y - landing.y - chordOffsets(landing.event, h)[member]) < 0.01 &&
            target.degree === p.pitch.degree &&
            (target.octave || 0) === (p.pitch.octave || 0) &&
            target.accidental === p.pitch.accidental &&
            target.enclosure === p.pitch.enclosure;
          if (!sharedEnd) pitch(g, p.pitch, px(p.x), y + h * p.y, h);
          if (p.label)
            pitch(g, p.label, px(p.x), y + h * (p.y - 1.12 - Math.max(0, p.pitch.octave || 0) * 0.2), h * PITCH_LABEL_SCALE);
        }
      }
      break;
    }
  }
}

function renderSystem(
  parent: SVGElement,
  system: GuzhengSystem,
  score: GuzhengScore,
  h: number,
  voicesByEvent: Map<string, string>
) {
  const group = svgElement('g', { 'data-system': system.index, 'data-page': system.page }, parent);
  const left = system.left,
    top = system.baselines[score.staves[0].id] - h * 0.8;
  const bottom = system.baselines[score.staves[score.staves.length - 1].id] + h * 0.8;
  const eventMap = new Map<string, PlacedEvent>();
  if (score.staves.length > 1) inkPath(group, `M ${left + 2} ${top - 3} l -5 3 V ${bottom} l 5 3`, 2.4);
  score.staves.forEach((staff) => {
    if (staff.label)
      inkText(group, staff.label, left - h * 0.42, system.baselines[staff.id] + h * 0.25, h * 0.56, 'end');
  });
  const label = svgElement('g', { 'data-measure-number': system.measures[0].measure.number }, group);
  const value = String(system.measures[0].measure.number),
    bw = h * (0.65 * value.length + 0.62);
  svgElement(
    'rect',
    { x: left, y: system.top + 1, width: bw, height: h * 1.35, stroke: 'currentColor', fill: 'none' },
    label
  );
  const number = inkText(label, value, left + bw / 2, system.top + 1 + h * 1.03, h);
  number.setAttribute('font-family', 'Arial, sans-serif');
  number.setAttribute('font-weight', '600');
  system.measures.forEach((measure, mi) => {
    const mg = svgElement('g', { 'data-measure-id': measure.measure.id, 'data-x': measure.x, 'data-width': measure.width }, group);
    score.staves.forEach((staff) => {
      const y = system.baselines[staff.id],
        m = measure.measure;
      if (m.repeatStart) bar(mg, measure.x, y, h, 'start');
      if (m.repeatEnd || m.final || !(system.measures[mi + 1] && system.measures[mi + 1].measure.repeatStart))
        bar(mg, measure.x + measure.width, y, h, m.repeatEnd ? 'end' : m.final ? 'final' : 'single');
      drawMeter(mg, measure, measure.x + measure.noteHeight * (m.repeatStart ? 1.18 : 0.63), y, measure.noteHeight);
    });
    measure.events.forEach((ev) => {
      eventMap.set(ev.event.id, ev);
      const beams = system.segments.reduce((max, seg) => {
        if (
          seg.mark.kind !== 'beam' ||
          seg.staff !== ev.staff ||
          ev.x < seg.x1 - 0.01 ||
          ev.x > seg.x2 + 0.01
        )
          return max;
        if ('event' in seg.mark.from) {
          if (ev.event.voice !== voicesByEvent.get(seg.mark.from.event)) return max;
        }
        return Math.max(max, seg.mark.levels);
      }, 0);
      drawEvent(mg, ev, measure, measure.noteHeight, beams);
    });
  });
  system.segments.forEach((s) => drawMark(group, s, s.noteHeight, eventMap));
}

/** 将完整古筝总谱渲染为独立、可导出的 SVG。 */
export function renderGuzhengScore(
  score: GuzhengScore,
  width: number | GuzhengLayoutOptions = 1000
): SVGSVGElement {
  const layout = layoutGuzhengScore(score, typeof width === 'number' ? { width } : width);
  const svg = svgElement('svg', {
    width: layout.width,
    height: layout.height,
    viewBox: `0 0 ${layout.width} ${layout.height}`,
    role: 'img',
    'aria-label': score.title || '古筝谱',
    color: '#202020',
    fill: 'currentColor',
    'font-family': 'serif'
  });
  const h = layout.noteHeight;
  if (score.title) inkText(svg, score.title, layout.width / 2, h * 1.55, h * 1.35);
  if (score.composer) inkText(svg, score.composer, layout.width - h * 1.5, h * 2.9, h * 0.73, 'end');
  if (score.key)
    inkText(
      svg,
      score.key.includes('=') ? score.key : '1 = ' + score.key,
      h * 1.5,
      h * 2.9,
      h * 0.78,
      'start'
    );
  if (score.tuning && score.tuning.length) {
    const cols = tuningColumns(layout.width, h);
    const tuning = svgElement('g', { 'data-role': 'tuning' }, svg);
    const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    score.tuning.forEach(({ number, openPitch }, i) => {
      const tuned = names[openPitch % 12] + (Math.floor(openPitch / 12) - 1);
      inkText(
        tuning,
        number + '弦 ' + tuned,
        h * (1.5 + (i % cols) * 6),
        h * (4 + Math.floor(i / cols)),
        h * 0.65,
        'start'
      );
    });
  }
  const voicesByEvent = new Map<string, string>();
  score.measures.forEach((m) => m.events.forEach((e) => voicesByEvent.set(e.id, e.voice)));
  layout.systems.forEach((system) => renderSystem(svg, system, score, system.noteHeight, voicesByEvent));
  return svg;
}
