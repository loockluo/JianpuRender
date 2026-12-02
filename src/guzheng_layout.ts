import { graceGeometry } from './guzheng_grace';
import {
  GuzhengAnchor,
  GuzhengEvent,
  GuzhengMark,
  GuzhengMeasure,
  GuzhengScore,
  validateGuzhengScore
} from './guzheng_score';

/** 音高小标相对主音的最大字号。 */
export const PITCH_LABEL_SCALE = 0.76;

export interface GuzhengLayoutOptions {
  width?: number;
  noteHeight?: number;
  pageHeight?: number;
  /** 固定列数，所有小节等宽，谱表和各行共享相同的列边界。 */
  measuresPerSystem?: number;
  /** 按书写顺序记录每行各小节的相对宽度。 */
  systemWidths?: number[][];
}
export interface PlacedEvent {
  event: GuzhengEvent;
  staff: string;
  x: number;
  y: number;
}
export interface PlacedMeasure {
  noteHeight: number;
  measure: GuzhengMeasure;
  x: number;
  width: number;
  events: PlacedEvent[];
  xAt(at: number): number;
}
export interface MarkSegment {
  labelHeight?: number;
  noteHeight: number;
  mark: GuzhengMark;
  staff: string;
  x1: number;
  x2: number;
  y: number;
  first: boolean;
  last: boolean;
  // Relative extent along the whole printed span (used for hairpin apertures).
  t1: number;
  t2: number;
}
export interface GuzhengSystem {
  noteHeight: number;
  index: number;
  page: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
  baselines: { [staff: string]: number };
  measures: PlacedMeasure[];
  segments: MarkSegment[];
}
export interface GuzhengLayout {
  width: number;
  height: number;
  noteHeight: number;
  systems: GuzhengSystem[];
}

export function chordOffsets(event: GuzhengEvent, h: number): number[] {
  const pitches = event.pitches || [];
  const offsets: number[] = [];
  pitches.forEach((pitch, i) => {
    if (!i) offsets.push(0);
    else {
      const dots = Math.max(0, pitches[i - 1].octave || 0) + Math.max(0, -(pitch.octave || 0));
      offsets.push(offsets[i - 1] - h * (1.35 + dots * 0.24));
    }
  });
  return offsets;
}

interface Column {
  at: number;
  left: number;
  right: number;
  x: number;
}
interface MeasureGrid {
  measure: GuzhengMeasure;
  width: number;
  columns: Column[];
}
interface LocalAnchor {
  measure: number;
  at: number;
  staff: string;
  pitchY: number;
}
interface RangeInfo {
  mark: GuzhengMark;
  start: LocalAnchor;
  end: LocalAnchor;
}

function defaultSide(mark: GuzhengMark): 'above' | 'below' {
  return mark.side || (mark.kind === 'hairpin' || mark.kind === 'beam' ? 'below' : 'above');
}
function graphemeWidth(text: string): number {
  return Array.from(text).reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 1 : 0.64), 0);
}
function isShortStroke(mark: GuzhengMark): boolean {
  return mark.kind === 'glyph' &&
    ['horizontal', 'corner', 'reverseCorner', 'slash', 'backslash', 'tuo', 'pi', 'mo', 'tiao'].includes(mark.glyph);
}
function symbolWidth(mark: GuzhengMark, h: number): number {
  if (isShortStroke(mark)) return h * 0.55;
  switch (mark.kind) {
    case 'text':
      return graphemeWidth(mark.text) * h * 0.88;
    case 'fingerBox':
      return h * (0.5 + mark.glyphs.length * 0.85);
    case 'ending':
      return h * (0.7 + graphemeWidth(mark.label));
    case 'diagram':
      return h * 2.2 * mark.points.length;
    case 'tuplet':
      return h * (1 + String(mark.count).length * 0.5);
    case 'pitchLabel':
      return h * 1.1;
    default:
      return h;
  }
}
function makeGrid(
  measure: GuzhengMeasure,
  h: number,
  ranges: RangeInfo[],
  index: number,
  compact = false
): MeasureGrid {
  const columns = new Map<number, Column>();
  function reserve(at: number, left: number, right: number): Column {
    const key = Math.round(at * 1e8) / 1e8;
    let col = columns.get(key);
    if (!col) {
      col = { at: key, left, right, x: 0 };
      columns.set(key, col);
    } else {
      col.left = Math.max(col.left, left);
      col.right = Math.max(col.right, right);
    }
    return col;
  }
  reserve(0, h * (compact ? 0.3 : 0.45), h * (compact ? 0.3 : 0.4));
  reserve(measure.duration, 0, 0);
  measure.events.forEach((e) => {
    const graceSpace = e.grace?.length ? -graceGeometry(e.grace).left : 0;
    const pitches = e.pitches || [];
    const decorated = pitches.some((p) => !!p.enclosure);
    const accidental = pitches.some((p) => !!p.accidental);
    reserve(
      e.restDisplayAt ?? e.at,
      h *
        (Math.max(compact ? 0.31 : 0.48, graceSpace + 0.08) +
          (decorated ? 0.4 : 0) +
          (accidental ? 0.45 : 0)),
      h *
        ((compact ? 0.32 : 0.5) +
          (e.dots || 0) * 0.32 +
          (decorated ? 0.4 : 0) +
          (pitches.some((p) => p.stringNumber !== undefined) ? 1.6 : 0))
    );
    if (e.duration >= 2) {
      for (let beat = 1; beat < e.duration - 1e-8; beat++) reserve(e.at + beat, h * 0.4, h * 0.4);
    }
  });
  ranges.forEach((r) => {
    if (r.mark.kind === 'pitchLabel') return; // 小标随主音定位，不占节奏列宽。
    if (r.start.measure === index) {
      const width = r.mark.kind === 'text' ? 0 : symbolWidth(r.mark, h);
      const left = r.mark.kind === 'arpeggio' ? h * 1.4 : 0;
      if ('event' in r.mark.from && r.mark.from.pitchIndex !== undefined && !('to' in r.mark)) {
        reserve(r.start.at, 0, h * 2.1);
      }
      reserve(r.start.at, left, r.start.at === r.end.at && r.start.measure === r.end.measure ? width : 0);
    }
    if (r.end.measure === index) reserve(r.end.at, 0, 0);
  });
  const ordered = Array.from(columns.values()).sort((a, b) => a.at - b.at);
  let x = h * (measure.meter ? 2 : compact ? 0.22 : 0.6) + (measure.repeatStart ? h * 0.85 : 0);
  ordered.forEach((column, i) => {
    if (i) {
      const prev = ordered[i - 1];
      x += prev.right + column.left + h * (compact ? 0.06 : 0.18 + 0.64 * Math.min(2, column.at - prev.at));
      // Keep multi-glyph decorations readable even when spanning very short durations.
      ranges.forEach((r) => {
        if (
          r.start.measure !== index ||
          r.end.measure !== index ||
          r.end.at <= r.start.at ||
          Math.abs(r.end.at - column.at) > 1e-8 ||
          !['diagram', 'fingerBox', 'tuplet'].includes(r.mark.kind)
        )
          return;
        const first = columns.get(Math.round(r.start.at * 1e8) / 1e8)!;
        let required = symbolWidth(r.mark, h);
        if (compact && r.mark.kind === 'diagram') required = h * 1.5 * r.mark.points.length;
        if (r.mark.kind === 'diagram') {
          const points = r.mark.points;
          for (let j = 1; j < points.length; j++) {
            const gap = points[j].x - points[j - 1].x;
            if (gap > 0) required = Math.max(required, (h * (compact ? 1.5 : 2)) / gap);
          }
        }
        x = Math.max(x, first.x + required);
      });
    } else x += column.left;
    column.x = x;
  });
  const naturalWidth = x + h * (measure.repeatEnd ? 1.45 : 0.75);
  const width = compact ? naturalWidth : Math.max(measure.minWidth || 0, naturalWidth);
  if (width > naturalWidth) {
    ordered.forEach((c) => (c.x += ((width - naturalWidth) * c.at) / measure.duration));
  }
  return { measure, width, columns: ordered };
}

function interpolate(columns: { at: number; x: number }[], at: number): number {
  if (at <= columns[0].at) return columns[0].x;
  for (let i = 1; i < columns.length; i++) {
    const b = columns[i],
      a = columns[i - 1];
    if (at <= b.at + 1e-9) return a.x + ((b.x - a.x) * (at - a.at)) / (b.at - a.at);
  }
  return columns[columns.length - 1].x;
}

/** 用紧凑网格作为不可侵占的空间；同等密度的拍均分，密集的拍先保留其最小宽度。 */
function meteredPositions(grid: MeasureGrid, beat: number, width: number, start: number, scale: number) {
  const duration = grid.measure.duration;
  const times = [0];
  for (let at = beat; at < duration - 1e-8; at += beat) times.push(at);
  times.push(duration);
  const anchors = times.map((at) => interpolate(grid.columns, at) * scale);
  const slack = Math.max(0, width - grid.width * scale);
  // 按每拍所需的最小宽度排序，让较稀疏的拍先达到相同的单位拍宽。
  const rates = times
    .slice(1)
    .map((at, i) => ({
      time: at - times[i],
      min: (anchors[i + 1] - anchors[i]) / (at - times[i])
    }))
    .sort((a, b) => a.min - b.min);
  let remaining = slack;
  let activeTime = 0;
  let rate = rates[0].min;
  for (const item of rates) {
    const cost = (item.min - rate) * activeTime;
    if (cost > remaining) break;
    remaining -= cost;
    rate = item.min;
    activeTime += item.time;
  }
  rate += remaining / activeTime;
  const offsets = [0];
  for (let i = 1; i < times.length; i++) {
    const extra = Math.max(0, rate * (times[i] - times[i - 1]) - (anchors[i] - anchors[i - 1]));
    offsets.push(offsets[i - 1] + extra);
  }
  return (at: number) => {
    const i = Math.min(Math.floor(at / beat), times.length - 2);
    const fraction = (at - times[i]) / (times[i + 1] - times[i]);
    return (
      start + interpolate(grid.columns, at) * scale + offsets[i] + fraction * (offsets[i + 1] - offsets[i])
    );
  };
}

interface Obstacle {
  x1: number;
  x2: number;
  top: number;
  bottom: number;
}
function positionMarks(system: GuzhengSystem, score: GuzhengScore, h: number): number {
  let cursor = system.top + 1.65 * h;
  score.staves.forEach((staff) => {
    const obstacles: Obstacle[] = [];
    function add(x1: number, x2: number, top: number, bottom: number): void {
      obstacles.push({ x1, x2, top, bottom });
    }
    system.measures.forEach((m) => {
      const h = m.noteHeight;
      if (m.measure.meter) add(m.x, m.x + 1.6 * h, -0.95 * h, 0.95 * h);
      m.events
        .filter((e) => e.staff === staff.id)
        .forEach((e) => {
          const pitches = e.event.pitches || [],
            offsets = chordOffsets(e.event, h);
          const top = Math.min(
            -0.55 * h,
            ...pitches.map((p, i) => offsets[i] - h * (0.6 + Math.max(0, p.octave || 0) * 0.24))
          );
          const bottom =
            h *
            (0.6 + Math.max(0, ...pitches.map((p) => -(p.octave || 0))) * 0.24 + (e.event.beams || 0) * 0.16);
          const halfDigit = pitches.some(p => p.enclosure) ? 0.62 : 0.31;
          const leftExtent = e.event.grace?.length ? -graceGeometry(e.event.grace).left + 0.08 :
            halfDigit + (pitches.some(p => p.accidental) ? 0.48 : 0);
          const rightExtent = pitches.some(p => p.stringNumber !== undefined) ? 1.9 : halfDigit;
          add(
            e.x - h * leftExtent,
            e.x + h * (rightExtent + 0.32 * (e.event.dots || 0)),
            top,
            bottom
          );
        });
    });
    const pieces = system.segments.filter((s) => s.staff === staff.id);
    const labels = pieces.filter(s => s.mark.kind === 'pitchLabel').sort((a,b) => a.x1 - b.x1);
    labels.forEach((s,i) => {
      const gap = Math.min(i ? s.x1 - labels[i-1].x1 : Infinity,
        i+1 < labels.length ? labels[i+1].x1 - s.x1 : Infinity);
      s.labelHeight = Math.min(s.noteHeight * PITCH_LABEL_SCALE, gap > 0 ? gap * 0.82 : Infinity);
    });
    function rank(s: MarkSegment): number {
      switch (s.mark.kind) {
        case 'beam':
        case 'arpeggio':
        case 'diagram':
          return 0;
        case 'tuplet':
        case 'glyph':
        case 'pitchLabel':
          return 1;
        case 'slur':
        case 'tie':
          return 3;
        case 'ending':
          return 5;
        default:
          return 2;
      }
    }
    pieces.sort((a, b) => rank(a) - rank(b) || a.x2 - a.x1 - (b.x2 - b.x1));
    pieces.forEach((s) => {
      const h = s.noteHeight;
      const mark = s.mark;
      if (mark.kind === 'arpeggio') return;
      if (mark.kind === 'beam') {
        s.y = h * 0.6;
        add(s.x1 - h * 0.4, s.x2 + h * 0.4, s.y, s.y + mark.levels * h * 0.16);
        return;
      }
      if (
        (mark.kind === 'glyph' || mark.kind === 'pitchLabel') &&
        'event' in mark.from &&
        mark.from.pitchIndex !== undefined
      ) {
        // The named chord member has its own vertical position. Place its
        // symbol beside that digit, where the performer can identify it.
        s.x1 += 1.24 * h;
        s.x2 = s.x1;
        add(s.x1 - h * 0.45, s.x1 + h * 0.45, s.y - h * 0.48, s.y + h * 0.48);
        return;
      }
      if (mark.kind === 'text') {
        s.x1 = Math.max(system.left, Math.min(s.x1, system.right - symbolWidth(mark, h)));
        s.x2 = s.x1;
      }
      const half = s.labelHeight ? s.labelHeight * 0.56 : 'to' in mark || mark.kind === 'text' ? 0 : symbolWidth(mark, h) * 0.55;
      const shortStroke = isShortStroke(mark);
      const pad = h * (shortStroke || s.labelHeight ? 0.025 : 0.14);
      const x1 = s.x1 - half - pad;
      const x2 = s.x2 + (mark.kind === 'text' ? symbolWidth(mark, h) : half) + pad;
      const collides = obstacles.filter((o) => o.x2 >= x1 && o.x1 <= x2);
      let above = h * (shortStroke ? 0.23 : 0.64),
        below = h * (shortStroke ? 0.17 : 0.56);
      if (s.labelHeight) above = below = s.labelHeight * 0.55;
      if (mark.kind === 'diagram') {
        above =
          h *
          (0.8 +
            Math.max(
              0,
              ...mark.points.map(
                (p) =>
                  -p.y +
                  Math.max(0, p.pitch.octave || 0) * 0.24 +
                  (p.label ? 1.25 + Math.max(0, p.label.octave || 0) * 0.2 : 0)
              )
            ));
        below =
          h *
          (0.8 + Math.max(0, ...mark.points.map((p) => p.y + Math.max(0, -(p.pitch.octave || 0)) * 0.24)));
      }
      if (mark.kind === 'diagram' && mark.side === undefined) {
        // 散板图式本身就是这个声部的乐谱，后绘的注记为它让位。
        add(x1, x2, s.y - above, s.y + below);
        return;
      }
      if (defaultSide(mark) === 'above') {
        s.y = Math.min(s.y - h * 0.55, ...collides.map((o) => o.top)) - below - h * (s.labelHeight ? 0.06 : 0.16);
      } else {
        s.y = Math.max(s.y + h * 0.55, ...collides.map((o) => o.bottom)) + above + h * 0.16;
      }
      add(x1, x2, s.y - above, s.y + below);
    });
    const top = Math.min(-h, ...obstacles.map((o) => o.top)),
      bottom = Math.max(h, ...obstacles.map((o) => o.bottom));
    const baseline = cursor - top;
    system.baselines[staff.id] = baseline;
    pieces.forEach((s) => (s.y += baseline));
    system.measures.forEach((m) =>
      m.events.filter((e) => e.staff === staff.id).forEach((e) => (e.y = baseline))
    );
    cursor = baseline + bottom + h * 1.15;
  });
  return cursor;
}

export function layoutGuzhengScore(score: GuzhengScore, options: GuzhengLayoutOptions = {}): GuzhengLayout {
  validateGuzhengScore(score);
  const h = options.noteHeight === undefined ? 18 : options.noteHeight;
  const requested = options.width === undefined ? 1000 : options.width;
  const pageHeight = options.pageHeight;
  if (
    !Number.isFinite(h) ||
    h <= 0 ||
    !Number.isFinite(requested) ||
    requested <= 0 ||
    (pageHeight !== undefined && (!Number.isFinite(pageHeight) || pageHeight <= 0))
  )
    throw new Error('古筝谱：布局尺寸须为正数');
  const voiceStaff = new Map(score.voices.map((v) => [v.id, v.staff] as [string, string]));
  const measureIndex = new Map<string, number>(),
    index = new Map<string, { m: number; e: GuzhengEvent }>();
  score.measures.forEach((m, i) => {
    measureIndex.set(m.id, i);
    m.events.forEach((e) => index.set(e.id, { m: i, e }));
  });
  function local(anchor: GuzhengAnchor): LocalAnchor {
    if ('event' in anchor) {
      const hit = index.get(anchor.event)!;
      return {
        measure: hit.m,
        at: anchor.edge === 'end' ? hit.e.at + hit.e.duration : (hit.e.restDisplayAt ?? hit.e.at),
        staff: voiceStaff.get(hit.e.voice)!,
        pitchY: anchor.pitchIndex === undefined ? 0 : chordOffsets(hit.e, h)[anchor.pitchIndex]
      };
    }
    return { measure: measureIndex.get(anchor.measure)!, at: anchor.at, staff: anchor.staff, pitchY: 0 };
  }
  const ranges = score.marks.map((mark) => {
    const start = local(mark.from);
    return { mark, start, end: 'to' in mark ? local(mark.to) : start };
  });
  const grids = score.measures.map((m, i) => makeGrid(m, h, ranges, i));
  const margin = h * 1.5;
  const left = margin + h * (1 + Math.max(0, ...score.staves.map((s) => graphemeWidth(s.label || ''))));
  const systems: GuzhengSystem[] = [],
    where: GuzhengSystem[] = [],
    placed: PlacedMeasure[] = [];
  let width = requested;
  const fixedCount = options.measuresPerSystem;
  if (fixedCount !== undefined && (!Number.isInteger(fixedCount) || fixedCount < 1)) {
    throw new Error('每行小节数必须为正整数');
  }
  const editionCells: { first: boolean; fraction: number }[] = [];
  if (options.systemWidths) {
    if (fixedCount) throw new Error('原谱行宽与等宽列不能同时指定');
    for (const row of options.systemWidths) {
      const total = row.reduce((sum, v) => sum + v, 0);
      if (!row.length || !Number.isFinite(total) || row.some(v => !(v > 0))) {
        throw new Error('各小节的相对宽度必须为正数');
      }
      row.forEach((v, j) => editionCells.push({first:j === 0, fraction:v / total}));
    }
    if (editionCells.length !== grids.length) throw new Error('原谱行宽与小节数不一致');
  }
  const columnWidth = fixedCount ? Math.max(h, requested - left - margin) / fixedCount : undefined;
  let beatLength = 1;
  grids.forEach((grid, i) => {
    const meter = grid.measure.meter;
    if (meter) beatLength = meter === 'free' ? 0 : 4 / meter[1];
    let system = systems[systems.length - 1];
    const edition = editionCells[i];
    const startsRow = edition ? edition.first : fixedCount
      ? i % fixedCount === 0
      : !system ||
        grid.measure.systemBreak ||
        grid.measure.pageBreak ||
        system.right + grid.width > requested - margin;
    if (startsRow) {
      system = {
        index: systems.length,
        noteHeight: h,
        page: 0,
        top: 0,
        bottom: 0,
        left,
        right: left,
        baselines: Object.create(null),
        measures: [],
        segments: []
      };
      systems.push(system);
    }
    const cellWidth = edition ? Math.max(h, requested - margin - left) * edition.fraction : columnWidth ?? grid.width;
    const x = fixedCount ? left + (i % fixedCount) * cellWidth : system.right;
    // 先消耗横向留白，再缩放谱字。紧凑网格仍预留装饰音、指法框和图式端点的空间。
    const byBeat = (!!edition || !!fixedCount) && beatLength > 0;
    const tight = byBeat || cellWidth < grid.width ? makeGrid(grid.measure, h, ranges, i, true) : grid;
    const scale = Math.min(1, cellWidth / tight.width);
    const blend =
      grid.width > tight.width
        ? Math.max(0, Math.min(1, (cellWidth - tight.width) / (grid.width - tight.width)))
        : 1;
    const extra = Math.max(0, cellWidth - grid.width);
    // 宽松的小节按拍位分摊余量，紧凑的小节仅缩放本格的谱字。
    let lastPrintX = 0;
    const printAnchors = grid.measure.printAnchors?.map(p => {
      lastPrintX = Math.max(p.x * cellWidth, lastPrintX + (p.minGapEm || 0) * h * scale);
      return {at:p.at, x:lastPrintX};
    });
    const anchorScale = printAnchors ? Math.min(1, cellWidth / lastPrintX) : 1;
    const xAt = printAnchors ? (at: number) => x + anchorScale * interpolate(printAnchors, at) : byBeat
      ? meteredPositions(tight, beatLength, cellWidth, x, scale)
      : (at: number) => {
          const regularX = interpolate(grid.columns, at);
          const tightX = tight === grid ? regularX : interpolate(tight.columns, at);
          return x + (tightX + blend * (regularX - tightX)) * scale + (extra * at) / grid.measure.duration;
        };
    const measure = {
      measure: grid.measure,
      width: cellWidth,
      noteHeight: h * scale,
      x,
      xAt,
      events: grid.measure.events.map((event) => ({
        event,
        staff: voiceStaff.get(event.voice)!,
        x: xAt(event.restDisplayAt ?? event.at),
        y: 0
      }))
    };
    system.measures.push(measure);
    system.right = x + measure.width;
    width = Math.max(width, system.right + margin);
    where[i] = system;
    placed[i] = measure;
  });
  ranges.forEach((r) => {
    const first = where[r.start.measure].index,
      last = where[r.end.measure].index;
    const parts: MarkSegment[] = [];
    let distance = 0;
    for (let i = first; i <= last; i++) {
      const sys = systems[i];
      const x1 = i === first ? placed[r.start.measure].xAt(r.start.at) : sys.left;
      const x2 = i === last ? placed[r.end.measure].xAt(r.end.at) : sys.right;
      const segment = {
        noteHeight: first === last ? placed[r.start.measure].noteHeight : sys.noteHeight,
        mark: r.mark,
        staff: r.start.staff,
        x1,
        x2,
        y: r.start.pitchY * (placed[r.start.measure].noteHeight / h),
        first: i === first,
        last: i === last,
        t1: distance,
        t2: distance + Math.max(0, x2 - x1)
      };
      distance = segment.t2;
      parts.push(segment);
      sys.segments.push(segment);
    }
    parts.forEach((p) => {
      p.t1 = distance ? p.t1 / distance : 0;
      p.t2 = distance ? p.t2 / distance : 1;
    });
  });
  const tuningRows = Math.ceil((score.tuning || []).length / tuningColumns(width, h));
  let page = 0,
    pageTop = 0,
    cursor = (4.8 + tuningRows) * h;
  systems.forEach((system, i) => {
    // Measure locally before placing the whole system on its page.
    const height = positionMarks(system, score, system.noteHeight);
    if (
      i > 0 &&
      (system.measures[0].measure.pageBreak ||
        (pageHeight && cursor + height + margin > pageTop + pageHeight && systems[i - 1].page === page))
    ) {
      page++;
      pageTop = pageHeight ? Math.max(pageTop + pageHeight, cursor) : cursor;
      cursor = pageTop + margin;
    }
    system.page = page;
    system.top = cursor;
    system.bottom = cursor + height;
    score.staves.forEach((s) => (system.baselines[s.id] += cursor));
    system.segments.forEach((s) => (s.y += cursor));
    system.measures.forEach((m) => m.events.forEach((e) => (e.y += cursor)));
    cursor = system.bottom + h;
  });
  return {
    width,
    height: Math.max(cursor + margin, pageHeight ? pageTop + pageHeight : 0),
    noteHeight: h,
    systems
  };
}

export function tuningColumns(width: number, h: number): number {
  return Math.max(1, Math.floor((width - 3 * h) / (6 * h)));
}
