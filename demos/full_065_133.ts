import { Study, pitch, pos } from './guzheng_excerpts';
import { GuzhengEvent, GuzhengMeasure, GuzhengGlyph } from '../src/guzheng_score';

type Staff = 'upper' | 'lower';

/** 第4–6页，从第65小节第一组指法框至第133小节跨行渐强。 */
export function part2(s: Study): void {
  const bars = new Map<number, GuzhengMeasure>();
  for (let n = 65; n <= 133; n++) {
    const m = s.measure(n, n === 86 ? 3 : 2);
    if (n === 86) m.meter = [3, 4];
    if (n === 87) m.meter = [2, 4];
    if ([67, 112, 114, 129].includes(n)) m.repeatStart = true;
    if ([68, 113, 115].includes(n)) m.repeatEnd = true;
    bars.set(n, m);
  }

  function note(
    n: number,
    staff: Staff,
    at: number,
    duration: number,
    degree: number,
    octave = 0,
    options: Partial<GuzhengEvent> = {}
  ) {
    return s.event(bars.get(n)!, staff, at, duration, degree ? [pitch(degree, octave)] : 0, options);
  }
  function chord(
    n: number,
    at: number,
    duration: number,
    degree: number,
    low: number,
    staff: Staff = 'upper',
    options: Partial<GuzhengEvent> = {}
  ) {
    return s.event(bars.get(n)!, staff, at, duration, [pitch(degree, low), pitch(degree, low + 1)], options);
  }
  function group(
    n: number,
    staff: Staff,
    at: number,
    span: number,
    digits: string,
    levels: number,
    octaves: number[] = []
  ) {
    return s.sequence(bars.get(n)!, staff, at, span, digits.split('').map(Number), levels, octaves);
  }
  function beam(items: GuzhengEvent[], levels = 1) {
    s.add({
      id: s.id,
      kind: 'beam',
      levels,
      from: { event: items[0].id },
      to: { event: items[items.length - 1].id }
    });
  }
  function box(items: GuzhengEvent[], glyphs: GuzhengGlyph[]) {
    s.add({
      id: s.id,
      kind: 'fingerBox',
      glyphs,
      from: { event: items[0].id },
      to: { event: items[items.length - 1].id }
    });
  }
  function restPair(n: number) {
    note(n, 'lower', 0, 1, 0);
    note(n, 'lower', 1, 1, 0);
  }
  function bass(n: number) {
    note(n, 'lower', 0, 1, 1, -2);
    note(n, 'lower', 1, 1, 0);
  }
  function dashedBeat(n: number, staff: Staff, at: number) {
    return s.event(bars.get(n)!, staff, at, 1, '-');
  }
  function crescendo(n: number, at: number, endMeasure: number, endAt: number) {
    s.add({
      id: s.id,
      kind: 'hairpin',
      direction: 'crescendo',
      side: 'below',
      from: pos(bars.get(n)!, at),
      to: { measure: 'm' + endMeasure, at: endAt, staff: 'upper' }
    });
  }
  function dottedPair(n: number, at: number, d1: number, d2: number, oct1: number, oct2: number) {
    const a = note(n, 'upper', at, 0.75, d1, oct1, { dots: 1 });
    const b = note(n, 'upper', at + 0.75, 0.25, d2, oct2, { beams: 2 });
    beam([a, b]);
    return [a, b];
  }
  const boxStrokes: GuzhengGlyph[] = ['archedCorner', 'corner', 'reverseCorner', 'corner'];
  const slashStrokes: GuzhengGlyph[] = ['slash', 'slash', 'slash', 'slash'];

  for (const n of [65, 66]) {
    const tones = n === 65 ? [1, 3] : [5, 6];
    tones.forEach((degree, i) => {
      const events = group(n, 'upper', i, 1, String(degree).repeat(4), 2, [-2, -1, -1, -1]);
      if (n === 65 && i === 0) box(events, boxStrokes);
      note(n, 'lower', i, 1, 1, -2);
    });
  }
  crescendo(65, 0, 66, 2);
  const grace67 = note(67, 'upper', 0, 1, 1, 0, { grace: [pitch(1, -1)], graceBeams: 1 });
  s.glyph(grace67, 'boxStroke');
  s.glyph(grace67, 'doubleArch');
  dashedBeat(67, 'upper', 1);
  note(67, 'lower', 0, 1, 0);
  s.add({
    id: s.id,
    kind: 'diagram',
    from: pos(bars.get(67)!, 1, 'lower'),
    to: pos(bars.get(67)!, 1.88, 'lower'),
    points: [
      { x: 0, y: -0.65, pitch: pitch(5, 1, 'parentheses') },
      { x: 1, y: 0.65, pitch: pitch(2, -2, 'parentheses'), join: 'wave' }
    ]
  });
  const tie68 = note(68, 'upper', 0, 1, 1);
  s.add({ id: s.id, kind: 'tie', from: { event: grace67.id }, to: { event: tie68.id } });
  const pattern68 = dottedPair(68, 1, 3, 5, -1, -1);
  s.glyph(pattern68[0], 'arch');
  s.glyph(pattern68[1], 'slash');
  note(68, 'lower', 0, 1, 1, -2);
  dashedBeat(68, 'lower', 1);
  for (const n of [69, 70]) {
    const opening = dottedPair(n, 0, 1, 5, 0, -1);
    const ending = group(n, 'upper', 1, 1, '35', 1, [-1, -1]);
    if (n === 69) {
      s.glyph(opening[0], 'corner');
      s.glyph(opening[1], 'slash');
      s.glyph(ending[0], 'arch');
      s.glyph(ending[1], 'slash');
    }
    restPair(n);
  }
  for (const n of [71, 72]) {
    for (const at of [0, 1]) {
      const upper = group(n, 'upper', at, 1, '1030', 2, [0, 0, -1, 0]);
      group(n, 'lower', at, 1, '0505', 2, [0, -1, 0, -1]);
      if (n === 71 && at === 0) box(upper, slashStrokes);
    }
  }
  for (const n of [73, 75]) {
    chord(n, 0, 1, 6, -2);
    group(n, 'upper', 1, 1, '1010', 2);
    note(n, 'lower', 0, 1, 0);
    group(n, 'lower', 1, 1, '0202', 2);
  }
  for (const n of [74, 76]) {
    const d = n === 74 ? 6 : 3;
    const upperOctave = n === 74 ? -1 : 0;
    const a = chord(n, 0, 0.5, d, upperOctave - 1);
    const pair = group(n, 'upper', 0.5, 0.5, String(d).repeat(2), 2, [upperOctave, upperOctave]);
    beam([a, pair[1]]);
    group(n, 'upper', 1, 1, String(d).repeat(2), 1, [upperOctave, upperOctave]);
    restPair(n);
  }
  for (let n = 77; n <= 80; n++) {
    for (const at of [0, 1]) {
      group(n, 'upper', at, 1, n < 79 ? '3010' : '3030', 2);
      group(n, 'lower', at, 1, '0202', 2);
    }
  }
  chord(81, 0, 1, 5, -1);
  dottedPair(81, 1, 3, 5, 0, 0);
  restPair(81);

  // Each triplet occupies half a beat. The first beam also covers the chord,
  // and the outer slur continues to the following eighth-note onset.
  const triplets = [
    { ch: 6, low: -1, tri: '321', oct: [1, 1, 1], tail: '56', tailOct: [0, 0], bass: 1 },
    { ch: 1, low: 0, tri: '532', oct: [1, 1, 1], tail: '61', tailOct: [0, 1], bass: 3 },
    { ch: 2, low: 0, tri: '653', oct: [1, 1, 1], tail: '12', tailOct: [1, 1], bass: 5 },
    { ch: 3, low: 0, tri: '165', oct: [2, 1, 1], tail: '23', tailOct: [1, 1], bass: 6 }
  ];
  triplets.forEach((r, i) => {
    const n = 82 + i;
    const a = chord(n, 0, 0.5, r.ch, r.low);
    const tri = group(n, 'upper', 0.5, 0.5, r.tri, 2, r.oct);
    beam([a, tri[2]]);
    s.tuplet(tri);
    const tail = group(n, 'upper', 1, 1, r.tail, 1, r.tailOct);
    s.slur([tri[0], tail[0]]);
    chord(n, 0, 1, r.bass, -2, 'lower');
    note(n, 'lower', 1, 1, 0);
  });
  const first86 = note(86, 'upper', 0, 1, 5, 1, { grace: [pitch(5)], graceBeams: 1 });
  s.glyph(first86, 'boxStroke');
  s.glyph(first86, 'doubleArch');
  dashedBeat(86, 'upper', 1);
  dashedBeat(86, 'upper', 2);
  const all86: GuzhengEvent[] = [];
  for (let beat = 0; beat < 3; beat++) {
    const oct = beat === 0 ? [-2, -1, -1, -1, -1] : beat === 1 ? [-1, 0, 0, 0, 0] : [0, 1, 1, 1, 1];
    const events = group(86, 'lower', beat, 1, '61235', 2, oct);
    s.tuplet(events);
    all86.push(...events);
  }
  s.slur(all86);

  for (let n = 87; n <= 90; n++) {
    const first = n % 2 === 1 ? 3 : 1;
    const second = n % 2 === 1 ? 5 : 2;
    const low = n <= 88 ? 0 : -1;
    const a = chord(n, 0, 0.75, first, low, 'upper', { dots: 1 });
    const b = chord(n, 0.75, 0.25, second, low, 'upper', { beams: 2 });
    beam([a, b]);
    const c = chord(n, 1, 1, 6, n === 88 || n === 90 ? low - 1 : low);
    s.glyph(c, 'accent');
    restPair(n);
  }
  for (const n of [91, 92]) {
    for (const at of [0, 1]) {
      const a = group(n, 'upper', at, 1, '6030', 2, [1, 0, 1, 0]);
      group(n, 'lower', at, 1, '0505', 2, [0, 1, 0, 1]);
      if (n === 91 && at === 0) box(a, slashStrokes);
    }
  }
  const descending = [
    ['6050', '3020', '0605', '0302', [1, 1, 1, 1]],
    ['1060', '5030', '0106', '0503', [1, 0, 0, 0]],
    ['2010', '6050', '0201', '0605', [0, 0, -1, -1]],
    ['3020', '1060', '0302', '0106', [-1, -1, -1, -2]],
    ['5030', '2010', '0503', '0201', [-2, -2, -2, -2]]
  ] as const;
  descending.forEach(([u1, u2, l1, l2, oct], i) => {
    [u1, u2].forEach((d, b) => group(93 + i, 'upper', b, 1, d, 2, [oct[2 * b], 0, oct[2 * b + 1], 0]));
    [l1, l2].forEach((d, b) => group(93 + i, 'lower', b, 1, d, 2, [0, oct[2 * b], 0, oct[2 * b + 1]]));
  });
  for (const n of [98, 99]) {
    const held = note(n, 'upper', 0, 1, 6, n === 98 ? -2 : -1);
    s.glyph(held, 'barredParentheses');
    s.glyph(held, 'fermata');
    s.glyph(held, 'boxStroke');
    dashedBeat(n, 'upper', 1);
    note(n, 'lower', 0, 1, 0);
    s.glyph(note(n, 'lower', 1, 1, 0), 'fermata');
  }

  const repeatTones = [
    '66',
    '12',
    '66',
    '66',
    '66',
    '12',
    '33',
    '33',
    '32',
    '12',
    '32',
    '35',
    '66',
    '66',
    '22',
    '22',
    '66',
    '12',
    '66',
    '66',
    '66',
    '12',
    '33',
    '33',
    '32',
    '12',
    '32',
    '35'
  ];
  repeatTones.forEach((pair, i) => {
    const n = 100 + i;
    for (let beat = 0; beat < 2; beat++) {
      const dot = n < 112 && pair[beat] === '6' ? -1 : n >= 116 && pair[beat] !== '6' ? 1 : 0;
      const notes = group(n, 'upper', beat, 1, pair[beat].repeat(4), 2, [dot - 1, dot, dot, dot]);
      if (n === 100 && beat === 0) {
        s.label(notes[0], 'mf', 'below');
        box(notes, boxStrokes);
      }
      if (n >= 112 && n <= 115) {
        const label = n >= 114 ? 1 : beat === 0 ? 5 : 6;
        notes
          .slice(1)
          .forEach((ev) =>
            s.add({ id: s.id, kind: 'pitchLabel', from: { event: ev.id }, pitch: pitch(label, 0, 'circle') })
          );
      }
      if (n === 116 && beat === 0) s.label(notes[0], 'f', 'below');
      if (n === 127 && beat === 1) s.label(notes[1], 'ff', 'below');
    }
    if (n < 112) {
      s.event(bars.get(n)!, 'lower', 0, 1, [pitch(1, -2), pitch(3, -2)]);
      note(n, 'lower', 1, 1, 0);
    } else if (n <= 115) {
      restPair(n);
    } else {
      // 括号起音及阶梯连接保留为原谱图形，低音 1 的终点连到第二拍。
      const m = bars.get(n)!;
      s.add({
        id: s.id,
        kind: 'diagram',
        from: pos(m, 0, 'lower'),
        to: pos(m, 0.42, 'lower'),
        points: [
          { x: 0, y: -0.8, pitch: pitch(1, -1, 'parentheses') },
          { x: 1, y: 0.4, pitch: pitch(1, -2), join: 'stairs' }
        ]
      });
      const target = note(n, 'lower', 1, 1, 1, -2);
      s.add({ id: s.id, kind: 'tie', from: pos(m, 0.42, 'lower'), to: { event: target.id } });
    }
  });
  crescendo(125, 1, 127, 1.25);

  const run128: [Staff, string, string, number[], number[]][] = [
    ['upper', '16532165', '32165321', [1, 1, 1, 1, 1, 1, 0, 0], [0, 0, 0, -1, -1, -1, -1, -1]],
    ['lower', '53216532', '16532165', [1, 1, 1, 1, 0, 0, 0, 0], [0, -1, -1, -1, -1, -1, -2, -2]]
  ];
  run128.forEach(([staff, d1, d2, oct1, oct2]) => {
    const first = group(128, staff, 0, 1, d1, 3, oct1),
      last = group(128, staff, 1, 1, d2, 3, oct2);
    s.slur([first[0], last[7]]);
  });
  for (const n of [129, 131]) {
    const a = note(n, 'upper', 0, 1, 6, -2);
    s.glyph(a, 'accent');
    if (n === 129) s.label(a, 'p', 'below');
    dottedPair(n, 1, 1, 2, -1, -1);
    bass(n);
  }
  for (const n of [130, 132]) {
    const d = n === 130 ? 6 : 3,
      oct = n === 130 ? -2 : -1;
    s.glyph(note(n, 'upper', 0, 1, d, oct), 'accent');
    const b = note(n, 'upper', 1, 1, d, oct);
    if (n === 132) s.glyph(b, 'accent');
    bass(n);
  }
  s.glyph(dottedPair(133, 0, 3, 2, -1, -1)[0], 'accent');
  group(133, 'upper', 1, 1, '12', 1, [-1, -1]);
  bass(133);
  crescendo(133, 0, 134, 2);
}
