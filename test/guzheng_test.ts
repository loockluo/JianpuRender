import * as test from 'tape';
import { GuzhengScore, validateGuzhengScore } from '../src/guzheng_score';
import { layoutGuzhengScore } from '../src/guzheng_layout';
import { excerpts } from '../demos/guzheng_excerpts';

function miniature(): GuzhengScore {
  return {
    kind: 'guzheng',
    staves: [{ id: 'u' }, { id: 'l' }],
    voices: [
      { id: 'r', staff: 'u' },
      { id: 'l', staff: 'l' }
    ],
    measures: [0, 1, 2].map((i) => ({
      id: 'm' + i,
      number: i + 1,
      duration: 2,
      systemBreak: true,
      pageBreak: i === 2,
      events: [
        { id: 'r' + i, voice: 'r', at: 0, duration: 1, kind: 'note', pitches: [{ degree: 2, octave: 1 }] },
        { id: 'l' + i, voice: 'l', at: 0, duration: 2, kind: 'note', pitches: [{ degree: 2, octave: 1 }] },
        { id: 'z' + i, voice: 'r', at: 1, duration: 1, kind: 'rest' }
      ]
    })),
    marks: [
      { id: 'span', kind: 'dashed', from: { event: 'r0' }, to: { event: 'z2', edge: 'end' } },
      {
        id: 'hairpin',
        kind: 'hairpin',
        side: 'below',
        direction: 'crescendo',
        from: { event: 'r0' },
        to: { event: 'z2', edge: 'end' }
      },
      { id: 'hold', kind: 'glyph', glyph: 'fermata', from: { event: 'z1' } }
    ]
  };
}

test('古筝排版：同拍同音保持各自声部，虚线与渐强跨三行、两页', (t: test.Test) => {
  const score = miniature();
  const before = JSON.stringify(score);
  const layout = layoutGuzhengScore(score, { width: 680 });
  t.equal(layout.systems.length, 3);
  t.deepEqual(
    layout.systems.map((s) => s.page),
    [0, 0, 1]
  );
  layout.systems.forEach((s, i) => {
    const events = s.measures[0].events;
    t.equal(events[0].x, events[1].x, '双手共享同拍横坐标');
    t.ok(events[0].y < events[1].y, '谱表基线独立');
    const dash = s.segments.filter((seg) => seg.mark.id === 'span');
    t.equal(dash.length, 1);
    t.deepEqual([dash[0].first, dash[0].last], [i === 0, i === 2]);
    t.ok(dash[0].x1 < dash[0].x2);
    if (i) t.equal(dash[0].x1, s.left);
    if (i < 2) t.equal(dash[0].x2, s.right);
    t.ok(s.top <= events[0].y && events[1].y < s.bottom);
  });
  const spans = layout.systems.map((s) => s.segments.find((seg) => seg.mark.id === 'hairpin')!);
  t.equal(spans[0].t1, 0);
  t.equal(spans[2].t2, 1);
  t.equal(spans[0].t2, spans[1].t1);
  t.equal(spans[1].t2, spans[2].t1);
  t.ok(layout.systems[1].segments.some((seg) => seg.mark.id === 'hold'));
  t.equal(JSON.stringify(score), before, '排版保持原输入可重复使用');
  t.end();
});

test('古筝排版：小节宽度自动换行，超宽散板保留所有事件', (t: test.Test) => {
  const score = miniature();
  score.measures.forEach((m) => {
    m.systemBreak = false;
    m.pageBreak = false;
    m.minWidth = 210;
  });
  const narrow = layoutGuzhengScore(score, { width: 330 });
  const wide = layoutGuzhengScore(score, { width: 1200 });
  t.ok(narrow.systems.length > wide.systems.length);
  const a = wide.systems[0].measures[0];
  t.ok(a.xAt(0) < a.xAt(0.5) && a.xAt(0.5) < a.xAt(1));
  score.measures[0].minWidth = 1350;
  const overflow = layoutGuzhengScore(score, { width: 400 });
  t.ok(overflow.width >= 1350);
  t.equal(overflow.systems[0].measures[0].events.length, 3);
  t.end();
});

test('古筝谱校验：拒绝歧义和非法锚点，允许休止延长号', (t: test.Test) => {
  t.doesNotThrow(() => validateGuzhengScore(miniature()));
  const mutations: Array<(score: GuzhengScore) => void> = [
    (s) => {
      s.measures[0].events[1].id = 'r0';
    },
    (s) => {
      s.measures[0].events[0].at = 10;
    },
    (s) => {
      s.measures[0].events[0].voice = 'missing';
    },
    (s) => {
      s.measures[0].events[2].pitches = [{ degree: 2 }];
    },
    (s) => {
      s.marks[0].from = { event: 'absent' };
    },
    (s) => {
      s.marks[0].from = { event: 'l1' };
    },
    (s) => {
      s.marks[0] = { kind: 'tie', id: 'rev', from: { event: 'r2' }, to: { event: 'r0' } };
    },
    (s) => {
      s.marks[0] = { kind: 'fingerBox', id: 'empty', from: { event: 'r0' }, to: { event: 'r1' }, glyphs: [] };
    },
    (s) => {
      s.marks[0] = { kind: 'diagram', id: 'one', from: { event: 'r0' }, to: { event: 'r1' }, points: [] };
    }
  ];
  mutations.forEach((change) => {
    const score = miniature();
    change(score);
    t.throws(() => validateGuzhengScore(score));
  });
  t.throws(() => layoutGuzhengScore(miniature(), { width: 0 }));
  t.end();
});

test('《战台风》摘录：十页谱形在两种宽度下均可排版', (t: test.Test) => {
  const tuplets = new Set<number>(),
    kinds = new Set<string>();
  for (const entry of excerpts) {
    for (const mark of entry.score.marks) {
      kinds.add(mark.kind);
      if (mark.kind === 'tuplet') tuplets.add(mark.count);
    }
    for (const width of [540, 1080]) {
      const layout = layoutGuzhengScore(entry.score, { width });
      const ids: string[] = [];
      layout.systems.forEach((system) => system.measures.forEach((measure) => ids.push(measure.measure.id)));
      t.deepEqual(
        ids,
        entry.score.measures.map((m) => m.id),
        entry.label + ' 所有小节均保留'
      );
    }
  }
  [3, 5, 9, 10, 15, 17, 18, 19].forEach((count) => t.ok(tuplets.has(count), '数字音组 ' + count));
  [
    'diagram',
    'ending',
    'fingerBox',
    'pitchLabel',
    'tuplet',
    'arpeggio',
    'hairpin',
    'dashed',
    'tie',
    'slur',
    'beam'
  ].forEach((kind) => t.ok(kinds.has(kind), kind));
  t.end();
});

test('《战台风》原谱回归：散板阶梯线与反复段上下手音型', (t: test.Test) => {
  const storm = excerpts.find((e) => e.score.measures.some((m) => m.number === 34))!.score;
  t.deepEqual(
    storm.measures.map((m) => m.number),
    [34, 35, 36, 37, 38, 39, 40]
  );
  const m34 = storm.measures[0];
  t.equal(m34.events.filter((e) => e.voice === 'lower' && e.kind === 'rest').length, 5);
  t.ok(
    storm.marks.some(
      (m) =>
        m.kind === 'glyph' &&
        m.glyph === 'fermata' &&
        'event' in m.from &&
        m34.events.some((e) => e.id === (m.from as { event: string }).event && e.kind === 'rest')
    )
  );
  const arrows37 = storm.marks.filter((m) => 'measure' in m.from && m.from.measure === 'm37');
  const labels37: number[] = [];
  arrows37.forEach((m) => {
    if (m.kind === 'diagram') {
      t.deepEqual(
        m.points.slice(1).map((p) => p.join),
        ['stairs']
      );
      const label = m.points[m.points.length - 1].label;
      if (label) labels37.push(label.degree);
    }
  });
  t.deepEqual(labels37, [2, 1, 6, 5]);
  const houses = excerpts.find((e) => e.score.measures.some((m) => m.number === 134))!.score;
  const first = houses.measures[0].events.filter((e) => e.voice === 'upper');
  t.ok(first.every((e) => e.pitches![0].octave === -1));
  t.ok(houses.marks.some((m) => m.kind === 'ending' && m.label === 'II.' && m.closed === false));
  for (const m of houses.measures.slice(2)) {
    const digits = (v: string) =>
      m.events
        .filter((e) => e.voice === v)
        .map((e) => (e.kind === 'rest' ? '0' : e.pitches![0].degree))
        .join('');
    t.equal(digits('upper'), m.number === 137 ? '10102020' : '60606060');
    t.equal(digits('lower'), m.number === 137 ? '01010202' : '06060606');
  }
  t.end();
});

test('《战台风》底本对照：散板图式、第二房和跨三行续记', (t: test.Test) => {
  const find = (number: number) =>
    excerpts.find((entry) => entry.score.measures.some((measure) => measure.number === number))!.score;
  const storm = layoutGuzhengScore(find(37), { width: 1280 });
  for (const system of storm.systems) {
    for (const segment of system.segments.filter((s) => s.mark.kind === 'diagram')) {
      t.equal(segment.y, system.baselines[segment.staff], '散板图式按对应谱表基线绘制');
    }
  }
  const endings = find(134).marks.filter((mark) => mark.kind === 'ending');
  t.ok(
    endings.some((mark) => mark.kind === 'ending' && mark.closed === false),
    '有开口的第二房'
  );
  const page9 = find(179);
  const systems = layoutGuzhengScore(page9, { width: 1280 }).systems;
  t.deepEqual(
    systems.map((system) => system.measures[0].measure.number),
    [178, 181, 184]
  );
  systems.forEach((system) => {
    const continuation = system.segments.find((seg) => seg.mark.id === 'three-system-dash')!;
    t.ok(continuation.mark.kind === 'dashed' && continuation.mark.systemGlyph === 'boxStroke');
  });
  const m179 = page9.measures.find((measure) => measure.number === 179)!;
  t.deepEqual(
    m179.events
      .filter((event) => event.voice === 'lower' && event.at >= 2)
      .map((event) => [event.at, event.kind]),
    [
      [2, 'note'],
      [3, 'rest']
    ]
  );
  t.end();
});

test('第 171 小节：休止书写位置与音组对齐，保持四分休止时值', (t: test.Test) => {
  const example = excerpts.find((e) => e.score.measures.some((m) => m.number === 171))!;
  const layout = layoutGuzhengScore(example.score, { width: 1280, noteHeight: example.noteHeight });
  t.deepEqual(
    layout.systems[1].measures.map((m) => m.measure.number),
    [164, 165, 166]
  );
  const measure = layout.systems
    .find((s) => s.measures.some((m) => m.measure.number === 171))!
    .measures.find((m) => m.measure.number === 171)!;
  [1, 3].forEach((beat) => {
    const rest = measure.events.find((e) => e.event.voice === 'lower' && e.event.at === beat)!;
    t.equal(rest.event.duration, 1);
    t.equal(rest.x, measure.xAt(beat + 0.5));
  });
  t.end();
});
