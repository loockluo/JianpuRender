import * as test from 'tape';
import { completeScore } from '../demos/guzheng_full';
import { layoutGuzhengScore } from '../src/guzheng_layout';

test('《战台风》完整总谱的 216 小节按书写顺序每行排 6 小节', (t: test.Test) => {
  const { score, measuresPerSystem } = completeScore;
  t.equal(measuresPerSystem, 6);
  const numbers = Array.from({ length: 216 }, (_, i) => i + 1);
  t.deepEqual(
    score.measures.map((m) => m.number),
    numbers
  );
  t.equal(score.measures[215].final, true);
  [540, 760, 1080, 1280].forEach((width) => {
    const layout = layoutGuzhengScore(score, { width, measuresPerSystem });
    t.equal(layout.systems.length, 36);
    const allRows = layout.systems.every(
      (system, i) =>
        system.measures.length === 6 &&
        system.measures[0].measure.number === 6 * i + 1 &&
        system.measures[5].measure.number === 6 * i + 6 &&
        system.right <= width
    );
    t.ok(allRows, '所有谱行在 ' + width + ' 像素下完整显示六个小节');
    const first = layout.systems[0].measures[0];
    t.ok(
      layout.systems.every((row) =>
        row.measures.every(
          (m, column) =>
            Math.abs(m.x - (first.x + first.width * column)) < 1e-7 &&
            m.width === first.width &&
            m.events.every((e) => e.x >= m.x && e.x < m.x + m.width)
        )
      ),
      '216 小节等宽、各行小节线同列、上下手事件在各自小节内'
    );
  });
  // 书写顺序只记录一次反复段，房号和连续线条必须仍指向实际小节。
  t.ok(score.marks.some((m) => m.kind === 'ending' && m.label === 'II.' && m.closed === false));
  t.ok(
    score.marks.some(
      (m) =>
        m.kind === 'hairpin' &&
        'measure' in m.from &&
        m.from.measure === 'm133' &&
        'measure' in m.to &&
        m.to.measure === 'm134'
    )
  );
  t.end();
});

test('密集小节先收紧间距，再按需要缩小谱字', (t: test.Test) => {
  const systems = layoutGuzhengScore(completeScore.score, { width: 1280, measuresPerSystem: 6 }).systems;
  const byNumber = (n: number) => systems[Math.floor((n - 1) / 6)].measures[(n - 1) % 6];
  t.equal(byNumber(71).noteHeight, 18, '常见连续十六分音符保留原字号');
  t.ok(byNumber(128).noteHeight >= 16, '密集音组压缩留白后仍接近原字号');
  t.ok(byNumber(34).noteHeight < 18, '极密散板保留字形空间');
  t.equal(byNumber(34).width, byNumber(71).width, '字号处理保持等宽列');
  t.end();
});

test('表情文字独立排版，完整拍共享双手横坐标', (t: test.Test) => {
  const score = completeScore.score;
  const options = { width: 1280, measuresPerSystem: 6 };
  const systems = layoutGuzhengScore(score, options).systems;
  const opening = systems[0].measures[0];
  const noText = { ...score, marks: score.marks.filter((mark) => mark.kind !== 'text') };
  const plain = layoutGuzhengScore(noText, options).systems[0].measures[0];
  t.deepEqual(
    opening.events.map((e) => e.x),
    plain.events.map((e) => e.x),
    '开头的表情文字不推开和弦'
  );
  const gap = (opening.xAt(1) - opening.xAt(0)) / opening.width;
  t.ok(gap > 0.33 && gap < 0.43, '两个和弦的距离接近底本');
  const three = systems[4].measures[5];
  t.ok(Math.abs(three.xAt(1) - three.xAt(0) - (three.xAt(2) - three.xAt(1))) < 0.01, '第30小节的三拍均衡');
  const five = systems[3].measures[4];
  const lastOfEach = [0, 1, 2, 3].map((beat) => five.xAt(beat + 0.8) - five.xAt(beat));
  t.ok(Math.max(...lastOfEach) - Math.min(...lastOfEach) < 1, '四组五连音有相同的书写宽度');
  t.end();
});

test('第 7–9 小节的短指法横向排列，短横与直角紧贴八度点上方', (t: test.Test) => {
  for (const width of [540,760,1080,1280]) {
    const row = layoutGuzhengScore(completeScore.score,{width,measuresPerSystem:6}).systems[1];
    for (const m of row.measures.slice(0,3)) {
      const ids = new Set(m.events.map(e => e.event.id));
      const signs = row.segments.filter(s => s.mark.kind === 'glyph' &&
        'event' in s.mark.from && ids.has(s.mark.from.event));
      t.ok(signs.length >= 2 && signs.every(s => s.y === signs[0].y), '同组指法对齐');
      t.ok(row.baselines.upper - signs[0].y < 1.3*m.noteHeight, '避开八度点后没有多余的高度');
    }
  }
  t.end();
});

import { originalRows } from '../demos/guzheng_original_rows';
test('原谱换行：第23小节的4/4收在行尾，第24小节另起一行', (t: test.Test) => {
  for (const width of [540,1280]) {
    const {systems} = layoutGuzhengScore(completeScore.score,{width,systemWidths:originalRows});
    t.equal(systems.length,48);
    t.deepEqual(systems[3].measures.map(m=>m.measure.number),[19,20,21,22,23]);
    t.equal(systems[4].measures[0].measure.number,24);
    const row=systems[3];
    t.ok(Math.abs(row.measures[4].width/(row.right-row.left)-0.321)<0.001);
  }
  t.end();
});

test('第37小节八个下手休止与上手扫弦起点一一对齐', (t: test.Test) => {
  for (const options of [{systemWidths:originalRows}, {measuresPerSystem:6}]) {
    const row = layoutGuzhengScore(completeScore.score,{width:1280,...options}).systems.find(s=>s.measures.some(m=>m.measure.number===37))!;
    const bar = row.measures.find(m=>m.measure.number===37)!;
    const starts = row.segments.filter(s=>s.mark.kind==='diagram' && 'measure' in s.mark.from && s.mark.from.measure==='m37')
      .map(s=>s.x1).sort((a,b)=>a-b);
    const rests = bar.events.filter(e=>e.event.kind==='rest' && e.event.voice==='lower');
    t.equal(rests.length,8);
    t.deepEqual(starts, rests.map(e=>e.x));
  }
  t.end();
});

test('第34小节散板保留两组括号端点间隙', (t: test.Test) => {
  for (const width of [540,1280]) {
    for (const options of [{systemWidths: originalRows}, {measuresPerSystem:6}]) {
      const row = layoutGuzhengScore(completeScore.score,{width,...options}).systems
        .find(s => s.measures.some(m => m.measure.number === 34))!;
      const m = row.measures.find(m => m.measure.number === 34)!;
      t.ok(m.xAt(6) - m.xAt(5.8) >= m.noteHeight * 1.99, '相邻括号音保留独立位置');
    }
  }
  t.end();
});

test('圈数字不改变主旋律的位置或字号，第112–115小节的圈数字同高', (t: test.Test) => {
  const score = completeScore.score;
  const plain = {...score, marks:score.marks.filter(m => m.kind !== 'pitchLabel')};
  for (const width of [540,1280]) {
    const opts = {width,systemWidths:originalRows};
    const getRow = (s: typeof score) => layoutGuzhengScore(s,opts).systems.find(row=>row.measures[0].measure.number===110)!;
    const row = getRow(score), other = getRow(plain);
    row.measures.slice(2).forEach((m,i) => {
      t.deepEqual(m.events.map(e=>e.x),other.measures[i+2].events.map(e=>e.x));
      t.equal(m.noteHeight,other.measures[i+2].noteHeight);
      const marks = row.segments.filter(s=>s.mark.kind==='pitchLabel' && s.x1>=m.x && s.x1<m.x+m.width);
      t.equal(marks.length,6);
      t.ok(marks.every(s=>Math.abs(s.y-marks[0].y)<0.01));
    });
  }
  t.end();
});
