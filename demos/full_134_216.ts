// 按原谱第 7–10 页录入，已在专题谱例中校对的区段由总谱装配器合入。
import { Study, pitch, pos } from './guzheng_excerpts';
import { GuzhengEvent, GuzhengMeasure, GuzhengPitch } from '../src/guzheng_score';

type Voice = 'upper' | 'lower';

export function part3(s: Study): void {
  const ms = new Map<number, GuzhengMeasure>();
  function measure(n: number, duration = 2, options: Partial<GuzhengMeasure> = {}) {
    const m = s.measure(n, duration, options);
    ms.set(n, m);
    return m;
  }
  const at = (e: GuzhengEvent) => ({ event: e.id });
  function beam(a: GuzhengEvent, b: GuzhengEvent, levels = 1) {
    s.add({ id: s.id, kind: 'beam', levels, from: at(a), to: at(b) });
  }
  function pair(
    m: GuzhengMeasure,
    voice: Voice,
    beat: number,
    values: number[],
    octaves: number[] = []
  ) {
    return s.sequence(m, voice, beat, 1, values, 1, octaves);
  }
  function chord(
    m: GuzhengMeasure,
    v: Voice,
    t: number,
    d: number,
    pitches: GuzhengPitch[],
    options: Partial<GuzhengEvent> = {}
  ) {
    return s.event(m, v, t, d, pitches, options);
  }
  const oct = (degree: number, lower: number) => [pitch(degree, lower), pitch(degree, lower + 1)];
  const bass52 = [pitch(5, -2), pitch(2, -1)];
  const bass31 = [pitch(3, -1), pitch(1)];
  const bass15 = [pitch(1, -1), pitch(5, -1)];
  const bass15deep = [pitch(1, -2), pitch(5, -2)];
  const bass26 = [pitch(2, -1), pitch(6, -1)];
  const rest = (m: GuzhengMeasure, v: Voice, t: number, d = 1) => s.event(m, v, t, d, 0);
  const par = (degree: number, octave: number) => pitch(degree, octave, 'parentheses');
  function sweep(
    m: GuzhengMeasure,
    v: Voice,
    t: number,
    end: number,
    start: GuzhengPitch,
    stop: GuzhengPitch,
    rises: boolean,
    line: 'wave' | 'stairs' = 'stairs'
  ) {
    s.add({
      id: s.id,
      kind: 'diagram',
      from: pos(m, t, v),
      to: pos(m, end, v),
      points: [
        { x: 0, y: rises ? 0 : -1.6, pitch: start },
        { x: 1, y: rises ? -1.6 : 0, pitch: stop, join: line }
      ]
    });
  }
  // 带减时线的落音参与本拍节奏，扫弦小音和连线锚到该实际事件。
  function beamedSweep(
    m: GuzhengMeasure,
    previous: GuzhengEvent,
    start: GuzhengPitch,
    landing: GuzhengPitch,
    line: 'stairs' | 'wave'
  ) {
    const target = chord(m, 'lower', 1.5, 0.5, [landing]);
    beam(previous, target);
    s.add({
      id: s.id,
      kind: 'diagram',
      from: pos(m, 1.25, 'lower'),
      to: at(target),
      points: [
        { x: 0, y: -1.6, pitch: start },
        { x: 1, y: 0, pitch: landing, join: line }
      ]
    });
  }
  // 每拍写成四个十六分音符，两手相错。每拍首音与第三音可处在不同八度。
  // 每行的两项分别是两拍的「音级、右手首音八度、第三音/左手八度」。
  type Beat = [number, number, number];
  const patterns: Array<[number, Beat, Beat]> = [
    [140, [6, -2, -1], [6, -2, -1]],
    [141, [1, -1, 0], [2, -1, 0]],
    [142, [3, -1, 0], [3, -1, 0]],
    [143, [3, -1, 0], [3, -1, 0]],
    [144, [3, -1, 0], [2, -1, 0]],
    [145, [1, -1, 0], [2, -1, 0]],
    [146, [3, -1, 0], [2, -1, 0]],
    [147, [3, -1, 0], [5, -1, 0]],
    [148, [6, -2, 0], [6, -1, 0]],
    [149, [1, 0, 1], [2, 0, 1]],
    [150, [6, -2, 0], [6, -1, 0]],
    [151, [6, -1, 0], [6, -1, 0]],
    [152, [6, -2, 0], [6, -1, 0]],
    [153, [1, 0, 1], [2, 0, 1]],
    [154, [3, -1, 1], [3, 0, 1]],
    [155, [3, 0, 1], [3, 0, 1]],
    [156, [3, -1, 1], [2, 0, 1]],
    [157, [1, 0, 1], [2, 0, 1]],
    [158, [3, -1, 1], [2, 0, 1]]
  ];
  function alternate(m: GuzhengMeasure, t: number, [degree, first, next]: Beat) {
    const top = s.sequence(m, 'upper', t, 1, [degree, 0, degree, 0], 2, [first, 0, next, 0]);
    s.sequence(m, 'lower', t, 1, [0, degree, 0, degree], 2, [0, next, 0, next]);
    return top;
  }
  patterns.forEach(([n, b1, b2]) => {
    const m = measure(n);
    [b1, b2].forEach((b, t) => {
      const top = alternate(m, t, b);
      const boxed = (t === 0 && [148, 150, 152, 154, 156, 158].includes(n)) || (t === 1 && n === 148);
      if (boxed)
        s.add({
          id: s.id,
          kind: 'fingerBox',
          from: at(top[0]),
          to: at(top[3]),
          glyphs: [t === 1 ? 'arch' : 'tripleArch', 'slash', 'slash', 'slash']
        });
      if (n === 152 && t === 0) s.label(top[0], 'ff', 'below');
    });
  });
  const m159 = measure(159);
  alternate(m159, 0, [3, 0, 1]);
  pair(m159, 'upper', 1, [5, 0]);
  beamedSweep(m159, rest(m159, 'lower', 1, 0.5), pitch(1, 1), pitch(1, -1), 'stairs');
  s.add({
    id: s.id,
    kind: 'hairpin',
    direction: 'crescendo',
    from: pos(ms.get(157)!, 0),
    to: pos(m159, 1.7)
  });

  const m160 = measure(160);
  const held160 = chord(m160, 'upper', 0, 2, [pitch(6, 1)], { grace: [pitch(6)] });
  s.glyph(held160, 'boxStroke');
  s.label(held160, 'fff', 'below');
  const m161 = measure(161);
  const held161 = chord(m161, 'upper', 0, 2, [pitch(6, 1)]);
  s.add({ id: s.id, kind: 'tie', from: at(held160), to: at(held161) });
  for (const m of [m160, m161]) {
    sweep(m, 'lower', 0, 0.72, par(1, -2), par(6, 0), true);
    sweep(m, 'lower', 1, 1.76, par(1, 1), par(2, -2), false);
  }
  const m162 = measure(162);
  rest(m162, 'upper', 0);
  sweep(m162, 'upper', 1, 1.72, pitch(3, -2), pitch(1, 1), true);
  sweep(m162, 'lower', 0, 0.72, par(1, -2), par(6, 0), true);
  rest(m162, 'lower', 1);

  s.add({
    id: s.id,
    kind: 'hairpin',
    direction: 'diminuendo',
    from: pos(m162, 0),
    to: { measure: 'm163', at: 1 + 14 / 15, staff: 'upper' }
  });
  const m173 = measure(173, 4);
  s.glyph(chord(m173, 'upper', 0, 4, [pitch(5, -1)], { grace: [pitch(5, -2)] }), 'boxStroke');
  [0, 5, 3, 2].forEach((d, i) => s.event(m173, 'lower', i, 1, d));
  const m174 = measure(174, 4);
  s.glyph(chord(m174, 'upper', 0, 1.5, [pitch(1)], { dots: 1, grace: [pitch(1, -1)] }), 'boxStroke');
  s.glyph(chord(m174, 'upper', 1.5, 0.5, [pitch(6, -1)]), 'corner');
  for (const [beat, digits, octaves] of [
    [2, [1, 6], [0, -1]],
    [3, [1, 2], [0, 0]]
  ] as const) {
    const p = pair(m174, 'upper', beat, [...digits], [...octaves]);
    s.glyph(p[0], 'slash');
    s.glyph(p[1], 'corner');
  }
  function dottedBass(m: GuzhengMeasure) {
    chord(m, 'lower', 0, 1.5, [pitch(1, -2)], { dots: 1 });
    rest(m, 'lower', 1.5, 0.5);
    rest(m, 'lower', 2);
    rest(m, 'lower', 3);
  }
  dottedBass(m174);
  const m175 = measure(175, 4);
  s.glyph(chord(m175, 'upper', 0, 4, [pitch(3)], { grace: [pitch(3, -1)] }), 'boxStroke');
  rest(m175, 'lower', 0);
  chord(m175, 'lower', 1, 1, [pitch(6, -1)]);
  s.event(m175, 'lower', 2, 1, 1);
  s.event(m175, 'lower', 3, 1, 2);
  const m176 = measure(176, 4);
  chord(m176, 'upper', 0, 0.5, oct(5, -1));
  const label3 = s.event(m176, 'upper', 0.5, 1, 3);
  s.add({ id: s.id, kind: 'pitchLabel', from: at(label3), pitch: pitch(2, 0, 'circle') });
  s.event(m176, 'upper', 1.5, 0.5, 6);
  const dotted176 = chord(m176, 'upper', 2, 0.75, oct(5, -1), { dots: 1 });
  const six176 = s.event(m176, 'upper', 2.75, 0.25, 6, { beams: 2 });
  beam(dotted176, six176);
  s.glyph(six176, 'corner');
  pair(m176, 'upper', 3, [3, 2]).forEach((e) => s.glyph(e, 'corner'));
  dottedBass(m176);
  const m177 = measure(177, 4);
  const low1 = chord(m177, 'upper', 0, 1, oct(1, -1));
  s.add({ id: s.id, kind: 'pitchLabel', from: at(low1), pitch: pitch(6, -1, 'circle') });
  beam(chord(m177, 'upper', 1, 0.5, oct(5, -1)), chord(m177, 'upper', 1.5, 0.5, oct(3, -1)));
  s.glyph(chord(m177, 'upper', 2, 1, oct(2, -1)), 'slideUp');
  s.glyph(pair(m177, 'upper', 3, [2, 1])[0], 'slideDown');
  for (let i = 0; i < 4; i++) rest(m177, 'lower', i);

  for (const n of [186, 187]) {
    const m = measure(n, 2, n === 186 ? { meter: [2, 4] } : {});
    for (let t = 0; t < 2; t++) {
      const c = chord(m, 'upper', t, 1, oct(5, -1));
      if (n === 186 && t === 0) s.label(c, '快速 紧张、愉快地');
      chord(m, 'lower', t, 1, bass52);
    }
  }
  function eighthPairs(n: number) {
    const m = measure(n, 2, { repeatStart: n === 204, repeatEnd: n === 205 });
    for (let t = 0; t < 2; t++) {
      if (n === 188 && t === 0) {
        const first = s.event(m, 'upper', t, 0.5, 5, {
          grace: [pitch(3, 1), pitch(2, 1), pitch(1, 1)],
          graceBeams: 2
        });
        beam(first, s.event(m, 'upper', t + 0.5, 0.5, 6));
      } else if (n === 205) pair(m, 'upper', t, [2, 3], [1, 1]);
      else pair(m, 'upper', t, [5, 6]);
      pair(m, 'lower', t, [5, 2], [-2, -1]);
    }
  }
  [188, 189].forEach(eighthPairs);
  // 再现段的半拍和弦+三连音。连音组与下一音之间另有乐句弧线。
  function tripletBar(
    m: GuzhengMeasure,
    ch: GuzhengPitch[],
    tr: number[],
    trOct: number[],
    ending: number[],
    endOct: number[],
    dynamic?: string
  ) {
    const lead = chord(m, 'upper', 0, 0.5, ch);
    const group = s.sequence(m, 'upper', 0.5, 0.5, tr, 2, trOct);
    beam(lead, group[2]);
    s.tuplet(group);
    const tail = pair(m, 'upper', 1, ending, endOct);
    s.slur([group[0], tail[0]]);
    if (dynamic) s.label(lead, dynamic, 'below');
  }
  const m190 = measure(190);
  tripletBar(m190, oct(5, -1), [1, 6, 5], [1, 0, 0], [2, 3], [0, 0]);
  chord(m190, 'lower', 0, 1, bass52);
  rest(m190, 'lower', 1);
  const m191 = measure(191);
  chord(m191, 'upper', 0, 1, oct(5, -1));
  s.event(m191, 'upper', 1, 1, 5);
  chord(m191, 'lower', 0, 1, bass52);
  rest(m191, 'lower', 1);
  const m192 = measure(192, 2, { repeatStart: true });
  const ch3 = chord(m192, 'upper', 0, 0.5, oct(3, 0));
  const short = s.sequence(m192, 'upper', 0.5, 0.5, [3, 2], 2, [1, 1]);
  beam(ch3, short[1]);
  chord(m192, 'upper', 1, 1, oct(1, 0));
  const m193 = measure(193);
  s.sequence(m193, 'upper', 0, 1, [6, 5, 3, 2], 2, [1, 1, 1, 1]);
  chord(m193, 'upper', 1, 1, oct(1, 0));
  for (const m of [m192, m193]) {
    chord(m, 'lower', 0, 1, bass31);
    chord(m, 'lower', 1, 1, bass15);
  }
  const m194 = measure(194);
  const first194 = chord(m194, 'upper', 0, 0.5, [pitch(3, 1), pitch(3, 1)]);
  const group194 = s.sequence(m194, 'upper', 0.5, 0.5, [3, 2], 2, [1, 1]);
  beam(first194, group194[1]);
  const one194 = chord(m194, 'upper', 1, 0.5, [pitch(1, 1)]);
  beam(one194, chord(m194, 'upper', 1.5, 0.5, oct(1, 0)));
  chord(m194, 'lower', 0, 1, bass31);
  beam(rest(m194, 'lower', 1, 0.5), chord(m194, 'lower', 1.5, 0.5, bass15));
  const m195 = measure(195, 2, { repeatEnd: true });
  pair(m195, 'upper', 0, [0, 6]);
  chord(m195, 'upper', 1, 1, oct(5, -1));
  rest(m195, 'lower', 0);
  chord(m195, 'lower', 1, 1, bass52);
  for (const n of [196, 198, 200, 202]) {
    const m = measure(n);
    const dynamic = n === 198 || n === 202 ? 'f' : n === 200 ? 'mf' : undefined;
    const ch = n < 200 ? 5 : 2,
      lower = n === 196 || n === 202 ? -1 : n === 198 ? -2 : 0;
    const high = n === 200 ? 1 : 0;
    tripletBar(
      m,
      oct(ch, lower),
      n < 200 ? [3, 2, 1] : [1, 6, 5],
      n < 200 ? (n === 196 ? [1, 1, 1] : [0, 0, 0]) : [1 + high, high, high],
      n < 200 ? [6, 1] : [3, 5],
      n === 196 ? [0, 1] : n === 198 ? [-1, 0] : [high, high],
      dynamic
    );
    const bass = n === 196 || n === 200 ? bass52 : bass15deep;
    chord(m, 'lower', 0, 1, bass);
    beam(rest(m, 'lower', 1, 0.5), chord(m, 'lower', 1.5, 0.5, bass));
    const answer = measure(n + 1);
    pair(
      answer,
      'upper',
      0,
      n < 200 ? [5, 6] : [2, 3],
      n === 198 ? [-1, -1] : n === 200 ? [1, 1] : [0, 0]
    );
    chord(answer, 'upper', 1, 1, oct(ch, lower));
    rest(answer, 'lower', 0);
    chord(answer, 'lower', 1, 1, bass);
  }
  [204, 205].forEach(eighthPairs);
  s.add({
    id: s.id,
    kind: 'hairpin',
    direction: 'crescendo',
    from: pos(ms.get(204)!, 0),
    to: pos(ms.get(205)!, 1.85)
  });

  for (const n of [206, 207, 208, 209]) {
    const m = measure(n);
    const values = n < 208 ? [5, 6] : [2, 3],
      octaves = n < 208 ? -1 : 0;
    for (let t = 0; t < 2; t++) {
      chord(m, 'upper', t, 1, oct(values[t], octaves));
      const lower = chord(m, 'lower', t, n === 209 && t === 1 ? 0.5 : 1, n < 208 ? bass52 : bass26);
      if (n === 209 && t === 1) {
        beamedSweep(m, lower, par(1, 2), pitch(2, -2), 'wave');
      }
    }
  }
  let melodyStart: GuzhengEvent | undefined;
  let tied: GuzhengEvent | undefined;
  for (const [n, d] of [
    [210, 5],
    [211, 1],
    [212, 2],
    [213, 3],
    [214, 5],
    [215, 5]
  ]) {
    const m = measure(n);
    const top = chord(m, 'upper', 0, 2, [pitch(d, 1)], n === 215 ? {} : { grace: [pitch(d)] });
    if (n === 210) {
      melodyStart = top;
      s.label(top, 'ff', 'below');
    }
    if (n === 214) tied = top;
    if (n === 215) {
      s.add({ id: s.id, kind: 'tie', from: at(tied!), to: at(top) });
      s.add({
        id: s.id,
        kind: 'dashed',
        systemGlyph: 'boxStroke',
        from: at(melodyStart!),
        to: pos(m, 2)
      });
      s.add({ id: s.id, kind: 'hairpin', direction: 'crescendo', from: at(tied!), to: pos(m, 1) });
    }
    if (n <= 213) {
      chord(m, 'lower', 0, 1, [pitch(1, -2)]);
      sweep(m, 'lower', 1, 1.73, par(1, 2), pitch(2, -2), false, 'wave');
    } else if (n === 214) {
      chord(m, 'lower', 0, 2, [pitch(1, -2)]);
    } else {
      sweep(m, 'lower', 0, 0.61, pitch(1), pitch(6, 1), true, 'wave');
      sweep(m, 'lower', 1, 1.69, pitch(1, 2), pitch(2, -2), false, 'wave');
    }
  }
  const last = measure(216, 2, { final: true });
  s.glyph(chord(last, 'upper', 0, 1, oct(5, 0)), 'fermata');
  rest(last, 'upper', 1);
  s.glyph(chord(last, 'lower', 0, 1, [pitch(1, -2)]), 'fermata');
  rest(last, 'lower', 1);
}
