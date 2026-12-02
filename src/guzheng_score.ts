// Written pitches retain the edition's octave dots and editorial enclosures.
export interface GuzhengPitch {
  degree: number;
  octave?: number;
  accidental?: '#' | 'b' | 'natural';
  enclosure?: 'circle' | 'parentheses';
  stringNumber?: number;
}
export interface GuzhengEvent {
  id: string;
  voice: string;
  at: number;
  duration: number;
  kind: 'note' | 'rest' | 'dash';
  /** 休止符在本次休止内的印刷位置（小节内四分拍）。 */
  restDisplayAt?: number;
  pitches?: GuzhengPitch[]; // chord, written from bottom to top
  grace?: GuzhengPitch[];
  graceBeams?: number; // printed underline count for the ornamental group
  beams?: number;
  dots?: number;
}
export interface GuzhengMeasure {
  id: string;
  number: number;
  duration: number;
  events: GuzhengEvent[];
  meter?: [number, number] | 'free';
  systemBreak?: boolean; // break before this measure
  pageBreak?: boolean;
  repeatStart?: boolean;
  repeatEnd?: boolean;
  final?: boolean;
  minWidth?: number;
  /** 自由段落的印刷定位：小节内时间与归一化横坐标，两手共用。 */
  printAnchors?: { at: number; x: number; minGapEm?: number }[];
}
export type GuzhengAnchor =
  | { event: string; edge?: 'onset' | 'end'; pitchIndex?: number }
  | { measure: string; at: number; staff: string };
export type GuzhengGlyph =
  | 'tuo'
  | 'pi'
  | 'mo'
  | 'tiao'
  | 'gou'
  | 'ti'
  | 'da'
  | 'zhai'
  | 'largeCuo'
  | 'smallCuo'
  | 'yaozhi'
  | 'vibrato'
  | 'rou'
  | 'press'
  | 'slideUp'
  | 'slideDown'
  | 'harmonic'
  | 'damp'
  | 'accent'
  | 'fermata'
  | 'horizontal'
  | 'corner'
  | 'reverseCorner'
  | 'slash'
  | 'backslash'
  | 'arch'
  | 'doubleArch'
  | 'tripleArch'
  | 'archedCorner'
  | 'barredParentheses'
  | 'boxStroke'
  | 'v';
export interface GuzhengDiagramPoint {
  x: number; // fraction of horizontal span, 0..1
  y: number; // staff-relative offset in note heights; positive downwards
  pitch: GuzhengPitch;
  label?: GuzhengPitch; // editorial figure above this endpoint
  join?: 'stairs' | 'wave' | 'none'; // incoming connector
}
interface MarkBase {
  id: string;
  from: GuzhengAnchor;
  side?: 'above' | 'below';
  hand?: 'left' | 'right';
}
type MarkRange = MarkBase & { to: GuzhengAnchor };
export type GuzhengMark =
  | (MarkBase & { kind: 'glyph'; glyph: GuzhengGlyph })
  | (MarkBase & { kind: 'text'; text: string })
  | (MarkBase & { kind: 'pitchLabel'; pitch: GuzhengPitch })
  | (MarkBase & { kind: 'arpeggio' })
  | (MarkRange & { kind: 'beam'; levels: number })
  | (MarkRange & { kind: 'tuplet'; count: number })
  | (MarkRange & { kind: 'slur' | 'tie' | 'wave' })
  | (MarkRange & { kind: 'hairpin'; direction: 'crescendo' | 'diminuendo' })
  | (MarkRange & { kind: 'dashed'; systemGlyph?: GuzhengGlyph })
  | (MarkRange & { kind: 'ending'; label: string; closed?: boolean })
  | (MarkRange & { kind: 'fingerBox'; glyphs: GuzhengGlyph[] })
  | (MarkRange & { kind: 'diagram'; points: GuzhengDiagramPoint[] });
export interface GuzhengScore {
  kind: 'guzheng';
  title?: string;
  composer?: string;
  key?: string;
  tuning?: { number: number; openPitch: number }[];
  staves: { id: string; label?: string }[];
  voices: { id: string; staff: string; hand?: 'left' | 'right' }[];
  measures: GuzhengMeasure[];
  marks: GuzhengMark[];
}

export const guzhengGlyphs: ReadonlyArray<GuzhengGlyph> = [
  'tuo',
  'pi',
  'mo',
  'tiao',
  'gou',
  'ti',
  'da',
  'zhai',
  'largeCuo',
  'smallCuo',
  'yaozhi',
  'vibrato',
  'rou',
  'press',
  'slideUp',
  'slideDown',
  'harmonic',
  'damp',
  'accent',
  'fermata',
  'horizontal',
  'corner',
  'reverseCorner',
  'slash',
  'backslash',
  'arch',
  'doubleArch',
  'tripleArch',
  'archedCorner',
  'barredParentheses',
  'boxStroke',
  'v'
];

function requireScore(value: boolean, message: string): void {
  if (!value) throw new Error('古筝谱：' + message);
}
function validNumber(n: number, min: number): boolean {
  return Number.isFinite(n) && n >= min;
}
function register(ids: Set<string>, id: string): void {
  requireScore(typeof id === 'string' && id.trim().length > 0 && !ids.has(id), 'ID 缺失或重复 ' + id);
  ids.add(id);
}
function checkPitch(p: GuzhengPitch): void {
  requireScore(!!p && Number.isInteger(p.degree) && p.degree >= 1 && p.degree <= 7, '音级应为 1 至 7');
  requireScore(p.octave === undefined || Number.isInteger(p.octave), '八度点须为整数');
  requireScore(p.enclosure === undefined || ['circle', 'parentheses'].includes(p.enclosure), '未知音符外框');
  requireScore(p.accidental === undefined || ['#', 'b', 'natural'].includes(p.accidental), '未知变音符号');
  requireScore(
    p.stringNumber === undefined || (Number.isInteger(p.stringNumber) && p.stringNumber >= 1),
    '非法弦号'
  );
}

export function validateGuzhengScore(score: GuzhengScore): void {
  requireScore(
    score.kind === 'guzheng' && score.staves.length > 0 && score.voices.length > 0,
    '至少需要一个谱表及声部'
  );
  const staves = new Set<string>(),
    voices = new Set<string>(),
    measures = new Set<string>();
  const staffOf = new Map<string, string>();
  const eventIds = new Set<string>(),
    markIds = new Set<string>();
  const times = new Map<string, number>(),
    lengths = new Map<string, number>();
  const events = new Map<string, { item: GuzhengEvent; time: number }>();
  score.staves.forEach((staff) => register(staves, staff.id));
  score.voices.forEach((voice) => {
    register(voices, voice.id);
    requireScore(staves.has(voice.staff), '未知谱表 ' + voice.staff);
    staffOf.set(voice.id, voice.staff);
  });
  const strings = new Set<number>();
  (score.tuning || []).forEach((s) => {
    requireScore(
      Number.isInteger(s.number) &&
        s.number > 0 &&
        !strings.has(s.number) &&
        Number.isInteger(s.openPitch) &&
        s.openPitch >= 0 &&
        s.openPitch <= 127,
      '非法定弦数据'
    );
    strings.add(s.number);
  });
  let clock = 0;
  score.measures.forEach((m) => {
    register(measures, m.id);
    requireScore(
      Number.isFinite(m.duration) && m.duration > 0 && Number.isInteger(m.number),
      '小节编号或时值无效 ' + m.id
    );
    requireScore(m.minWidth === undefined || validNumber(m.minWidth, 0), '小节最小宽度无效 ' + m.id);
    if (m.printAnchors) {
      const anchors = m.printAnchors;
      requireScore(anchors.length >= 2 && anchors[0].at === 0 &&
        anchors[anchors.length - 1].at === m.duration && anchors.every((p, i) =>
          Number.isFinite(p.at) && Number.isFinite(p.x) && (p.minGapEm === undefined || validNumber(p.minGapEm, 0)) && p.x >= 0 && p.x <= 1 &&
          (!i || (p.at > anchors[i - 1].at && p.x > anchors[i - 1].x))),
        '谱面定位点必须覆盖整个小节并按时间与横坐标递增 ' + m.id);
    }
    if (m.meter && m.meter !== 'free') {
      requireScore(
        m.meter.length === 2 && m.meter.every((v) => Number.isInteger(v) && v > 0),
        '拍号无效 ' + m.id
      );
    }
    times.set(m.id, clock);
    lengths.set(m.id, m.duration);
    m.events.forEach((e) => {
      register(eventIds, e.id);
      requireScore(voices.has(e.voice), '未知声部 ' + e.voice);
      requireScore(
        validNumber(e.at, 0) &&
          validNumber(e.duration, 0) &&
          e.duration > 0 &&
          e.at + e.duration <= m.duration + 1e-8,
        '事件超出小节或时值无效 ' + e.id
      );
      requireScore(
        ['note', 'rest', 'dash'].includes(e.kind) &&
          (e.kind === 'note' ? !!(e.pitches && e.pitches.length) : !(e.pitches && e.pitches.length)),
        '事件类型与音高不匹配 ' + e.id
      );
      requireScore(
        e.restDisplayAt === undefined ||
          (e.kind === 'rest' &&
            Number.isFinite(e.restDisplayAt) &&
            e.restDisplayAt >= e.at &&
            e.restDisplayAt < e.at + e.duration),
        '休止符印刷位置越界 ' + e.id
      );
      (e.pitches || []).forEach(checkPitch);
      (e.grace || []).forEach(checkPitch);
      requireScore(
        e.graceBeams === undefined ||
          (!!e.grace && e.grace.length > 0 && Number.isInteger(e.graceBeams) && e.graceBeams >= 0),
        '装饰音组减时线无效 ' + e.id
      );
      [e.beams, e.dots].forEach((v) =>
        requireScore(v === undefined || (Number.isInteger(v) && v >= 0), '减时线或附点无效 ' + e.id)
      );
      events.set(e.id, { item: e, time: clock + e.at });
    });
    clock += m.duration;
  });
  function anchor(a: GuzhengAnchor): { time: number; staff: string } {
    if ('event' in a) {
      const e = events.get(a.event);
      if (!e) throw new Error('古筝谱：未知事件 ' + a.event);
      requireScore(
        a.pitchIndex === undefined ||
          (Number.isInteger(a.pitchIndex) &&
            a.pitchIndex >= 0 &&
            a.pitchIndex < (e.item.pitches || []).length),
        '和弦成员索引无效 ' + e.item.id
      );
      return { time: e.time + (a.edge === 'end' ? e.item.duration : 0), staff: staffOf.get(e.item.voice)! };
    }
    requireScore(
      measures.has(a.measure) &&
        staves.has(a.staff) &&
        validNumber(a.at, 0) &&
        a.at <= lengths.get(a.measure)! + 1e-8,
      '小节锚点无效 ' + a.measure
    );
    return { time: times.get(a.measure)! + a.at, staff: a.staff };
  }
  score.marks.forEach((mark) => {
    register(markIds, mark.id);
    const start = anchor(mark.from);
    if ('to' in mark) {
      const end = anchor(mark.to);
      requireScore(
        end.time >= start.time - 1e-8 && end.staff === start.staff,
        '标记跨谱表或终点在起点前 ' + mark.id
      );
    }
    switch (mark.kind) {
      case 'tuplet':
        requireScore(Number.isInteger(mark.count) && mark.count > 1, '音组数字无效');
        break;
      case 'beam':
        requireScore(Number.isInteger(mark.levels) && mark.levels >= 1, '减时线层数无效');
        break;
      case 'glyph':
        requireScore(guzhengGlyphs.includes(mark.glyph), '未知指法符号');
        break;
      case 'fingerBox':
        requireScore(
          mark.glyphs.length > 0 && mark.glyphs.every((g) => guzhengGlyphs.includes(g)),
          '指法序列无效'
        );
        break;
      case 'diagram':
        requireScore(mark.points.length >= 2, '奏法图形至少需要两个端点');
        mark.points.forEach((p, i) => {
          requireScore(
            validNumber(p.x, 0) && p.x <= 1 && Number.isFinite(p.y) && (!i || p.x >= mark.points[i - 1].x),
            '奏法图形端点无效'
          );
          checkPitch(p.pitch);
          if (p.label) checkPitch(p.label);
        });
        break;
      case 'pitchLabel':
        checkPitch(mark.pitch);
        break;
      case 'text':
        requireScore(typeof mark.text === 'string' && !!mark.text.trim(), '文字标记不能为空');
        break;
      case 'dashed':
        requireScore(
          mark.systemGlyph === undefined || guzhengGlyphs.includes(mark.systemGlyph),
          '未知续行技法'
        );
        break;
      case 'hairpin':
        requireScore(mark.direction === 'crescendo' || mark.direction === 'diminuendo', '未知力度方向');
        break;
      case 'ending':
        requireScore(
          (mark.closed === undefined || typeof mark.closed === 'boolean') &&
            typeof mark.label === 'string' &&
            !!mark.label.trim(),
          '跳房子标号不能为空'
        );
        break;
      case 'arpeggio':
      case 'slur':
      case 'tie':
      case 'wave':
        break;
      default:
        throw new Error('古筝谱：未知标记类型');
    }
  });
}
