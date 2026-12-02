// 底本第 1 至 4 页。谱字中的逗号表示下八度，撇号表示上八度，斜杠从下到上排列和弦成员。
import { Study, pitch } from './guzheng_excerpts';
import { GuzhengEvent, GuzhengGlyph, GuzhengMeasure, GuzhengPitch } from '../src/guzheng_score';

type Staff = 'upper' | 'lower';
const upper: Staff = 'upper';
const lower: Staff = 'lower';

function tones(written: string): GuzhengPitch[] {
  return written
    .split('/')
    .map((token) =>
      pitch(Number(token[0]), (token.match(/'/g) || []).length - (token.match(/,/g) || []).length)
    );
}

/** 第 34 至 40 小节的自由节奏、双手阶梯图使用验收过的原版散板数据。 */
export function part1(s: Study): void {
  let m: GuzhengMeasure;
  function measure(number: number, options: Partial<GuzhengMeasure> = {}): void {
    const duration = number === 23 ? 4 : number === 30 ? 3 : 2;
    m = s.measure(number, duration, options);
  }
  function note(
    staff: Staff,
    at: number,
    written: string,
    duration = 1,
    options: Partial<GuzhengEvent> = {}
  ): GuzhengEvent {
    return s.event(
      m,
      staff,
      at,
      duration,
      written === '0' ? 0 : written === '-' ? '-' : tones(written),
      options
    );
  }
  function beam(group: GuzhengEvent[], levels: number): void {
    s.add({
      id: s.id,
      kind: 'beam',
      from: { event: group[0].id },
      to: { event: group[group.length - 1].id },
      levels
    });
  }
  function group(staff: Staff, at: number, written: string, levels = 1, length = 1): GuzhengEvent[] {
    const tokens = written.split(' ');
    const duration = length / tokens.length;
    const notes = tokens.map((token, j) => note(staff, at + j * duration, token, duration));
    beam(notes, levels);
    return notes;
  }
  function fingering(events: GuzhengEvent[], ...symbols: GuzhengGlyph[]): void {
    symbols.forEach((glyph, index) => s.glyph(events[index], glyph));
  }
  function two(staff: Staff, first: string, second: string): GuzhengEvent[] {
    return [note(staff, 0, first), note(staff, 1, second)];
  }
  function dotted(at: number, first: string, second: string): GuzhengEvent[] {
    const events = [
      note(upper, at, first, 0.75, { dots: 1 }),
      note(upper, at + 0.75, second, 0.25, { beams: 2 })
    ];
    beam(events, 1);
    return events;
  }
  // 一个八分音符加两个十六分音符，三音共享第一层减时线。
  function shortTail(first: string, second: string, third: string): GuzhengEvent[] {
    const a = note(upper, 0, first, 0.5);
    const b = note(upper, 0.5, second, 0.25);
    const c = note(upper, 0.75, third, 0.25);
    beam([a, b, c], 1);
    beam([b, c], 2);
    return [a, b, c];
  }
  function tripletPhrase(
    first: string,
    triplet: string,
    secondBeat: string,
    slurIntoNext: boolean
  ): GuzhengEvent[] {
    const lead = note(upper, 0, first, 0.5);
    const trio = group(upper, 0.5, triplet, 2, 0.5);
    beam([lead, trio[2]], 1);
    s.tuplet(trio);
    const closing = group(upper, 1, secondBeat);
    s.slur([trio[0], slurIntoNext ? closing[0] : trio[2]]);
    return closing;
  }
  function accompaniment52(): void {
    group(lower, 0, '5,, 2,');
    group(lower, 1, '5,, 2,');
  }
  function crescendo(start: number, end: number): void {
    s.add({
      id: s.id,
      kind: 'hairpin',
      direction: 'crescendo',
      side: 'below',
      from: { measure: 'm' + start, at: 0, staff: upper },
      to: { measure: 'm' + end, at: 2, staff: upper }
    });
  }
  function circledUpper(): void {
    for (let beat = 0; beat < 2; beat++) {
      const firstIsPlain = (m.number === 21 || m.number === 32) && beat === 0;
      const pair = group(upper, beat, firstIsPlain ? "2 2'" : "2' 2'");
      pair.forEach((e, i) => {
        if (!firstIsPlain || i !== 0)
          s.add({ id: s.id, kind: 'pitchLabel', from: { event: e.id }, pitch: pitch(1, 1, 'circle') });
      });
    }
    two(lower, '0', '0');
  }

  for (let number = 1; number <= 2; number++) {
    measure(number, number === 1 ? { meter: [2, 4] } : {});
    const hands = two(upper, '5,/2/5', '5,/2/5');
    two(lower, '5,,/2,', '5,,/2,');
    if (number === 1) s.label(hands[0], '快速　热情洋溢地');
  }
  for (const number of [3, 4]) {
    measure(number);
    const first = group(upper, 0, '5 6');
    group(upper, 1, '5 6');
    accompaniment52();
    if (number === 3) {
      first[0].grace = tones("3'/2'/1'");
      first[0].graceBeams = 2;
      fingering(first, 'slash', 'corner');
    }
  }
  measure(5);
  fingering(tripletPhrase('5,/5', "1' 6 5", '2 3', false), 'slash', 'corner');
  two(lower, '5,,/2,', '0');
  measure(6);
  const cadence = two(upper, '5,/5', '5');
  s.glyph(cadence[1], 'corner');
  two(lower, '5,,/2,', '0');

  measure(7, { repeatStart: true });
  let tail = shortTail("3/3'", "3'", "2'");
  fingering(tail.slice(1), 'corner', 'corner');
  note(upper, 1, "1/1'");
  two(lower, '3,/1', '1,/5,');
  measure(8);
  const run = group(upper, 0, "6' 5' 3' 2'", 2);
  s.glyph(run[0], 'corner');
  run.slice(1).forEach((e) => s.glyph(e, 'horizontal'));
  note(upper, 1, "1/1'");
  two(lower, '3,/1', '1,/5,');
  measure(9);
  tail = shortTail("3/3'", "3'", "2'");
  fingering(tail.slice(1), 'corner', 'corner');
  const ninth = group(upper, 1, "1' 1/1'");
  s.glyph(ninth[0], 'corner');
  note(lower, 0, '3,/1');
  group(lower, 1, '0 1,/5,');
  measure(10, { repeatEnd: true });
  const tenth = group(upper, 0, '0 6');
  s.glyph(tenth[1], 'corner');
  note(upper, 1, '5,/5');
  two(lower, '0', '5,,/2,');
  measure(11, { repeatStart: true });
  fingering(tripletPhrase('5,/5', "3' 2' 1'", "6 1'", true), 'slash', 'corner');
  note(lower, 0, '5,,/2,');
  group(lower, 1, '0 5,,/2,');
  measure(12, { repeatEnd: true });
  fingering(group(upper, 0, '5 6'), 'slash', 'corner');
  fingering(group(upper, 1, '3 5'), 'slash', 'corner');
  group(lower, 0, '0 5,,/2,');
  note(lower, 1, '0');
  for (const number of [13, 14]) {
    measure(number);
    const first = group(upper, 0, '5 6');
    group(upper, 1, '5 6');
    if (number === 13) fingering(first, 'slash', 'corner');
    accompaniment52();
  }
  for (const number of [15, 16]) {
    measure(number);
    two(upper, "2/2'", "2/2'");
    two(lower, '2,/5,', '2,/5,');
  }
  measure(17, { repeatStart: true });
  fingering(tripletPhrase("2/2'", "1'' 6' 5'", "3' 5'", true), 'slash', 'corner');
  note(lower, 0, '2,/5,');
  group(lower, 1, '0 2,/5,');
  measure(18, { repeatEnd: true });
  fingering(group(upper, 0, "2' 3'"), 'slash', 'corner');
  fingering(group(upper, 1, "1' 6"), 'slash', 'corner');
  group(lower, 0, '0 2,/5,');
  note(lower, 1, '0');
  for (const number of [19, 20]) {
    measure(number);
    for (let beat = 0; beat < 2; beat++) {
      group(upper, beat, "2 2'");
      group(lower, beat, '2, 5,');
    }
  }
  measure(21);
  circledUpper();
  measure(22);
  circledUpper();
  crescendo(21, 22);
  measure(23, { meter: [4, 4] });
  const fiveGroups: GuzhengEvent[][] = [];
  for (let beat = 0; beat < 4; beat++) {
    const five = s.sequence(
      m,
      upper,
      beat,
      1,
      [6, 5, 3, 2, 1],
      2,
      [1, 1, 1, 1, 1].map((n) => n - beat)
    );
    s.tuplet(five);
    fiveGroups.push(five);
    note(lower, beat, '0');
  }
  s.slur([fiveGroups[0][0], fiveGroups[3][4]]);

  measure(24, { repeatStart: true, meter: [2, 4] });
  note(upper, 0, '0', 0.5, { beams: 1 });
  note(upper, 0.5, "5/5'");
  note(upper, 1.5, "3/3'", 0.5, { beams: 1 });
  two(lower, '5,,/2,/5,', '-');
  measure(25);
  let closing = tripletPhrase("2'", "6' 5' 3'", "2 2'", true);
  fingering(closing, 'arch', 'corner');
  two(lower, '2,/5,', '2,/5,');
  measure(26);
  fingering(dotted(0, '6', '5'), 'slash', 'corner');
  fingering(group(upper, 1, "6 1'"), 'slash', 'corner');
  group(lower, 0, '6,, 3,');
  group(lower, 1, '6,, 3,');
  measure(27, { repeatEnd: true });
  closing = tripletPhrase("2'", "6' 5' 3'", "2 2'", true);
  s.glyph(m.events[0], 'slash');
  fingering(closing, 'arch', 'corner');
  group(lower, 0, '6,, 3,');
  note(lower, 1, '0');
  for (const number of [28, 29, 30, 31]) {
    const beats = number === 30 ? 3 : 2;
    measure(number, number === 30 || number === 31 ? { meter: [beats, 4] } : {});
    for (let beat = 0; beat < beats; beat++) {
      const notes =
        number <= 29 ? (beat === 0 ? "0 3'" : "2 2'") : number === 30 && beat === 0 ? "0 3'" : "2' 3'";
      group(upper, beat, notes);
      group(lower, beat, '6,, 3,');
    }
  }
  measure(32, { repeatStart: true });
  circledUpper();
  measure(33, { repeatEnd: true });
  circledUpper();

  for (const number of [41, 42, 43, 44]) {
    measure(number, number === 41 ? { meter: [2, 4] } : {});
    for (let beat = 0; beat < 2; beat++) group(upper, beat, '6,, 6,, 6,, 6,,', 2);
    two(lower, '1,,', '1,,');
  }
  for (const number of [45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64]) {
    measure(number);
    two(lower, number <= 51 || number >= 61 ? '1,,' : '0', '0');
    switch (number) {
      case 45:
      case 47:
      case 51:
      case 53: {
        const octaveChord = number === 51 || number === 53;
        const e = note(upper, 0, octaveChord ? '6,,/6,' : '6,,');
        s.glyph(e, 'accent');
        const pair = dotted(1, octaveChord ? '1' : '1,', octaveChord ? '2' : '2,');
        fingering(pair, 'slash', 'corner');
        if (number === 45) {
          s.label(e, '坚强有力地');
          crescendo(41, 45);
        }
        break;
      }
      case 46:
      case 48:
        fingering(two(upper, number === 46 ? '6,,' : '3,', number === 46 ? '6,,' : '3,'), 'slash', 'corner');
        break;
      case 49:
      case 55: {
        const a = dotted(0, number === 49 ? '3,' : '3,/3', number === 49 ? '2,' : '2');
        s.glyph(a[0], 'accent');
        if (number === 49) s.glyph(a[0], 'corner');
        s.glyph(a[1], 'slash');
        fingering(group(upper, 1, number === 49 ? '1, 2,' : '1 2'), 'arch', 'slash');
        break;
      }
      case 50:
      case 56:
        fingering(group(upper, 0, number === 50 ? '3, 2,' : '3 2'), 'corner', 'arch');
        fingering(group(upper, 1, number === 50 ? '3, 5,' : '3 5'), 'slash', 'corner');
        crescendo(number - 1, number);
        break;
      case 52:
      case 54: {
        const notes = number === 52 ? shortTail('6,,/6,', '6,', '6,') : shortTail('3,/3', '3', '3');
        fingering(notes.slice(1), 'corner', 'reverseCorner');
        fingering(group(upper, 1, number === 52 ? '6, 6,' : '3 3'), 'corner', 'reverseCorner');
        break;
      }
      case 57: {
        const e = note(upper, 0, '6', 1, { grace: tones('6'), graceBeams: 2 });
        s.glyph(e, 'boxStroke');
        note(upper, 1, '-');
        break;
      }
      case 58: {
        const end = note(upper, 0, '6');
        s.add({
          id: s.id,
          kind: 'tie',
          from: { measure: 'm57', at: 0, staff: upper },
          to: { event: end.id }
        });
        fingering(dotted(1, '3', '5'), 'arch', 'slash');
        break;
      }
      case 59:
        fingering(dotted(0, '6', '5'), 'corner', 'slash');
        fingering(group(upper, 1, '3 5'), 'arch', 'slash');
        break;
      case 60:
        fingering(two(upper, '6', '6,'), 'corner', 'arch');
        break;
      default: {
        const degree = [1, 3, 5, 6][number - 61];
        const a = note(upper, 0, degree + ',,', 0.25);
        const b = note(upper, 0.25, degree + ',', 0.25);
        const c = note(upper, 0.5, String(degree) + (number === 61 ? '' : ','), 0.5);
        beam([a, b, c], 1);
        beam([a, b], 2);
        if (number === 61) fingering([a, b, c], 'arch', 'corner', 'reverseCorner');
        note(upper, 1, '0');
      }
    }
  }
}
