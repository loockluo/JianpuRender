import {
  GuzhengAnchor,
  GuzhengEvent,
  GuzhengGlyph,
  GuzhengMark,
  GuzhengMeasure,
  GuzhengPitch,
  GuzhengScore
} from '../src/guzheng_score';

import { bookends } from './guzheng_bookends';

export interface Excerpt {
  noteHeight?: number;
  measuresPerSystem?: number;
  label: string;
  description: string;
  score: GuzhengScore;
}
type Voice = 'upper' | 'lower';

export function pitch(degree: number, octave = 0, enclosure?: GuzhengPitch['enclosure']): GuzhengPitch {
  return { degree, octave, enclosure };
}

export class Study {
  readonly score: GuzhengScore = {
    kind: 'guzheng',
    composer: '王昌元 曲',
    key: 'D',
    staves: [{ id: 'upper' }, { id: 'lower' }],
    voices: [
      { id: 'upper', staff: 'upper', hand: 'right' },
      { id: 'lower', staff: 'lower', hand: 'left' }
    ],
    measures: [],
    marks: []
  };
  constructor(title: string) {
    this.score.title = title;
  }

  measure(number: number, duration: number, options: Partial<GuzhengMeasure> = {}): GuzhengMeasure {
    const measure: GuzhengMeasure = { id: 'm' + number, number, duration, events: [], ...options };
    this.score.measures.push(measure);
    return measure;
  }

  event(
    m: GuzhengMeasure,
    voice: Voice,
    at: number,
    duration: number,
    written: number | GuzhengPitch[] | '-',
    options: Partial<GuzhengEvent> = {}
  ): GuzhengEvent {
    const event: GuzhengEvent = {
      id: m.id + '-' + voice + '-' + m.events.length,
      voice,
      at,
      duration,
      kind: written === '-' ? 'dash' : written === 0 ? 'rest' : 'note',
      ...options
    };
    if (event.kind === 'note') event.pitches = Array.isArray(written) ? written : [pitch(Number(written))];
    m.events.push(event);
    return event;
  }

  add(mark: GuzhengMark): void {
    this.score.marks.push(mark);
  }
  get id(): string {
    return 'mark-' + this.score.marks.length;
  }
  label(event: GuzhengEvent, text: string, side: 'above' | 'below' = 'above'): void {
    this.add({ id: this.id, kind: 'text', from: { event: event.id }, text, side });
  }
  glyph(event: GuzhengEvent, glyph: GuzhengGlyph): void {
    this.add({ id: this.id, kind: 'glyph', from: { event: event.id }, glyph });
  }
  sequence(
    m: GuzhengMeasure,
    voice: Voice,
    at: number,
    span: number,
    degrees: number[],
    levels: number,
    octaves: number[] = []
  ): GuzhengEvent[] {
    const step = span / degrees.length;
    const group = degrees.map((degree, i) =>
      this.event(m, voice, at + step * i, step, degree ? [pitch(degree, octaves[i] || 0)] : 0)
    );
    if (levels)
      this.add({
        id: this.id,
        kind: 'beam',
        levels,
        from: { event: group[0].id },
        to: { event: group[group.length - 1].id }
      });
    return group;
  }
  tuplet(group: GuzhengEvent[]): void {
    this.add({
      id: this.id,
      kind: 'tuplet',
      count: group.length,
      from: { event: group[0].id },
      to: { event: group[group.length - 1].id }
    });
  }
  slur(group: GuzhengEvent[]): void {
    this.add({
      id: this.id,
      kind: 'slur',
      from: { event: group[0].id },
      to: { event: group[group.length - 1].id }
    });
  }
}

export function pos(m: GuzhengMeasure, at: number, staff: Voice = 'upper'): GuzhengAnchor {
  return { measure: m.id, at, staff };
}

function opening(): Excerpt {
  const s = new Study('战台风 · 呈示段');
  const m5 = s.measure(5, 2, { systemBreak: true });
  s.event(m5, 'upper', 0, 0.5, [pitch(5, -1), pitch(5)], { beams: 1 });
  const triplet = s.sequence(m5, 'upper', 0.5, 0.5, [1, 6, 5], 2, [1, 0, 0]);
  s.tuplet(triplet);
  const ending = s.sequence(m5, 'upper', 1, 1, [2, 3], 1);
  s.slur([triplet[0], ending[0]]);
  s.glyph(ending[0], 'mo');
  s.glyph(ending[1], 'tuo');
  s.event(m5, 'lower', 0, 1, [pitch(5, -2), pitch(2, -1)]);
  s.event(m5, 'lower', 1, 1, 0);
  const last = s.measure(23, 4, { meter: [4, 4], systemBreak: true });
  let first: GuzhengEvent | undefined;
  let end: GuzhengEvent | undefined;
  for (let beat = 0; beat < 4; beat++) {
    const group = s.sequence(last, 'upper', beat, 1, [6, 5, 3, 2, 1], 2, Array(5).fill(1 - beat));
    s.tuplet(group);
    if (!first) first = group[0];
    end = group[4];
    s.event(last, 'lower', beat, 1, 0);
  }
  s.slur([first!, end!]);
  return {
    score: s.score,
    label: '第 1 页 · 和弦与连音组',
    description: '第 5、23 小节节奏重构，分行排列。核对双手音符对齐、三连音与五连音的内外层弧线。'
  };
}

function storm(): Excerpt {
  const s = new Study('战台风 · 风声段');
  // 以底本两侧小节线为边界；第一组落音与下一组起音分别占一个独立位置。
  const m34 = s.measure(34, 8, { meter: 'free', minWidth: 790,
    printAnchors: [[0,154],[4,925],[4.65,1011],[5.2,1087],[5.8,1178],
      [6,1232],[7.4,1417],[7.5,1463],[8,1512]].map(([at, center]) => ({at,x:(center-101)/1474,minGapEm:at === 6 || at === 7.5 ? 2 : undefined}))
  });
  const run = s.sequence(
    m34,
    'upper',
    0,
    4,
    [6, 5, 3, 2, 1, 6, 5, 3, 2, 1, 6, 5, 3, 2, 1, 6, 5, 3],
    3,
    [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, -1, -1, -1, -1, -1, -2, -2, -2]
  );
  s.tuplet(run);
  s.label(run[0], '激烈地');
  s.event(m34, 'lower', 0, 1, 0);
  s.event(m34, 'lower', 2, 1, 0);
  const held = s.event(m34, 'upper', 4, 0.65, [pitch(2, -1)], { grace: [pitch(2)], beams: 0 });
  s.glyph(held, 'fermata');
  s.glyph(held, 'boxStroke');
  s.glyph(held, 'doubleArch');
  s.event(m34, 'lower', 4, 0.65, 0, { beams: 0 });
  s.event(m34, 'upper', 4.65, 0.55, '-', { beams: 0 });
  const rest = s.event(m34, 'lower', 4.65, 0.55, 0, { beams: 0 });
  s.glyph(rest, 'fermata');
  s.event(m34, 'upper', 5.2, 0.8, 0, { beams: 0 });
  s.add({
    id: s.id,
    kind: 'diagram',
    from: pos(m34, 5.2, 'lower'),
    to: pos(m34, 5.8, 'lower'),
    points: [
      { x: 0, y: 0.55, pitch: pitch(1, -1) },
      { x: 0.43, y: -1.05, pitch: pitch(5, 0, 'parentheses'), join: 'stairs' },
      { x: 1, y: -2.55, pitch: pitch(1, 2, 'parentheses'), join: 'stairs' }
    ]
  });
  s.add({
    id: s.id,
    kind: 'diagram',
    from: pos(m34, 6),
    to: pos(m34, 8),
    points: [
      { x: 0, y: 0.3, pitch: pitch(1, -2, 'parentheses') },
      { x: 0.21, y: -1.15, pitch: pitch(1, 1, 'parentheses'), join: 'stairs' },
      { x: 0.45, y: -1.15, pitch: pitch(1, 2, 'parentheses'), join: 'none' },
      { x: 0.66, y: 0.25, pitch: pitch(5, 0, 'parentheses'), join: 'stairs' },
      { x: 0.83, y: 0.25, pitch: pitch(5, -2, 'parentheses'), join: 'none' },
      { x: 1, y: -1.15, pitch: pitch(1, 1, 'parentheses'), join: 'stairs' }
    ]
  });
  s.add({
    id: s.id,
    kind: 'diagram',
    from: pos(m34, 6, 'lower'),
    to: pos(m34, 7.4, 'lower'),
    points: [
      { x: 0, y: -1.8, pitch: pitch(1, 2, 'parentheses') },
      { x: 0.34, y: 0.55, pitch: pitch(6, -1, 'parentheses'), join: 'stairs' },
      { x: 0.68, y: 0.55, pitch: pitch(5, -1, 'parentheses'), join: 'none' },
      { x: 1, y: -1.8, pitch: pitch(1, 2, 'parentheses'), join: 'stairs' }
    ]
  });
  s.event(m34, 'lower', 7.5, 0.5, 0, { beams: 0 });
  const m35 = s.measure(35, 8, { systemBreak: true });
  function pair(
    m: GuzhengMeasure,
    staff: Voice,
    at: number,
    start: GuzhengPitch,
    end: GuzhengPitch,
    rises: boolean
  ): void {
    s.add({
      id: s.id,
      kind: 'diagram',
      from: pos(m, at, staff),
      to: pos(m, at + 0.8, staff),
      points: [
        { x: 0, y: rises ? 0.5 : -0.5, pitch: start },
        { x: 1, y: rises ? -0.5 : 0.5, pitch: end, join: 'stairs' }
      ]
    });
  }
  const wrap = (degree: number, octave: number) => pitch(degree, octave, 'parentheses');
  pair(m35, 'upper', 0, wrap(1, 2), wrap(2, -2), false);
  const hold35 = s.event(m35, 'upper', 1, 1, [pitch(1, -2)]);
  s.glyph(hold35, 'fermata');
  pair(m35, 'upper', 2, wrap(1, -2), wrap(1, 1), true);
  pair(m35, 'upper', 3, wrap(5, 0), wrap(5, -1), false);
  pair(m35, 'upper', 4, wrap(5, -2), wrap(1, 1), true);
  pair(m35, 'upper', 5, wrap(1, 2), wrap(2, -2), false);
  const chord35 = s.event(m35, 'upper', 6, 1, [pitch(1, -2), pitch(1, -1)]);
  s.glyph(chord35, 'fermata');
  pair(m35, 'upper', 7, wrap(1, -2), wrap(1, 1), true);
  for (const beat of [0, 1, 4, 5, 6, 7]) {
    const r = s.event(m35, 'lower', beat, 1, 0);
    if (beat === 1 || beat === 6) s.glyph(r, 'fermata');
  }
  pair(m35, 'lower', 2, wrap(1, 1), wrap(6, -1), false);
  pair(m35, 'lower', 3, wrap(5, -2), wrap(1, 2), true);

  const m36 = s.measure(36, 8, { systemBreak: true });
  const opening36 = s.event(m36, 'upper', 0, 1, [pitch(2, 1)]);
  s.glyph(opening36, 'boxStroke');
  s.add({ id: s.id, kind: 'pitchLabel', from: { event: opening36.id }, pitch: pitch(1, 1, 'circle') });
  s.event(m36, 'upper', 1, 1, '-');
  s.event(m36, 'upper', 2, 1, '-');
  s.add({
    id: s.id,
    kind: 'hairpin',
    direction: 'crescendo',
    side: 'below',
    from: pos(m36, 1.5),
    to: pos(m36, 2.5)
  });
  s.add({ id: s.id, kind: 'glyph', glyph: 'v', from: pos(m36, 2.5) });
  pair(m36, 'upper', 3, wrap(1, 2), pitch(3, -1), false);
  const inflect = s.event(m36, 'upper', 4, 1, [pitch(2, -1)], { grace: [pitch(2)] });
  s.glyph(inflect, 'fermata');
  s.glyph(inflect, 'boxStroke');
  s.glyph(inflect, 'doubleArch');
  s.event(m36, 'upper', 5, 1, '-');
  s.event(m36, 'upper', 6, 1, 0);
  s.add({
    id: s.id,
    kind: 'diagram',
    from: pos(m36, 7),
    to: pos(m36, 7.8),
    points: [
      { x: 0, y: 0.5, pitch: wrap(5, -1) },
      { x: 1, y: -0.5, pitch: pitch(5, 1), join: 'stairs', label: pitch(3, 1, 'circle') }
    ]
  });
  for (const beat of [0, 1, 2, 3, 4, 5, 7]) {
    const r = s.event(m36, 'lower', beat, 1, 0);
    if (beat === 5) s.glyph(r, 'fermata');
  }
  pair(m36, 'lower', 6, wrap(1, -2), wrap(5, 0), true);

  for (let number = 37; number <= 39; number++) {
    const m = s.measure(number, 8, { systemBreak: true, minWidth: 680 });
    const groups =
      number === 37
        ? [
            [1, 1, 5, -1, 3, 1, 2, 1],
            [1, 1, 5, -1, 2, 1, 1, 1],
            [1, 1, 5, -1, 1, 1, 6, 0],
            [1, 1, 5, -1, 6, 0, 5, 0]
          ]
        : number === 38
          ? [
              [5, 1, 5, -1, 5, 0, 3, 0],
              [5, 1, 5, -1, 3, 0, 2, 0],
              [5, 1, 5, -1, 2, 0, 1, 0],
              [3, 1, 5, -1, 1, 0, 6, -1]
            ]
          : [
              [2, 1, 5, -1, 6, -1, 5, -1],
              [1, 1, 5, -1, 5, -1, 3, -1],
              [6, 0, 5, -1, 3, -1, 2, -1]
            ];
    groups.forEach((v, g) => {
      const at = g * 2;
      // 每个休止对准一次扫弦的起点；上下行分别锚定本拍。
      s.add({
        id: s.id, kind: 'diagram', from: pos(m, at), to: pos(m, at + 0.45),
        points: [
          { x: 0, y: -0.55, pitch: wrap(v[0], v[1]) },
          { x: 1, y: 0.6, pitch: wrap(v[2], v[3]), join: 'stairs' }
        ]
      });
      s.add({
        id: s.id, kind: 'diagram', from: pos(m, at + 1), to: pos(m, at + 1.45),
        points: [
          { x: 0, y: 0.6, pitch: wrap(v[2], -2) },
          { x: 1, y: -0.55, pitch: pitch(v[4], v[5]), label: pitch(v[6], v[7], 'circle'), join: 'stairs' }
        ]
      });
    });
    if (number === 39) pair(m, 'upper', 6, wrap(5, 0), wrap(3, -1), false);
    for (let beat = 0; beat < (number === 39 ? 7 : 8); beat++) s.event(m, 'lower', beat, 1, 0);
  }

  const m40 = s.measure(40, 7, { systemBreak: true });
  const long = s.event(m40, 'upper', 0, 1, [pitch(2, -1)], { grace: [pitch(2)] });
  s.glyph(long, 'boxStroke');
  s.glyph(long, 'doubleArch');
  for (let i = 1; i < 6; i++) s.event(m40, 'upper', i, 1, '-');
  const finish = s.event(m40, 'upper', 6, 1, 0);
  s.slur([long, finish]);
  s.event(m40, 'lower', 0, 1, 0);
  s.event(m40, 'lower', 1, 1, 0);
  const fragments = ['56126123', '12352356', '35615612', '61231235'];
  const octaveRows = [
    [-2, -2, -1, -1, -2, -1, -1, -1],
    [-1, -1, -1, -1, -1, -1, -1, -1],
    [-1, -1, -1, 0, -1, -1, 0, 0],
    [-1, 0, 0, 0, 0, 0, 0, 0]
  ];
  fragments.forEach((digits, i) => {
    const group = s.sequence(m40, 'lower', 2 + i, 1, digits.split('').map(Number), 3, octaveRows[i]);
    s.slur(group.slice(0, 4));
    s.slur(group.slice(4));
  });
  pair(m40, 'lower', 6, pitch(1, 2), wrap(2, -2), false);
  return {
    score: s.score,
    label: '第 2–3 页 · 散板与风声图形',
    description:
      '按第 34–40 小节重构。保留 18 音组、上下行的阶梯端点、圈数字、休止延长和上下手不同节奏。散板时间及端点距离仅用于排版，装饰音位置和字形间距按当前字库排版。'
  };
}

function patterns(): Excerpt {
  const s = new Study('战台风 · 指法与节奏分组');
  const m65 = s.measure(65, 2, { meter: [2, 4] });
  const first = s.sequence(m65, 'upper', 0, 1, [1, 1, 1, 1], 2);
  s.sequence(m65, 'upper', 1, 1, [3, 3, 3, 3], 2);
  s.add({
    id: s.id,
    kind: 'fingerBox',
    glyphs: ['archedCorner', 'corner', 'reverseCorner', 'corner'],
    from: { event: first[0].id },
    to: { event: first[3].id }
  });
  for (let i = 0; i < 2; i++) s.event(m65, 'lower', i, 1, [pitch(1, -2)]);
  const m66 = s.measure(66, 2);
  s.sequence(m66, 'upper', 0, 1, [5, 5, 5, 5], 2);
  s.sequence(m66, 'upper', 1, 1, [6, 6, 6, 6], 2);
  for (let i = 0; i < 2; i++) s.event(m66, 'lower', i, 1, [pitch(1, -2)]);
  s.add({
    id: s.id,
    kind: 'hairpin',
    direction: 'crescendo',
    side: 'below',
    from: pos(m65, 0),
    to: pos(m66, 2)
  });
  const m71 = s.measure(71, 2, { systemBreak: true });
  const upper = s.sequence(m71, 'upper', 0, 1, [1, 0, 3, 0], 2);
  s.sequence(m71, 'upper', 1, 1, [1, 0, 3, 0], 2);
  s.sequence(m71, 'lower', 0, 1, [0, 5, 0, 5], 2, [0, -1, 0, -1]);
  s.sequence(m71, 'lower', 1, 1, [0, 5, 0, 5], 2, [0, -1, 0, -1]);
  s.add({
    id: s.id,
    kind: 'fingerBox',
    glyphs: ['slash', 'slash', 'slash', 'slash'],
    from: { event: upper[0].id },
    to: { event: upper[3].id }
  });
  const m86 = s.measure(86, 3, { systemBreak: true, meter: [3, 4] });
  const long = s.event(m86, 'upper', 0, 3, 5, { grace: [pitch(5, 1)] });
  s.glyph(long, 'doubleArch');
  let firstLower: GuzhengEvent | undefined;
  let lastLower: GuzhengEvent | undefined;
  for (let beat = 0; beat < 3; beat++) {
    const group = s.sequence(m86, 'lower', beat, 1, [6, 1, 2, 3, 5], 2, [-2, -1, -1, -1, -1]);
    s.tuplet(group);
    if (!firstLower) firstLower = group[0];
    lastLower = group[4];
  }
  s.slur([firstLower!, lastLower!]);
  return {
    score: s.score,
    label: '第 4–5 页 · 指法框与交错休止',
    description: '选取第 65–66、71、86 小节。核对交错休止、指法框、渐强、变拍与下声部的五连音。'
  };
}

function endings(): Excerpt {
  const s = new Study('战台风 · 第一、第二结尾');
  for (let i = 134; i <= 139; i++) {
    const m = s.measure(i, 2, { repeatEnd: i === 135 });
    if (i === 134) {
      s.sequence(m, 'upper', 0, 1, [3, 2], 1, [-1, -1]);
      s.sequence(m, 'upper', 1, 1, [3, 5], 1, [-1, -1]);
      s.add({
        id: s.id,
        kind: 'hairpin',
        side: 'below',
        direction: 'crescendo',
        from: pos(m, 0),
        to: pos(m, 2)
      });
    } else if (i === 135) {
      const first = s.event(m, 'upper', 0, 1, [pitch(6, -1)]);
      s.glyph(first, 'accent');
      s.event(m, 'upper', 1, 1, [pitch(6, -2)]);
      s.add({ id: s.id, kind: 'ending', label: 'I.', from: pos(m, 0), to: pos(m, 2) });
    } else {
      const u = i === 137 ? [1, 2] : [6, 6];
      for (let beat = 0; beat < 2; beat++) {
        const upper = s.sequence(
          m,
          'upper',
          beat,
          1,
          [u[beat], 0, u[beat], 0],
          2,
          i === 137 ? [-1, 0, 0, 0] : [-2, 0, -1, 0]
        );
        s.sequence(m, 'lower', beat, 1, [0, u[beat], 0, u[beat]], 2, i === 137 ? [] : [0, -1, 0, -1]);
        if (i === 136 && beat === 0) {
          s.add({
            id: s.id,
            kind: 'fingerBox',
            glyphs: ['arch', 'slash', 'slash', 'slash'],
            from: { event: upper[0].id },
            to: { event: upper[3].id }
          });
          s.label(upper[0], 'f', 'below');
        }
      }
    }
    if (i <= 135) {
      s.event(m, 'lower', 0, 1, [pitch(1, -2)]);
      s.event(m, 'lower', 1, 1, 0);
    }
  }
  const measures = s.score.measures;
  s.add({
    id: s.id,
    kind: 'ending',
    label: 'II.',
    closed: false,
    from: pos(measures[2], 0),
    to: pos(measures[4], 2)
  });
  return {
    score: s.score,
    label: '第 7 页 · 反复与两种结尾',
    description:
      '第 134–139 小节摘录。第一小节的渐强承接底本上一行。第一房闭合，第二房开口；调窄宽度可检查结尾括线换行。'
  };
}

function fastGroup(
  s: Study,
  m: GuzhengMeasure,
  voice: Voice,
  at: number,
  span: number,
  digits: string,
  octave = -2
): GuzhengEvent[] {
  const degrees = digits.split('').map(Number);
  const octaves = degrees.map((_, i) => octave + Math.floor(i / 5));
  const group = s.sequence(m, voice, at, span, degrees, 3, octaves);
  s.tuplet(group);
  return group;
}

function slowSection(): Excerpt {
  const s = new Study('战台风 · 从渐慢到慢板');
  const source = (e: GuzhengEvent) => ({ event: e.id });
  const waveFinger = (e: GuzhengEvent) => {
    s.glyph(e, 'vibrato');
    s.glyph(e, 'corner');
  };
  const chordAndRests = (m: GuzhengMeasure, pitches: GuzhengPitch[]) => {
    const chord = s.event(m, 'lower', 0, 1, pitches);
    s.add({ id: s.id, kind: 'arpeggio', from: source(chord) });
    for (let beat = 1; beat < 4; beat++) s.event(m, 'lower', beat, 1, 0);
  };
  const beam = (a: GuzhengEvent, b: GuzhengEvent) =>
    s.add({ id: s.id, kind: 'beam', levels: 1, from: source(a), to: source(b) });
  const circle = (e: GuzhengEvent, value: number, octave: number) =>
    s.add({ id: s.id, kind: 'pitchLabel', from: source(e), pitch: pitch(value, octave, 'circle') });

  const m163 = s.measure(163, 2);
  s.event(m163, 'upper', 0, 1, 0);
  const fifteen = fastGroup(s, m163, 'upper', 1, 1, '123561235612356', -1);
  s.label(fifteen[0], 'rit.');
  s.glyph(fifteen[14], 'fermata');
  s.label(fifteen[14], 'p', 'below');
  s.add({ id: s.id, kind: 'hairpin', direction: 'diminuendo', from: pos(m163, 0), to: source(fifteen[14]) });
  s.add({
    id: s.id,
    kind: 'diagram',
    from: pos(m163, 0, 'lower'),
    to: pos(m163, 0.72, 'lower'),
    points: [
      { x: 0, y: 0.4, pitch: pitch(5, -2) },
      { x: 1, y: -0.4, pitch: pitch(2, 1, 'parentheses'), join: 'stairs' }
    ]
  });
  s.glyph(s.event(m163, 'lower', 1, 1, 0), 'fermata');

  const m164 = s.measure(164, 4, { meter: [4, 4], systemBreak: true });
  const head = s.event(m164, 'upper', 0, 1.5, [pitch(1, 1)], {
    grace: [pitch(1, 2), pitch(6, 1), pitch(5, 1), pitch(3, 1), pitch(2, 1), pitch(1, 1)],
    dots: 1,
    graceBeams: 3
  });
  s.label(head, '慢速 自豪地');
  s.label(head, 'mf', 'below');
  s.glyph(head, 'boxStroke');
  s.glyph(s.event(m164, 'upper', 1.5, 0.5, [pitch(2, 1)]), 'corner');
  const group164 = s.sequence(m164, 'upper', 2, 1, [3, 5], 1, [1, 1]);
  s.glyph(group164[0], 'slash');
  waveFinger(group164[1]);
  s.glyph(s.event(m164, 'upper', 3, 1, 6), 'slash');
  chordAndRests(m164, [pitch(1, -1), pitch(5, -1), pitch(1)]);

  const m165 = s.measure(165, 4);
  const long165 = s.event(m165, 'upper', 0, 3, 5, { grace: [pitch(5, -1)] });
  s.glyph(long165, 'boxStroke');
  s.slur([long165, s.event(m165, 'upper', 3, 1, 3)]);
  fastGroup(s, m165, 'lower', 0, 3, '1235612356123561235');
  s.event(m165, 'lower', 3, 1, 0);

  const m166 = s.measure(166, 4);
  s.glyph(s.event(m166, 'upper', 0, 1.5, [pitch(3, 1)], { grace: [pitch(3)], dots: 1 }), 'boxStroke');
  waveFinger(s.event(m166, 'upper', 1.5, 0.5, [pitch(6, 1)]));
  const g166a = s.sequence(m166, 'upper', 2, 1, [5, 6], 1, [1, 1]);
  s.glyph(g166a[0], 'slash');
  waveFinger(g166a[1]);
  const g166b = s.sequence(m166, 'upper', 3, 1, [3, 2], 1, [1, 1]);
  s.glyph(g166b[0], 'slash');
  s.glyph(g166b[1], 'corner');
  chordAndRests(m166, [pitch(3, -1), pitch(6, -1), pitch(3)]);

  const m167 = s.measure(167, 4, { systemBreak: true });
  const long167 = s.event(m167, 'upper', 0, 3, [pitch(1, 1)], { grace: [pitch(1)] });
  s.glyph(long167, 'boxStroke');
  s.slur([long167, s.event(m167, 'upper', 3, 1, 6)]);
  fastGroup(s, m167, 'lower', 0, 3, '1235612356123561235');
  s.event(m167, 'lower', 3, 1, [pitch(6, -1)]);

  const m168 = s.measure(168, 4);
  s.glyph(s.event(m168, 'upper', 0, 1.5, [pitch(1, 1)], { dots: 1, grace: [pitch(1)] }), 'boxStroke');
  s.glyph(s.event(m168, 'upper', 1.5, 0.5, [pitch(2, 1)]), 'corner');
  s.event(m168, 'upper', 2, 1, [pitch(3, 1)]);
  circle(s.event(m168, 'upper', 3, 1, [pitch(6), pitch(6, 1)]), 5, 1);
  chordAndRests(m168, [pitch(1, -1), pitch(5, -1), pitch(1)]);

  const m169 = s.measure(169, 4, { systemBreak: true });
  const ornament = s.event(m169, 'upper', 0, 0.5, [pitch(5, 1)], {
    grace: [pitch(1, 2), pitch(6, 1)],
    graceBeams: 2
  });
  s.glyph(ornament, 'slash');
  const six = s.event(m169, 'upper', 0.5, 0.5, [pitch(6, 1)]);
  waveFinger(six);
  beam(ornament, six);
  const g169 = s.sequence(m169, 'upper', 1, 1, [3, 2], 1, [1, 1]);
  s.glyph(g169[0], 'slash');
  s.glyph(g169[1], 'corner');
  const dotted = s.event(m169, 'upper', 2, 1.5, [pitch(3, 1)], { grace: [pitch(3)], dots: 1 });
  s.glyph(dotted, 'boxStroke');
  s.slur([dotted, s.event(m169, 'upper', 3.5, 0.5, [pitch(3, 1)])]);
  s.event(m169, 'lower', 0, 1, 0);
  s.event(m169, 'lower', 1, 1, 0);
  const seventeen = fastGroup(s, m169, 'lower', 2, 2, '12356123561235612');

  const m170 = s.measure(170, 4);
  const lead = s.event(m170, 'upper', 0, 0.5, 6);
  s.glyph(lead, 'slash');
  const firstFive = s.sequence(m170, 'upper', 0.5, 0.5, [6, 5, 3, 2, 1], 3, [1, 1, 1, 1, 1]);
  s.tuplet(firstFive);
  beam(lead, firstFive[4]);
  const g170a = s.sequence(m170, 'upper', 1, 1, [5, 6], 1);
  s.glyph(g170a[0], 'slash');
  waveFinger(g170a[1]);
  const g170b = s.sequence(m170, 'upper', 2, 1, [3, 5], 1, [1, 1]);
  s.glyph(g170b[0], 'slash');
  waveFinger(g170b[1]);
  const two = s.event(m170, 'upper', 3, 0.5, [pitch(2, 1)]);
  s.glyph(two, 'slash');
  const secondFive = s.sequence(m170, 'upper', 3.5, 0.5, [1, 6, 5, 3, 2], 3, [2, 1, 1, 1, 1]);
  s.tuplet(secondFive);
  beam(two, secondFive[4]);
  const g170bass = s.sequence(m170, 'lower', 0, 1, [3, 0], 1, [1, 0]);
  s.slur([seventeen[0], g170bass[0]]);
  for (let beat = 1; beat < 4; beat++) s.event(m170, 'lower', beat, 1, 0);

  const m171 = s.measure(171, 4, { systemBreak: true });
  circle(s.event(m171, 'upper', 0, 1.5, [pitch(1, 1)], { dots: 1 }), 6, 0);
  const nine = fastGroup(s, m171, 'upper', 1.5, 0.5, '123561235');
  const next = s.event(m171, 'upper', 2, 1.5, 1, { dots: 1 });
  circle(next, 6, -1);
  s.slur([nine[0], next]);
  const ten = s.sequence(
    m171,
    'upper',
    3.5,
    0.5,
    [1, 6, 5, 3, 2, 1, 6, 5, 3, 2],
    3,
    [2, 1, 1, 1, 1, 1, 0, 0, 0, 0]
  );
  s.tuplet(ten);
  for (let beat = 0; beat < 4; beat++) {
    s.event(m171, 'lower', beat, 1, 0, { restDisplayAt: beat % 2 ? beat + 0.5 : beat });
  }

  const m172 = s.measure(172, 4);
  const final = s.event(m172, 'upper', 0, 1.5, 1, { grace: [pitch(1, -1)], dots: 1 });
  s.glyph(final, 'boxStroke');
  s.slur([ten[0], final]);
  s.event(m172, 'upper', 1.5, 0.5, 2);
  s.sequence(m172, 'upper', 2, 1, [3, 5], 1);
  s.event(m172, 'upper', 3, 1, [pitch(6, -1)]);
  s.event(m172, 'lower', 0, 1.5, [pitch(1, -2)], { dots: 1 });
  s.event(m172, 'lower', 1.5, 0.5, 0);
  s.event(m172, 'lower', 2, 1, 0);
  s.event(m172, 'lower', 3, 1, 0);
  return {
    score: s.score,
    noteHeight: 17,
    label: '第 8 页 · 慢板与长音组',
    description:
      '第 163–172 小节。慢板录入双手旋律、装饰音、符号与长音组，包含第 169–170 小节左手十七音组的跨小节乐句线、第 171 小节的两个附点音和圈数字。'
  };
}

function continuations(): Excerpt {
  const s = new Study('战台风 · 持续技法与跨行');
  const m178 = s.measure(178, 4);
  const first = s.event(m178, 'upper', 0, 0.5, [pitch(6, -2), pitch(6, -1)], { beams: 1 });
  s.glyph(first, 'vibrato');
  const five = s.sequence(m178, 'upper', 0.5, 0.5, [5, 3, 2, 1, 6], 3, [0, 0, 0, 0, -1]);
  s.add({ id: s.id, kind: 'beam', levels: 1, from: { event: first.id }, to: { event: five[4].id } });
  s.tuplet(five);
  for (const [at, degrees, octaves] of [
    [1, [5, 6], [-1, -1]],
    [2, [1, 2], [0, 0]]
  ] as const) {
    const pair = s.sequence(m178, 'upper', at, 1, [...degrees], 1, [...octaves]);
    s.glyph(pair[0], 'slash');
    s.glyph(pair[1], 'corner');
  }
  s.glyph(s.event(m178, 'upper', 3, 1, [pitch(6, -1)]), 'slash');
  for (let at = 0; at < 4; at++) s.event(m178, 'lower', at, 1, 0);

  const m179 = s.measure(179, 4);
  const dashStart = s.event(m179, 'upper', 0, 2, [pitch(5, 1)]);
  const repeat = s.sequence(m179, 'upper', 2, 1, [5, 6], 1, [1, 1]);
  s.slur([dashStart, repeat[0]]);
  s.sequence(m179, 'upper', 3, 1, [3, 2], 1, [1, 1]);
  const run = fastGroup(s, m179, 'lower', 0, 2, '12356123561235612');
  const landing = s.event(m179, 'lower', 2, 1, [pitch(3, 1)]);
  s.slur([run[0], landing]);
  s.event(m179, 'lower', 3, 1, 0);

  // 各和弦按自下至上的书写顺序录入，八度点是每个成员自身的属性。
  const a = [pitch(1, -1), pitch(5, -1), pitch(1)];
  const b = [pitch(3, -2), pitch(1, -1), pitch(3, -1)];
  const c = [pitch(5, -2), pitch(2, -1), pitch(5, -1)];
  const d = [pitch(6, -2), pitch(3, -1), pitch(6, -1)];
  const e = [pitch(6, -1), pitch(3), pitch(6)];
  const f = [pitch(5, -1), pitch(2), pitch(5)];
  const g = [pitch(3, -1), pitch(1), pitch(3)];
  const j = [pitch(2, -1), pitch(6, -1), pitch(2)];
  function chord(m: GuzhengMeasure, at: number, duration: number, pitches: GuzhengPitch[], arp = false) {
    const ev = s.event(m, 'lower', at, duration, pitches, { dots: duration === 1.5 ? 1 : 0 });
    if (arp) s.add({ id: s.id, kind: 'arpeggio', from: { event: ev.id } });
    return ev;
  }
  function beam(events: GuzhengEvent[]) {
    s.add({ id: s.id, kind: 'beam', levels: 1, from: { event: events[0].id }, to: { event: events[1].id } });
  }
  function dottedBass(m: GuzhengMeasure) {
    chord(m, 0, 1.5, a, true);
    chord(m, 1.5, 0.5, b);
    chord(m, 2, 1, c);
    chord(m, 3, 1, d);
  }
  function movingBass(m: GuzhengMeasure, at: number) {
    beam([chord(m, at, 0.5, f), chord(m, at + 0.5, 0.5, e)]);
    beam([chord(m, at + 1, 0.5, g), chord(m, at + 1.5, 0.5, j)]);
  }
  const m180 = s.measure(180, 4);
  s.event(m180, 'upper', 0, 3, [pitch(1, 1)]);
  const tieStart = s.event(m180, 'upper', 3, 1, 6);
  dottedBass(m180);
  const m181 = s.measure(181, 4, { systemBreak: true });
  const tieEnd = s.event(m181, 'upper', 0, 1, 6);
  s.add({ id: s.id, kind: 'tie', from: { event: tieStart.id }, to: { event: tieEnd.id } });
  s.event(m181, 'upper', 1, 1, [pitch(6, 1)]);
  s.sequence(m181, 'upper', 2, 1, [5, 6], 1, [1, 1]);
  s.sequence(m181, 'upper', 3, 1, [3, 2], 1, [1, 1]);
  chord(m181, 0, 1, d, true);
  chord(m181, 1, 1, e, true);
  movingBass(m181, 2);

  const m182 = s.measure(182, 4);
  s.event(m182, 'upper', 0, 3, [pitch(1, 1)]);
  s.event(m182, 'upper', 3, 1, 6);
  dottedBass(m182);
  const m183 = s.measure(183, 4);
  s.event(m183, 'upper', 0, 1.5, [pitch(1, 1)], { dots: 1 });
  s.event(m183, 'upper', 1.5, 0.5, [pitch(2, 1)]);
  s.event(m183, 'upper', 2, 1, [pitch(3, 1)]);
  s.event(m183, 'upper', 3, 1, [pitch(6, 1)]);
  chord(m183, 0, 1.5, a, true);
  chord(m183, 1.5, 0.5, j);
  chord(m183, 2, 1, g);
  chord(m183, 3, 1, e, true);

  const m184 = s.measure(184, 4, { systemBreak: true });
  s.sequence(m184, 'upper', 0, 1, [5, 6], 1, [1, 1]);
  s.sequence(m184, 'upper', 1, 1, [3, 2], 1, [1, 1]);
  s.event(m184, 'upper', 2, 2, [pitch(3, 1)]);
  movingBass(m184, 0);
  chord(m184, 2, 2, g, true);
  const m185 = s.measure(185, 4);
  s.label(s.event(m185, 'upper', 0, 1, 6), '渐慢');
  s.sequence(m185, 'upper', 1, 1, [5, 6], 1);
  s.sequence(m185, 'upper', 2, 1, [1, 2], 1, [1, 1]);
  const finish = s.event(m185, 'upper', 3, 1, 6);
  s.glyph(finish, 'fermata');
  chord(m185, 0, 1, d, true);
  beam([chord(m185, 1, 0.5, c), chord(m185, 1.5, 0.5, d)]);
  beam([chord(m185, 2, 0.5, a), chord(m185, 2.5, 0.5, j)]);
  s.glyph(chord(m185, 3, 1, d, true), 'fermata');
  s.add({
    id: 'three-system-dash',
    kind: 'dashed',
    systemGlyph: 'boxStroke',
    from: { event: dashStart.id },
    to: { event: finish.id, edge: 'end' }
  });
  return {
    score: s.score,
    label: '第 9 页 · 跨三行虚线',
    description:
      '第 178–185 小节摘录。核对 179 小节下行谱表的 17 音组、落音与休止，及贯穿三个系统的技法记号。'
  };
}

export const excerpts: Excerpt[] = [
  bookends[0],
  opening(),
  storm(),
  patterns(),
  bookends[1],
  endings(),
  slowSection(),
  continuations(),
  bookends[2]
];
