// 按底本第 1、6、10 页抄录的短节，用于核对和弦、圈数字列及终止线。
import { GuzhengEvent, GuzhengMark, GuzhengMeasure, GuzhengPitch, GuzhengScore } from '../src/guzheng_score';

function pitch(degree: number, octave = 0): GuzhengPitch {
  return { degree, octave };
}

function beat(voice: string, id: string, at: number, ...pitches: GuzhengPitch[]): GuzhengEvent {
  return { id, voice, at, duration: 1, kind: pitches.length ? 'note' : 'rest', pitches };
}

function excerpt(label: string, description: string, measures: GuzhengMeasure[], marks: GuzhengMark[]) {
  const score: GuzhengScore = {
    kind: 'guzheng',
    title: '战台风',
    composer: '王昌元',
    key: '1=D',
    staves: [{ id: 'top' }, { id: 'bottom' }],
    voices: [
      { id: 'rh', staff: 'top', hand: 'right' },
      { id: 'lh', staff: 'bottom', hand: 'left' }
    ],
    measures,
    marks
  };
  return { label, description, score };
}

const opening: GuzhengMeasure[] = [1, 2].map((number) => {
  const events: GuzhengEvent[] = [];
  for (let at = 0; at < 2; at++) {
    events.push(beat('rh', 'u' + number + at, at, pitch(5, -1), pitch(2), pitch(5)));
    events.push(beat('lh', 'l' + number + at, at, pitch(5, -2), pitch(2, -1)));
  }
  return { id: 'm' + number, number, meter: number === 1 ? [2, 4] : undefined, duration: 2, events };
});

const circledMarks: GuzhengMark[] = [];
const circled: GuzhengMeasure[] = [112, 113].map((number) => {
  const events: GuzhengEvent[] = [];
  for (let group = 0; group < 2; group++) {
    events.push(beat('lh', 'l' + number + '-' + group, group));
    const prefix = 'u' + number + '-' + group + '-';
    for (let step = 0; step < 4; step++) {
      const id = prefix + step;
      const event = beat('rh', id, group + step / 4, pitch(6, step === 0 ? -1 : 0));
      event.duration = 0.25;
      events.push(event);
      if (step > 0)
        circledMarks.push({
          id: id + '-cue',
          kind: 'pitchLabel',
          from: { event: id },
          pitch: { degree: group === 0 ? 5 : 6, enclosure: 'circle' }
        });
    }
    circledMarks.push({
      id: prefix + 'beam',
      kind: 'beam',
      levels: 2,
      from: { event: prefix + '0' },
      to: { event: prefix + '3' }
    });
  }
  return {
    id: 'm' + number,
    number,
    duration: 2,
    events,
    repeatStart: number === 112,
    repeatEnd: number === 113
  };
});

export const bookends = [
  excerpt('第 1 页 · 开头双手和弦', '第 1–2 小节摘录。上行三音和弦与下行双音和弦同时进入。', opening, [
    { id: 'opening-expression', kind: 'text', text: '快速　热情洋溢地', from: { event: 'u10' } }
  ]),
  excerpt(
    '第 6 页 · 反复与圈数字',
    '第 112–113 小节摘录。每拍首音有低八度点，其余三个音上方各有一个圈数字。',
    circled,
    circledMarks
  ),
  excerpt(
    '第 10 页 · 终止小节',
    '最后一小节摘录。上下手在和弦及低音上方各有延长号，休止后以终止线收束。',
    [
      {
        id: 'last',
        number: 216,
        duration: 2,
        final: true,
        events: [
          beat('rh', 'u0', 0, pitch(5), pitch(5, 1)),
          beat('rh', 'u1', 1),
          beat('lh', 'l0', 0, pitch(1, -2)),
          beat('lh', 'l1', 1)
        ]
      }
    ],
    [
      { id: 'upper-hold', kind: 'glyph', glyph: 'fermata', from: { event: 'u0' } },
      { id: 'lower-hold', kind: 'glyph', glyph: 'fermata', from: { event: 'l0' } }
    ]
  )
];
