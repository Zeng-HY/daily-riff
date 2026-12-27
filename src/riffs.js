/* The teaching content: every exercise, how one day's fifteen minutes are put together, and when a riff is yours.
   Note writing:  <count> <notes> <length in steps>
     count  = 1, 1e, 1&, 1a, 2 ...  or @ and the step, counted from 0:  @4  @10.667
     notes  = String+fret:finger, joined by "+"   e.g.  E3:T+G4:2
     > in front: dig in,  < in front: barely touch it   (without them the beat and the style decide)
     ^ hammer-on or pull-off from the last note on that string,  / slide from it
     ~ vibrato,  b2 bend up two semitones,  r2 start bent and release,  =6 ring longer than the event
     _ after the length: an early stroke. It already has the chord of the beat after it, and rings over that beat
     x = muted strum                                                                                  */
(function (root) {
'use strict';
const RC = root.RC = root.RC || {};
const S = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
RC.OPEN = [40, 45, 50, 55, 59, 64];
RC.STRINGS = ['E', 'A', 'D', 'G', 'B', 'e'];

const NOTE = /^([\^\/])?([EADGBe])(\d+)(?::([T0-4]))?(?:(b|r)([\d.]+))?(~)?(?:=([\d.]+))?$/;
function count(c, spb) {
  if (c[0] === '@' && c.length > 1 && isFinite(c.slice(1))) return +c.slice(1);
  const m = /^(\d)(e|&|a)?$/.exec(c);
  if (!m) throw new Error('bad count "' + c + '"');
  const off = spb === 3 ? { '&': 1, a: 2 } : { e: 1, '&': 2, a: 3 };
  return (m[1] - 1) * spb + (m[2] ? off[m[2]] : 0);
}
function events(text, spb) {
  return text.split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const p = s.split(/\s+/);
    if (p.length !== 3) throw new Error('bad event "' + s + '"');
    const early = p[2].endsWith('_') && { early: true }, t = count(p[0], spb), len = +(early ? p[2].slice(0, -1) : p[2]), mark = p[1][0] === '>' ? 1 : p[1][0] === '<' ? -1 : 0, say = mark ? p[1].slice(1) : p[1];
    if (say === 'x') return { t, len, mark, ghost: true, notes: [2, 3, 4].map(s => ({ s, x: true, len })) };
    const notes = say.split('+').map(tok => {
      const m = NOTE.exec(tok);
      if (!m) throw new Error('bad note "' + tok + '" in "' + s + '"');
      const f = +m[3];
      return { s: S[m[2]], f, fin: f === 0 ? '0' : (m[4] || ''), leg: m[1] === '^' ? 'h' : m[1] === '/' ? 's' : '',
        bend: m[5] === 'b' ? +m[6] : 0, rel: m[5] === 'r' ? +m[6] : 0, vib: !!m[7], len: m[8] ? +m[8] : len };
    });
    return Object.assign({ t, len, mark, notes }, early);
  });
}
/* how hard each stroke is picked, 0 to 1. A player leans on the beat, a jazz player between the beats, and a melody rises and falls */
const LEAN = { hendrix: [.76, .56, .66, .56, .06], city: [.7, .54, .62, .54, .1], bossa: [.6, .52, .64, .64, 0], funk: [.74, .54, .64, .56, .12], blues: [.74, .58, .64, .58, .04], jazz: [.6, .6, .7, .7, 0] };
function lean(p, bars) {
  const [on, e, and, a, back] = p.lean || LEAN[p.style] || LEAN.hendrix;
  for (const bar of bars) {
    const line = bar.ev.filter(x => !x.ghost && x.notes.length < 3), high = x => Math.max(...x.notes.filter(n => !n.x).map(n => RC.OPEN[n.s] + n.f)), tops = line.map(high), hi = Math.max(...tops), lo = Math.min(...tops);
    bar.ev.forEach((x, i) => {
      if (x.v !== undefined) return; const q = x.t / p.spb * 4 % 4, beat = Math.floor(x.t / p.spb);
      let v = x.ghost ? .42 : [on, e, and, a][Math.round(q) % 4]; if (!x.ghost) { if (q === 0 && beat % 2) v += back; if (x.t === 0) v += .08; if (hi > lo && x.notes.length < 3) v += .1 * ((high(x) - lo) / (hi - lo) - .5); const nx = bar.ev[i + 1]; if (p.style === 'jazz' && i && !nx) v -= .06; }
      x.v = Math.max(.2, Math.min(1, x.mark > 0 ? .97 : x.mark < 0 ? .4 : v));
    });
  }
}
const ROOTS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/* C, Bbmaj7, Dm/C#: the note after the stroke is for the bass */
RC.chord = function (name) {
  const m = /^([A-G])(#|b)?(.*?)(?:\/([A-G])(#|b)?)?$/.exec(name), at = (l, x) => (ROOTS[l] + (x === '#' ? 1 : x === 'b' ? 11 : 0)) % 12; if (!m) throw new Error('bad chord "' + name + '"');
  return { root: at(m[1], m[2]), q: m[3], bass: m[4] ? at(m[4], m[5]) : at(m[1], m[2]) };
};
RC.nice = s => s.replace(/b/g, '♭').replace(/#/g, '♯');
/* the number of a chord in its key: capital for major, small for minor. It says what the chord does, whatever the key */
const ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
RC.number = (name, key) => { const c = RC.chord(name), r = ROMAN[(c.root - RC.chord(key).root + 12) % 12]; return /^(m(?!aj)|dim)/.test(c.q) ? r.toLowerCase() : r; };
/* bar('G', '...')  or  bar('Gm7 3&:C9', '...', bass)  - names are placed on their count; Em7=ii gives a chord a number of its own */
function bar(chords, text, bass, len) {
  return spb => {
    const place = str => (str || '').split(' ').filter(Boolean).map((c, i) => {
      const k = c.indexOf(':'), [name, num] = c.slice(k + 1).split('='), q = [k < 0 ? (i ? NaN : 0) : count(c.slice(0, k), spb), name]; if (num) q.push(num); return q;
    });
    return { len: len || 4 * spb, ev: events(text, spb), chords: place(chords), harm: place(bass || chords) };
  };
}
RC.bar = bar;
const tip = (text, b) => spb => Object.assign(b(spb), { tip: text });                                    /* one thing worth knowing about this bar */
const strum = (pattern, grips) => pattern.replace(/\b([PQRS])\b/g, (_, k) => grips[k]);
const later = (text, by) => text.replace(/([EADGBe])(\d+)/g, (_, s, f) => s + (+f + by));     /* the same thing, higher up the neck */

/* ---------- Castles steps: the skills inside the song, in the order they lean on each other ---------- */
const G_GHOST = '1 >E3:T=3+G4:2+B3:1 2; 1& x 1; 1a G4:2+B3:1 1; 2 >x 1; 2e x 1; 2& >G4:2=2+B3:1 1; 2a ^B5:4 1; 3 ^B3:1 2; 3& x 1; 3a B3:1=2+e3:1 1; 4 ^e5:4 1; 4e ^e3:1 1; 4& G4:2+B3:1 1; 4a x 1';
const F_GHOST = '1 >E1:T=3+G2:2+B1:1 2; 1& x 1; 1a G2:2+B1:1 1; 2 >x 1; 2e x 1; 2& >G2:2=2+B1:1 1; 2a ^B3:4 1; 3 ^B1:1 2; 3& x 1; 3a B1:1=2+e1:1 1; 4 ^e3:4 1; 4e ^e1:1 1; 4& G2:2+B1:1 1; 4a x 1';
const C_GHOST = '1 >D5:1+G5:1+B5:1 2; 1& x 1; 1a G5:1+B5:1 1; 2 >x 1; 2e x 1; 2& >D5:1+G5:1 1; 2a ^D7:3+^G7:3 1; 3 D5:1+G5:1 2; 3& x 1; 3a G5:1=2+B5:1 1; 4 ^B8:4 1; 4e ^B5:1 1; 4& D5:1+G5:1 1; 4a x 1';

const CASTLES = [
{ id: 'c1', title: 'One flat finger, two strings', bpm: [56, 92], hand: 8, hard: 0,
  bars: [
    bar('G', '1 B3:1+e3:1 2; 1& ^B5:3+^e5:3 2; 2 B3:1+e3:1 2; 2& G4:2 2; 3 B3:1+e3:1 2; 3& ^B5:3+^e5:3 2; 4 G4:2+B3:1 4'),
    bar('C', '1 D5:1+G5:1 2; 1& ^D7:3+^G7:3 2; 2 D5:1+G5:1 2; 2& B5:1 2; 3 D5:1+G5:1 2; 3& ^D7:3+^G7:3 2; 4 G5:1+B5:1 4')],
  why: 'The double-string sound you hear in Castles.',
  notes: ['Lay the tip of your ring finger flat across two strings. Pick once, then hammer. Listen for two notes, not one.',
    'If the thinner string dies, flatten the last joint a little more. Fix the sound first and the speed follows.',
    'Tap your foot through the held notes. The hammer lands exactly on the “and”.',
    'Fast fingers stay close. Hover a few millimetres above the strings between hammers.'] },
{ id: 'c2', title: 'Slide the whole shape', bpm: [52, 84], hand: 8, hard: 0,
  bars: [
    bar('Csus2 1&:Dsus2 3&:Fsus2', '1 D5:3+G5:3+B3:1 2; 1& /D7:3+/G7:3+/B5:1 6; 3 D7:3+G7:3+B5:1 2; 3& /D10:3+/G10:3+/B8:1 6', 'G'),
    bar('Gsus2 1&:Fsus2 3&:Dsus2', '1 D12:3+G12:3+B10:1 2; 1& /D10:3+/G10:3+/B8:1 6; 3 D10:3+G10:3+B8:1 2; 3& /D7:3+/G7:3+/B5:1 6', 'G')],
  why: 'The Castles intro is one open-sounding shape pushed along the neck.',
  notes: ['Grab the shape, pick it, then slide without letting go. Keep the pressure on the whole way.',
    'Look at the fret you are going to, not the one you are leaving.',
    'Arrive on the “and”, then do nothing. Letting it ring is part of the rhythm.',
    'Leave early, arrive on time. The three-fret slides are the ones that run late.'] },
{ id: 'c3', title: 'Thumb takes the bass', bpm: [56, 88], hand: 8, hard: 1,
  bars: [
    bar('G', '1 E3:T 8; 1& G4:2=6+B3:1 2; 2 ^B5:4 2; 2& ^B3:1 2; 3 E3:T 8; 3& B3:1=4+e3:1 2; 4 ^e5:4 2; 4& ^e3:1 2'),
    bar('F', '1 E1:T 8; 1& G2:2=6+B1:1 2; 2 ^B3:4 2; 2& ^B1:1 2; 3 E1:T 8; 3& B1:1=4+e1:1 2; 4 ^e3:4 2; 4& ^e1:1 2')],
  why: 'With the thumb on the low string, your fingers are free to decorate the chord.',
  notes: ['Hook the thumb over the top of the neck to press the low string. If it won’t reach, use a normal barre. The lick is the same.',
    'The bass note should ring under the whole lick. If it dies, the thumb is lifting when the little finger moves.',
    'Be two players. The thumb is the bassist and the fingers are the singer.',
    'G and F are the same move, two frets apart. Freeze the hand shape and move the whole arm.'] },
{ id: 'c4', title: 'Ghost strums', bpm: [60, 92], hand: 16, hard: 1,
  bars: [bar('G', G_GHOST), bar('C', C_GHOST)],
  why: 'The muted strokes between the chords are what make it sound like a record.',
  notes: ['The picking hand goes down, up, down, up and never stops. On an X, loosen the fretting hand so the strings only click.',
    'Count “1 e and a” out loud. If the words stop, the hand stopped first.',
    'Play the X strokes at half volume. The chords will jump out on their own.',
    'The last X of each bar hides the move to the next chord. Use it.'] },
{ id: 'c5', title: 'One shape, five places', bpm: [56, 88], hand: 8, hard: 1,
  bars: [
    bar('G', '1 G2:1+B3:2 2; 1& /G4:1+/B5:2 2; 2 G4:1+B5:2 2; 2& /G7:1+/B8:2 2; 3 G7:1+B8:2 2; 3& /G9:1+/B10:2 2; 4 G9:1+B10:2 4'),
    bar('G', '1 G12:1+B12:1 4; 2 G9:1+B10:2 2; 2& /G7:1+/B8:2 2; 3 G7:1+B8:2 2; 3& /G4:1+/B5:2 2; 4 G4:1+B5:2 2; 4& /G2:1+/B3:2 2')],
  why: 'This joins the positions you already know, so you stop living in one box.',
  notes: ['Two fingers, two strings, one shape. Say the frets as you climb: 2, 4, 7, 9. The top one, 12, is a single flat finger.',
    'Slide firmly enough to hear the notes in between, then stop dead on the fret.',
    'The long stretch is 4 to 7. Hear where it lands before you leave.',
    'Let your arm do the travelling. The fingers only hold the shape.'] },
{ id: 'c6', title: 'Falling pairs', bpm: [52, 80], hand: 16, hard: 0,
  bars: [
    bar('G', '1 B5:3+e5:3 1; 1e ^B3:1+^e3:1 3; 2 G5:3+B5:3 1; 2e ^G4:2+^B3:1 3; 3 D5:3=4+G5:4 1; 3e ^G4:2 3; 4 A5:3+D5:3 2; 4& E3:T 2'),
    bar('C', '1 B10:3+e10:3 1; 1e ^B8:1+^e8:1 3; 2 G10:3+B10:3 1; 2e ^G9:2+^B8:1 3; 3 D10:3=4+G10:4 1; 3e ^G9:2 3; 4 A10:3+D10:3 2; 4& E8:T 2')],
  why: 'The little waterfall that ends a Hendrix phrase.',
  notes: ['The same idea again and again: pick a pair, then pull the finger off so the pair behind it sounds.',
    'Pull slightly down toward the floor, not straight off. The second pair should be as loud as the first.',
    'Short-long, short-long. Let the long one ring until the next pick.',
    'The jump is from fret 3 to fret 8. Look at fret 8 before you leave.'] },
{ id: 'c7', title: 'Sandcastle', bpm: [56, 88], hand: 16, hard: 3,
  bars: [bar('G', G_GHOST), bar('F', F_GHOST), bar('C', C_GHOST),
    bar('Csus2 1&:Dsus2 3:Fsus2', '1 D5:3+G5:3+B3:1 2; 1& /D7:3+/G7:3+/B5:1 4; 2& D7:3+G7:3+B5:1 2; 3 /D10:3+/G10:3+/B8:1 4; 4 D10:3+G10:3+B8:1 2; 4& x 1; 4a x 1', 'C 1&:D 3:F')],
  why: 'Four bars that use everything: thumb, ghosts, flat finger, slides.',
  notes: ['You have played every bar before. Today, learn only the joins between them.',
    'The slides in bar 4 must land while the strumming hand keeps time. Loop that bar alone.',
    'Don’t restart when you slip. Keep the right hand going and jump back in on the next bar.',
    'Take it past comfortable once, then come back down. The old speed will feel slow.'] }];
const HOLD = '1 >G2:1+B3:2=6 1; 1e ^G4:3 1; 1& ^G2:1 2; 2 D4:3 2; 3 G4:3+B3:2=6 2; 3& ^G2:1 1; 3a ^G4:3 1; 4 ^G2:1 2; 4& D4:3 2';
const MORE = [
{ id: 'c8', title: 'Answer the bass', bpm: [50, 82], hand: 8, hard: 1,
  bars: [
    bar('G 2:C 3:Bb 4:G', '1 >E3:T 4; 2 A5:1 1; 2e ^A7:3 1; 2& >D5:1+G5:1 2; 3 A3:1 1; 3e ^A5:3 1; 3& >D3:1+G3:1 2; 4 E3:T 4', 'G'),
    bar('C 2:Eb 3:F 4:G', '1 A5:1 1; 1e ^A7:3 1; 1& >D5:1+G5:1 2; 2 A8:1 1; 2e ^A10:3 1; 2& >D8:1+G8:1 2; 3 A10:1 1; 3e ^A12:3 1; 3& >D10:1+G10:1 2; 4 >G12:1+B12:1 4')],
  why: 'A low note steps up, two higher strings answer. That is how Castles keeps moving under the chords.',
  notes: ['Lay the index flat across three strings and leave it there. The ring finger hammers, then the two higher strings answer.',
    'Let the hammered low note keep ringing under the answer. If it dies, the ring finger let go too early.',
    'Pick the low note gently and dig into the answer. It should sound like two people talking.',
    'In bar 2 the hand moves, the shape does not. Look at the fret you are going to.'] },
{ id: 'c9', title: 'Hold one, move one', bpm: [48, 80], hand: 16, hard: 1,
  bars: [bar('D', HOLD), bar('G', later(HOLD, 5))],
  why: 'One string sings on while the string beside it wriggles. It turns a plain chord into a little tune.',
  notes: ['Middle finger holds the B string and does not move. Index and ring finger do all the work on the string below it.',
    'Listen to the held note, not the busy one. If it stops, a finger is leaning on it.',
    'Pick once and let the fingers make the next two notes. The picking hand is resting.',
    'Bar 2 is the same hand five frets higher. Move the whole arm and change nothing else.'] },
{ id: 'c10', title: 'The climb', bpm: [52, 84], hand: 16, hard: 1,
  bars: [
    bar('G', '1 >E3:3 1; 1e /E5:3 3; 2 A5:3 1; 2e /A7:3 3; 3 D5:3 1; 3e /D7:3 3; 4 G7:3 1; 4e /G9:3 3'),
    bar('G', '1 >D9:3+G7:1+B8:2 8; 3 B10:3 1; 3e /B8:3 3; 4 G9:3 1; 4e /G7:3 3')],
  why: 'From the lowest string to the top of the chord, with one finger.',
  notes: ['Ring finger only. Every slide is two frets, so the hand learns one distance.',
    'The slide is quick and the note it lands on is long. Arrive, then let it sing.',
    'Get a little louder on the way up. The chord at the top is where it was going.',
    'On the way down, slide back two frets and let each note fade a little more.'] },
{ id: 'c11', title: 'Open strings, twice', bpm: [52, 88], hand: 8, hard: 0,
  bars: [
    bar('Am', '1 >A0 2; 1& D0 1; 1a ^D2:2 1; 2 G0 1; 2e ^G2:2 1; 2& >B1:1 2; 3 G2:2 1; 3e ^G0 1; 3& D2:2 2; 4 D0 2; 4& A3:3 2'),
    bar('Em', '1 >E0 2; 1& A0 1; 1a ^A2:2 1; 2 D0 1; 2e ^D2:2 1; 2& >G0 2; 3 D2:2 1; 3e ^D0 1; 3& A2:2 2; 4 A0 2; 4& E3:3 2')],
  why: 'Low lines that half play themselves. Learn one, move it down a string, and you have two.',
  notes: ['Hammer hard enough that the second note is as loud as the picked one.',
    'Pull the finger off sideways, a tiny pluck, so the open string speaks.',
    'Both bars have the same rhythm. Only the starting string changes.',
    'Keep the fingertips just above the strings. The open notes are your time to get ready.'] },
{ id: 'c12', title: 'Never the same twice', bpm: [54, 88], hand: 16, hard: 2,
  bars: [
    bar('G', '1 >E3:T=7+G4:2+B3:1 2; 1& x 1; 1a G4:2+B3:1 1; 2 G4:2+B3:1 2; 2& x 1; 2a x 1; 3 B3:1+e3:1 1; 3e ^B5:3+^e5:3 1; 3& B3:1+e3:1 2; 4 G4:2 2; 4& D5:3 2'),
    bar('F', '1 >E1:T=7+G2:2+B1:1 2; 1& x 1; 1a G2:2+B1:1 1; 2 G2:2+B1:1 2; 2& x 1; 2a x 1; 3 B3:4 1; 3e ^B1:1 1; 3& G2:2 2; 4 D3:3 4'),
    bar('C', '1 >D5:1+G5:1+B5:1 2; 1& x 1; 1a G5:1+B5:1 1; 2 D5:1+G5:1+B5:1 2; 2& x 1; 2a x 1; 3 A5:1 1; 3e ^A7:3 1; 3& D5:1+G5:1 2; 4 A8:4 1; 4e ^A7:3 1; 4& D5:1+G5:1 2'),
    bar('G', '1 >D9:3+G7:1+B8:2 2; 1& x 1; 1a G7:1+B8:2 1; 2 D9:3+G7:1+B8:2 2; 2& x 1; 2a x 1; 3 B10:4 1; 3e ^B8:2 1; 3& G9:3 1; 3a ^G7:1 1; 4 D9:3 2; 4& x 1; 4a x 1')],
  why: 'Four chords, four short answers. Keep the chords, change the answers, and it never gets old.',
  notes: ['Two beats of chord, two beats of answer. Learn the chords first and leave the answers empty.',
    'Each answer is a move from an earlier step. Put them in one bar at a time.',
    'The chord is the promise and the answer is the talk. Keep the chord the same every time.',
    'Once it runs by itself, change one answer. Then another.'] }];
{ const by = Object.fromEntries([...CASTLES, ...MORE].map(p => [p.id, p])); CASTLES.length = 0; CASTLES.push(...['c1', 'c3', 'c2', 'c8', 'c4', 'c9', 'c5', 'c6', 'c10', 'c11', 'c7', 'c12'].map(id => by[id])); }
CASTLES.forEach((p, i) => Object.assign(p, { kind: 'castles', step: i + 1, style: 'hendrix', band: 'castles', tone: 'edge', swing: [1, .56] }));

/* ---------- Riffs ---------- */
const HENDRIX_CHORD = 'A7:2+D6:1+G7:3+B8:4';
const NIGHT = '1 P 2; 1& x 1; 1a P 1; 2 >x 1; 2e x 1; 2& >P 1; 2a x 1; 3 x 1; 3e P 1; 3& x 1; 3a P 1; 4 >P 2; 4& x 1; 4a <x 1';
const same = g => ({ P: g, Q: g });
const E9 = 'D6:1+G7:3+B7:3';

const RIFFS = [
{ id: 'r1', title: 'Loud Neighbour', style: 'hendrix', band: 'rock', tone: 'fuzz', bassRiff: true, bpm: [72, 108], hand: 16, hard: 1,
  bars: [
    bar('E7#9', '1 >E0 2; 1& E0 1; 1a D0 1; 2 ^D2:2 3; 2a D0 1; 3 A2:2 2; 3& D0 2; 4 A2:2 1; 4e ^A0 1; 4& E3:3b0.5 2'),
    bar('E7#9', `1 >E0 2; 1& E0 1; 1a D0 1; 2 ^D2:2 4; 3& ${HENDRIX_CHORD} 1; 4 >${HENDRIX_CHORD.replace(/:\d/g, '$&~')} 3`)],
  why: 'Open strings for the punch, then the Hendrix chord for the answer.',
  notes: ['Learn the chord first: frets 7, 6, 7, 8 on the middle four strings. Then the low riff in front of it.',
    'Stop the low strings dead before the chord. The silence is half of the riff.',
    'Dig in on the first beat and relax on the rest.',
    'The rest before the chord buys you time. Let go early and be there before it is due.'] },
{ id: 'r3', title: 'Corner Table', style: 'jazz', band: 'jazz', tone: 'jazz', bpm: [80, 132], hand: 8, hard: 1, swing: [2, .63],
  bars: [
    bar('Dm7', '1 A5:1 2; 1& A8:4 2; 2 D7:3 2; 2& G5:1 2; 3 B6:2 2; 3& B5:1 2; 4 G7:3 2; 4& G5:1 2'),
    bar('G7', '1 G4:1 2; 1& G7:4 2; 2 B6:3 2; 2& e4:1 2; 3 e3:1 2; 3& B6:4 2; 4 B3:1 2; 4& B4:2 2'),
    bar('Cmaj7', '1 B5:3 2; 1& G5:3 2; 2 D5:3 2; 2& G4:2 2; 3 B3:1~ 8'),
    bar('C6/9', '1 D2:1+G2:1+B3:3 3; 2& D2:1+G2:1+B3:3 2')],
  why: 'Two-five-one is the sentence most jazz is written in. This is one good way to say it.',
  notes: ['Long-short, long-short. Notes on the beat last a little longer than the ones between.',
    'Lift each finger as the next one lands, so the notes don’t smear together.',
    'Lean gently on the notes between the beats. That is where the swing lives.',
    'Bar 2 has one spicy note: fret 4 on the top string. Aim for it and the rest follows.'] },
{ id: 'r4', title: 'Slow Rain', style: 'blues', band: 'blues', tone: 'edge', bpm: [46, 64], spb: 3, hand: 0, hard: 0,
  bars: [
    bar('A7', '1 >G7:3b2 2; 1a B5:1 1; 2 e5:1~ 3; 3 B8:4 1; 3& ^B5:1 1; 3a G7:3 1; 4 G5:1 1; 4& ^G6:2 2'),
    bar('A7', '1 D7:3~ 6; 3 D5:1 1; 3& ^D7:3 1; 3a G5:1 1; 4 D7:3~ 3')],
  why: 'A bend that reaches its note sounds like a voice. One that falls short sounds like a mistake.',
  notes: ['Push the first note up until it matches the very next note. Same pitch, two different strings.',
    'Put three fingers behind the string to bend it, and turn the wrist like a key.',
    'Three counts to every beat. Leave the gaps empty.',
    'Don’t chase speed here. Chase the wobble on the last note: slow, wide and even.'] },
{ id: 'r6', title: 'Velvet Thumb', style: 'jazz', band: 'jazz', tone: 'jazz', bpm: [72, 120], hand: 0, hard: 2, swing: [2, .63],
  bars: [
    bar('Dm7', '1 A5:1+G7:3 2; 1& A8:1+G10:3 2; 2& A10:1+G12:3 4; 3& A8:1+G10:3 2; 4 A5:1+G7:3 2; 4& A3:1+G5:3 2'),
    bar('G13', '1 A5:1+G7:3 4; 2& A8:1+G10:3 2; 3 /A7:1+/G9:3 4; 4 A5:1+G7:3 2; 4& A3:1+G5:3 2'),
    bar('Dm7', '1 A5:1+G7:3 2; 1& A8:1+G10:3 2; 2& A10:1+G12:3 2; 3 A12:1+G14:3 4; 4 A10:1+G12:3 2; 4& A8:1+G10:3 2'),
    bar('G13', '1 A10:1+G12:3 4; 2& A7:1+G9:3 2; 3 A5:1~+G7:3~ 6')],
  why: 'A melody in octaves sounds twice as big.',
  notes: ['Index and ring finger, two frets apart, with one silent string between them. Lean the index so it mutes the string you skip.',
    'Strum with the side of your thumb, not the pick. If a stray string sounds, lay the index flatter.',
    'Long-short feel again. Let the last note of each phrase hang.',
    'Watch the index finger only. The ring finger follows by itself.'] },
{ id: 'r7', title: 'Elevator', style: 'funk', band: 'funk', tone: 'funk', bpm: [72, 104], hand: 16, hard: 0,
  bars: [
    bar('E9', `1 >E0 2; 1& x 1; 1a D5:1+G6:3+B6:3 1; 2 /D6:1+/G7:3+/B7:3 2; 2& x 1; 2a ${E9} 1; 3 x 1; 3e x 1; 3& D6:1+G7:3=2+B7:3 1; 3a ^B8:4 1; 4 ^B7:3 2; 4& x 1; 4a x 1`),
    bar('E9', `1 >E0 2; 1a D5:1 1; 2 ^D6:2 2; 2& A7:3 2; 3 G7:4 1; 3e x 1; 3& A7:3 1; 3a x 1; 4 >${E9} 1; 4e x 1; 4& ${E9} 1; 4a x 1`)],
  why: 'Funk is one chord, placed well.',
  notes: ['Start the chord one fret low and slide up into it. That slide is the hook.',
    'Let go the moment each chord sounds. Short beats loud.',
    'The first beat is home. Hit it harder than anything else in the bar.',
    'Keep the strum small, just the middle strings. Big arms are slow arms.'] }];
RIFFS.forEach(p => p.kind = 'riff');

/* ---------- Chords: what the band plays under tunes worth knowing. Key, speed and changes follow one famous record each, named in "like". So does the rhythm, except in h2, h3b and h7, which have the usual stroke of their style. The grips are ours unless it says so, and no melody is in here ---------- */
/* bossa nova: the thumb has the bass on every beat, three fingers have the chord. One bar here is two bars of the tune */
const pluck = g => { const [low, ...top] = g.split('+'); return [low, top.join('+')]; }, ring = (g, n) => g.replace(/\+|$/g, `=${n}$&`);
/* the basic stroke */
const pulse = (p, q) => { const [b, c] = pluck(p), [d, e] = pluck(q || p); return `1 ${b}=4+${ring(c, 2)} 2; 1& ${ring(c, 2)} 2; 2 ${b}=4 1; 2e ${ring(c, 2)} 3; 3 ${d}=4+${ring(e, 2)} 2; 3& ${ring(e, 2)} 2; 4 ${d}=4 1; 4e ${ring(e, 2)} 3`; };
/* João Gilberto's right hand in 1964: the fingers never play on a beat, and each new chord comes just before its beat. rows: names, grip, grip of the second half, tip */
const garota = rows => rows.map(([names, p, half, say], i) => {
  const q = half || p, n = rows[(i + 1) % rows.length][1], [b, c] = pluck(p), [d, e] = pluck(q), hold = (x, y) => x === y ? 4 : 3;
  const one = bar(names, `1 ${b}=4 2; 1& ${ring(c, 3)} 2; 2 ${b}=${hold(p, q)} 1; 2e <${c} 1; 2a ${ring(e, 2)} 1_; 3 ${d}=4 2; 3& ${ring(e, 3)} 2; 4 ${d}=${hold(q, n)} 1; 4e ${e} 1; 4a ${ring(pluck(n)[1], 2)} 1_`); return say ? tip(say, one) : one;
});
const SWAY = g => `1 ${g} 6; 2& ${g} 2`;
const PUSH = (p, q) => `1 ${p} 4; 2 <x 2; 2& >${q} 5; 4 <x 2`;
const FOUR = (p, q) => [p, p, q || p, q || p].map((g, i) => `${i + 1} ${i % 2 ? '>' : ''}${g} 2.6`).join('; ');
const KICK = '1 >P 1.4; 1& P .8; 1a P .8; 2 >x 1; 2e P 1.4; 2a P .8; 3 >P 3; 4 >x 1';
const BEATS = '1 >P 3.4; 2 P 1.4; 2& <P .8; 2a x 1; 3 >Q 3.4; 4 Q 1.4';
const WALK = '1 >P 3; 2 Q 3; 3 >R 3; 4 S 1.4; 4& <S 1.4';
const DOOR = '1 >P 1.4; 1& P 1.4; 2 >x 1; 2e P 1.4; 3 >P 1.4; 3& P 1.4; 4 >x 1; 4& P 1.4', EXIT = DOOR.replace('; 4& P 1.4', '');
const LOVELY = '1 P 3; 2 >P 2; 2& <P 1.4; 3 P 3; 4 >P 3';
const G7 = 'E3:1+D3:1+G4:2+B3:1', A7S = 'E5:2+D5:3+G5:3+B5:3', D7B5 = 'A5:1+D6:3+G5:2+B6:4', M7 = 'A4:1+D6:3+G5:2+B6:4', NINE = 'A5:2+D4:1+G5:3+B5:4';

const CHORDS = [
{ id: 'h1b', title: 'The Girl from Ipanema', like: 'Getz/Gilberto, 1964', key: 'Db', style: 'bossa', band: 'bossa', tone: 'nylon', bpm: [46, 65], hand: 0, hard: 3, lean: [.44, .68, .66, .66, 0],
  bars: garota([
    ['Dbmaj7', M7],
    ['Eb9', later(NINE, 1)],
    ['Ebm9 3:D9', 'A6:2+D4:1+G6:3+B6:4', NINE, 'From E♭9 to E♭m9 only the index moves, one fret down. D9 is E♭9, one fret lower.'],
    ['Dbmaj7 3:D9', M7, NINE],
    ['Dmaj7=I', later(M7, 1), null, 'The first grip again, one fret higher. G7 has its D on the open string.'],
    ['G7=IV', 'E3:1+D0+G4:2+B6:4'],
    ['Dm7=i', 'A5:1+D7:3+G5:1+B6:2', null, 'The index lies flat: on fret 5 for Dm7, on fret 6 for B♭7.'],
    ['Bb7=♭VI', later(G7, 3)],
    ['Ebm7=i', 'A6:1+D8:3+G6:1+B7:2', null, 'The last two bars again, one fret higher.'],
    ['B7=♭VI', later(G7, 4)],
    ['Fm7 3:Bb7b5', 'A8:1+D10:3+G8:1+B9:2', 'E6:2+D6:3+G7:4+B5:1', 'Fm7 is the grip from E♭m7, two frets higher.'],
    ['Ebm7 3:D9', 'A6:1+D8:3+G6:1+B7:2', NINE, 'E♭, D, D♭: the bass walks home and the tune starts again.']]),
  why: 'João Gilberto’s guitar on the famous record: its key, its speed, its strokes. One bar here is two of the tune.',
  idea: 'D9 stands in for A♭7, so the bass slides home by half steps. The middle part starts a half step up, in D.',
  notes: ['Thumb on the low string, three fingers on the others. No pick.',
    'The thumb has every beat. The fingers only play in between: one and, two e a, three and, four e a.',
    'The stroke on the last “a” is the next chord already. Let it ring over the beat.',
    'Keep the thumb soft and dead even, like somebody walking on the beach.'] },
{ id: 'r2', title: 'Night Bus', key: 'C', style: 'city', band: 'city', tone: 'city', bpm: [72, 104], hand: 16, hard: 1,
  bars: [
    bar('Fmaj7', strum(NIGHT, same('D10:2+G9:1+B10:3'))),
    bar('Em7', strum(NIGHT, same('D9:3+G7:1+B8:2'))),
    bar('Dm7', strum(NIGHT, same('D7:3+G5:1+B6:2'))),
    bar('Cmaj7', strum(NIGHT, same('D5:2+G4:1+B5:3')))],
  why: 'City Pop rhythm guitar: small chords, light hand, lots of air.',
  idea: 'IV, iii, ii, I: four chords of one key, walking down the scale.',
  notes: ['Three strings only. Get the strum on the first chord. The other three are the same strum, lower down.',
    'On an X, touch the strings but don’t press. If a note rings, that is too much pressure.',
    'Play lighter than you think. The band carries the weight and you are the sparkle.',
    'Change chords during the two X strokes at the end of each bar.'] },
{ id: 'h2', title: 'Autumn Leaves', like: 'Cannonball Adderley, 1958', key: 'Bb', style: 'jazz', band: 'jazz', tone: 'jazz', bpm: [66, 112], hand: 8, hard: 2, swing: [2, .63],
  bars: [
    bar('Cm7', SWAY('E8:2+D8:3+G8:4')),
    bar('F7', SWAY('A8:2+D7:1+G8:4')),
    bar('Bbmaj7', SWAY('E6:2+D7:3+G7:4')),
    tip('From B♭maj7 to E♭maj7 the little finger stays on the G string.', bar('Ebmaj7', SWAY('A6:2+D5:1+G7:4'))),
    tip('Am7♭5 to D7 is the move you know from Cm7 to F7: the little finger stays, the D string drops one fret.', bar('Am7b5=ii', SWAY('E5:2+D5:3+G5:4+B4:1'))),
    bar('D7=V', SWAY('A5:2+D4:1+G5:4')),
    bar('Gm6=i', SWAY('E3:2+D2:1+G3:3')),
    tip('The last bar walks back to the top on the low string: G, A, B♭, B, and there is C.', bar('Gm6=i', '1 E3:2+D2:1+G3:3 4; 2 E5:3 4; 3 E6:4 4; 4 E7:1 4'))],
  why: 'The changes everybody knows at a jam session, with three notes to a chord.',
  idea: 'The same ii V twice: the first one goes home to B♭ major, the second to G minor.',
  notes: ['From Cm7 to F7 the little finger stays, the D string drops one fret, and the bass goes one string over.',
    'Two strokes to a bar: a long one on the beat, a short one just before beat three. Then you have two beats to move.',
    'Lay the second stroke back a little. If it feels early, it is.',
    'The notes on the D and G strings are the third and the seventh. They make each chord what it is.'] },
{ id: 'r5b', title: 'Just the Two of Us', like: 'Grover Washington Jr. and Bill Withers, 1980', key: 'Ab', style: 'city', band: 'two', tone: 'city', bpm: [66, 96], hand: 16, hard: 3,
  bars: [
    bar('Dbmaj7 3:C7', strum(BEATS, { P: M7, Q: 'A3:1+D5:3+G3:1+B5:4' })),
    tip('One grip three times, at fret 8, 7 and 6. Then A♭7, a barre at fret 4 and one more finger.', bar('Fm7 2:Em7 3:Ebm7 4:Ab7', strum(WALK, { P: 'A8:1+D10:3+G8:1+B9:2', Q: 'A7:1+D9:3+G7:1+B8:2', R: 'A6:1+D8:3+G6:1+B7:2', S: later(G7, 1) }))),
    bar('Dbmaj7 3:C7', strum(BEATS, { P: M7, Q: 'A3:1+D5:3+G3:1+B5:4' })),
    bar('Fm7', strum(BEATS, same('A8:1+D10:3+G8:1+B9:2')))],
  why: 'The chords under the whole song. Every one of them lands square on the beat, as on the record.',
  idea: 'C7 pulls to Fm7, then E♭m7 and A♭7 pull back to D♭maj7. Em7 is only a step on the way down.',
  notes: ['Fm7, Em7 and E♭m7 are the same grip, one fret apart. Learn that one first.',
    'Let the chords on one and three ring. The ones on two and four are short.',
    'Sit back. This tune never hurries.',
    'The long way is from C7 up to Fm7, five frets. Look at fret 8 before you leave.'] },
{ id: 'h3b', title: 'Blue Bossa', like: 'Joe Henderson, 1963', key: 'Cm', style: 'bossa', band: 'bossa', tone: 'nylon', bpm: [54, 80], hand: 0, hard: 3,
  bars: [
    bar('Cm7', pulse('A3:1+D5:3+G3:1+B4:2')),
    bar('Fm7', pulse('E1:1+D1:1+G1:1+B1:1')),
    tip('Dm7♭5 and G7 are the way home to Cm7. G7 is a barre at fret 3 and one more finger.', bar('Dm7b5 3:G7', pulse(D7B5, G7))),
    bar('Cm7', pulse('A3:1+D5:3+G3:1+B4:2')),
    tip('E♭m7 is Cm7 three frets higher. A♭7 is G7 one fret higher.', bar('Ebm7=ii 3:Ab7=V', pulse('A6:1+D8:3+G6:1+B7:2', later(G7, 1)))),
    bar('Dbmaj7=I', pulse(M7)),
    tip('From D♭maj7 to Dm7♭5 only the lowest note moves, one fret up. Three fingers stay where they are.', bar('Dm7b5 3:G7', pulse(D7B5, G7))),
    bar('Cm7', pulse('A3:1+D5:3+G3:1+B4:2'))],
  why: 'All sixteen bars of the tune with the basic bossa nova stroke. One bar here is two of the tune.',
  idea: 'ii V i in C minor, then ii V I a half step higher, in D♭, and back again.',
  notes: ['Fm7 is one finger, flat across fret 1. Learn Cm7 well: the same shape comes back three frets higher.',
    'Thumb and fingers together on one, then the fingers on “and” and on “two e”. The same again from three.',
    'The band has the drums. Your thumb is the heartbeat.',
    'Look at the fret you are going to, not at the one you are on.'] },
{ id: 'h4b', title: 'Plastic Love', like: 'Mariya Takeuchi, 1984', key: 'F', style: 'city', band: 'plastic', tone: 'city', bpm: [66, 104], hand: 16, hard: 3,
  bars: [
    bar('Gm9', strum(KICK, same('D8:4+G7:3+B6:2+e5:1'))),
    bar('C7b9', strum(KICK, same('D5:1+G6:3+B5:2+e6:4'))),
    tip('Am7 is the index finger alone, flat across four strings. Dm7 puts two fingers on top of it.', bar('Am7', strum(KICK, same('D5:1+G5:1+B5:1+e5:1')))),
    bar('Dm7', strum(KICK, same('D7:3+G5:1+B6:2+e5:1')))],
  why: 'The chords of the verse, high up on four strings, in the rhythm of the bass and the kick drum on the record.',
  idea: 'ii V, but it never gets home to I: it slips to iii and vi, and so it can go round forever.',
  notes: ['The index finger lives on fret 5, and all four chords are built around it.',
    'One, and a, two e, a three: that is the bass player’s line. After it, leave the bar nearly empty.',
    'Short and light. The chords should bounce.',
    'After beat three only the X on four is left. That is your time to change.'] },
{ id: 'h5b', title: 'Fly Me to the Moon', like: 'Frank Sinatra and Count Basie, 1964', key: 'C', style: 'jazz', band: 'jazz', tone: 'jazz', bpm: [72, 120], hand: 8, hard: 3, swing: [2, .66], lean: [.62, .5, .5, .5, .1],
  bars: [
    bar('Am7', FOUR('A12:2+D10:1+G12:3')),
    bar('Dm7', FOUR('E10:2+D10:3+G10:4')),
    tip('From Dm7 to G7 the little finger stays, the D string drops one fret, and the bass goes one string over.', bar('G7', FOUR('A10:2+D9:1+G10:4'))),
    bar('Cmaj7 3:C7', FOUR('E8:2+D9:3+G9:4', 'E8:2+D8:1+G9:4')),
    bar('Fmaj7', FOUR('A8:2+D7:1+G9:4')),
    bar('Bm7b5', FOUR('E7:2+D7:3+G7:4+B6:1')),
    tip('The move from Dm7 to G7 again, three frets lower.', bar('E7', FOUR('A7:2+D6:1+G7:4'))),
    bar('Am7 3:A7', FOUR('E5:2+D5:3+G5:4', 'E5:2+D5:3+G6:4')),
    tip('Now the same chords low on the neck.', bar('Dm7', FOUR('A5:2+D3:1+G5:3'))),
    bar('G7', FOUR('E3:1+D3:2+G4:3')),
    bar('Cmaj7', FOUR('A3:2+D2:1+G4:4')),
    tip('Em7 and A7 are Dm7 and G7, two frets higher.', bar('Em7 3:A7', FOUR('A7:2+D5:1+G7:3', 'E5:1+D5:2+G6:3'))),
    bar('Dm7', FOUR('A5:2+D3:1+G5:3')),
    bar('G7', FOUR('E3:1+D3:2+G4:3')),
    bar('C6', FOUR('A3:2+D2:1+G2:1')),
    tip('Back up to fret 7, and from there to the top.', bar('Bm7b5 3:E7', FOUR('E7:2+D7:3+G7:4+B6:1', 'A7:2+D6:1+G7:4')))],
  why: 'Four short strokes to the bar and nothing else. That is how Freddie Green drove the Basie band behind Sinatra.',
  idea: 'Each root is a fourth above the last one: A D G C F B E A. That is the circle of fifths.',
  notes: ['Three notes to a chord. When the low string is in it, let the middle finger touch the A string too, so that it stays quiet.',
    'Every stroke down and short: lift the fingers a little right after it. Two and four are stronger.',
    'Lock in with the bass. If you can’t hear it, you are too loud.',
    'Look one chord ahead. The little finger often has the next note already.'] },
{ id: 'h6b', title: 'Stay With Me', like: 'Miki Matsubara, 1979', key: 'F', style: 'city', band: 'door', tone: 'city', bpm: [70, 108], hand: 16, hard: 4,
  bars: [
    bar('Bbmaj7', strum(DOOR, same('D8:4+G7:3+B6:2+e5:1'))),
    bar('A7b9', strum(DOOR, same('D5:1+G6:3+B5:2+e6:4'))),
    tip('Am7 is the index alone, flat across fret 5.', bar('Am7', strum(DOOR, same('D5:1+G5:1+B5:1+e5:1')))),
    bar('Dm7/G', strum(DOOR, same('D7:3+G5:1+B6:2+e5:1'))),
    tip('Gm9 is the grip you began with. Only the bass is different: G instead of B♭.', bar('Gm9', strum(EXIT, same('D8:4+G7:3+B6:2+e5:1')))),
    bar('C13', strum(DOOR, same('D8:1+G9:2+B10:3+e10:4'))),
    tip('F6 is one flat finger at fret 10.', bar('Fmaj7', strum(DOOR, same('D10:3+G9:2+B10:4+e8:1')))),
    bar('F6', strum(EXIT, same('D10:1+G10:1+B10:1+e10:1')))],
  why: 'The last eight bars of the chorus, in the key and at the speed of the record.',
  idea: 'It starts on IV and falls: B♭maj7, A7, Am7. Then ii V I brings it home.',
  notes: ['All eight chords sit on the top four strings. The bass has the low notes, so you don’t need them.',
    'The chords come on one and, two e, three and, four and. Every one of them is short.',
    'The X on two and four is your snare drum. Hit it, and play softly around it.',
    'The long way is from fret 5 up to C13. Beat four is free for it.'] },
{ id: 'h7', title: 'Satin Doll', like: 'Duke Ellington, 1953', key: 'C', style: 'jazz', band: 'jazz', tone: 'jazz', bpm: [72, 134], hand: 8, hard: 4, swing: [2, .63],
  bars: [
    bar('Dm9 2&:G13', PUSH('A5:2+D3:1+G5:3+B5:4', 'E3:1+D3:2+G4:3+B5:4')),
    bar('Dm9 2&:G13', PUSH('A5:2+D3:1+G5:3+B5:4', 'E3:1+D3:2+G4:3+B5:4')),
    tip('The same pair, two frets higher.', bar('Em9=ii 2&:A13=V', PUSH('A7:2+D5:1+G7:3+B7:4', 'E5:1+D5:2+G6:3+B7:4'))),
    bar('Em9=ii 2&:A13=V', PUSH('A7:2+D5:1+G7:3+B7:4', 'E5:1+D5:2+G6:3+B7:4')),
    tip('The ring finger lies flat and stays there for the pair. The next bar is the same thing one fret lower.', bar('Am7=ii 2&:D9=V', PUSH(A7S, 'A5:2+D4:1+G5:3+B5:3'))),
    bar('Abm7=ii 2&:Db9=V', PUSH('E4:2+D4:3+G4:3+B4:3', 'A4:2+D3:1+G4:3+B4:3')),
    bar('C6/9', PUSH('A3:2+D2:1+G2:1+B3:3', 'A3:2+D2:1+G2:1+B3:3')),
    bar('C6/9', '1 A3:2+D2:1+G2:1+B3:3 8')],
  why: 'Ellington and Strayhorn’s changes: two chords to a bar, and here the second one always comes early.',
  idea: 'One pair, ii V, moved around the neck: up two frets, then down by half steps to land on C.',
  notes: ['One finger stays put in every pair: first the little finger on the B string, later the ring finger.',
    'The second chord comes on the “and” of two, before the beat. Don’t wait for three.',
    'The clicks on two and four are your hi-hat. Keep them soft.',
    'Let the last chord ring, and be back at fret 5 before the drummer is.'] },
{ id: 'h8', title: 'Isn’t She Lovely', like: 'Stevie Wonder, 1976', key: 'E', style: 'funk', band: 'lovely', tone: 'city', bpm: [76, 118], hand: 8, hard: 3, swing: [2, .66], lean: [.6, .5, .5, .5, .1],
  bars: [
    bar('C#m9', strum(LOVELY, same('A4:2+D2:1+G4:3+B4:4'))),
    bar('F#13', strum(LOVELY, same('E2:1+D2:2+G3:3+B4:4'))),
    tip('B11 is one finger, flat across fret 2.', bar('B11', strum(LOVELY, same('A2:1+D2:1+G2:1+B2:1')))),
    bar('Emaj7', strum(LOVELY, same('E0+D1:1+G1:2+B0'))),
    bar('Amaj7', strum(LOVELY, same('A0+D2:2+G1:1+B2:3'))),
    tip('G♯7 pulls back to C♯m9: a barre at fret 4 and one more finger.', bar('G#7', strum(LOVELY, same(later(G7, 1))))),
    bar('C#m9', strum(LOVELY, same('A4:2+D2:1+G4:3+B4:4'))),
    bar('F#13', strum(LOVELY, same('E2:1+D2:2+G3:3+B4:4'))),
    bar('B11', strum(LOVELY, same('A2:1+D2:1+G2:1+B2:1'))),
    bar('B11', strum(LOVELY, same('A2:1+D2:1+G2:1+B2:1'))),
    bar('Emaj7', strum(LOVELY, same('E0+D1:1+G1:2+B0'))),
    bar('Emaj7', strum(LOVELY, same('E0+D1:1+G1:2+B0')))],
  why: 'Stevie Wonder’s chords in his own key, and it happens to be the guitar’s best one: E.',
  idea: 'vi II V I. The II is major here, and its raised note, A♯, is what makes the tune smile.',
  notes: ['Nothing here is higher than fret 5, and Emaj7 and Amaj7 have their bass on an open string.',
    'A stroke on every beat, louder on two and four. The small one after two comes late: that is the shuffle.',
    'Bounce with the hi-hat: long, short, long, short.',
    'Let go between the strokes. The gaps make it dance.'] }];
CHORDS.forEach(p => p.kind = 'chords');

/* ---------- Warm-ups ---------- */
const spider = (() => {
  const up = [5, 6, 7, 8], down = [8, 7, 6, 5];
  const groups = [...'EADGBe'].map(s => [s, up]).concat([...'eBGDAE'].map(s => [s, down]));
  const cnt = ['', 'e', '&', 'a'];
  return [0, 1, 2].map(b => groups.slice(b * 4, b * 4 + 4).map(([s, f], i) =>
    f.map((fr, k) => `${i + 1}${cnt[k]} ${s}${fr}:${fr - 4} 1`).join('; ')).join('; '));
})();
const presses = pairs => pairs.map(([a, b], i) => {
  const lo = `${a}5:1+${b}5:1`, hi = `^${a}7:3+^${b}7:3`, n = i * 2 + 1;
  return `${n} ${lo} 2; ${n}& ${hi} 2; ${n + 1} ${lo} 2; ${n + 1}& ${hi} 2`;
}).join('; ');
const accents = hits => [...Array(16).keys()].map(i =>
  `${(i >> 2) + 1}${['', 'e', '&', 'a'][i % 4]} ${hits.includes(i) ? 'D5:1+G5:1+B5:1' : 'x'} 1`).join('; ');
const trills = s => [1, 2, 3, 4].map(b => {
  const [lo, hi, x, y] = b % 2 ? [5, 7, 1, 3] : [6, 8, 2, 4];
  return `${b} ${s}${lo}:${x} 1; ${b}e ^${s}${hi}:${y} 1; ${b}& ^${s}${lo}:${x} 1; ${b}a ^${s}${hi}:${y} 1`;
}).join('; ');
const clamp = f => [1, 2, 3, 4].map(b => `${b} E${f}:T 2; ${b}& ${b === 4 ? `G${f + 1}:2+B${f}:1` : `B${f}:1+e${f}:1`} 2`).join('; ');

const WARM = [
{ id: 'w1', title: 'Spider', bpm: [50, 84], hand: 16, bars: spider.map(t => bar('A', t)),
  why: 'One finger per fret, every string.', notes: ['Slow enough that every note is clear. Lift a finger only when you must.'] },
{ id: 'w2', title: 'Two-string press-ups', bpm: [60, 96], hand: 8,
  bars: [bar('A', presses([['B', 'e'], ['G', 'B']])), bar('A', presses([['D', 'G'], ['A', 'D']]))],
  why: 'Strength for the flat ring finger.', notes: ['Hammer with the whole fingertip lying flat. Both strings, every pair.'] },
{ id: 'w3', title: 'Accent walk', bpm: [56, 88], hand: 16, bars: [bar('A', accents([0, 5, 10, 15])), bar('A', accents([3, 6, 9, 12]))],
  why: 'Puts a chord on any sixteenth you like.', notes: ['The right hand never stops. The left hand squeezes only when a chord is due.'] },
{ id: 'w4', title: 'Finger pairs', bpm: [50, 80], hand: 16, bars: [bar('A', trills('G')), bar('A', trills('B'))],
  why: 'Even hammer-ons and pull-offs.', notes: ['Pick once per beat. The other three notes come from the left hand alone.'] },
{ id: 'w6', title: 'Reach the note', bpm: [50, 80], hand: 0,
  bars: [bar('A', '1 G9:3 4; 2 G7:3b2 4; 3 G9:3 4; 4 G7:3b2 4'), bar('A', '1 B10:3 4; 2 B8:3b2 4; 3 B10:3 4; 4 B8:3b2 4')],
  why: 'A bend is only as good as the note it lands on.', notes: ['Play the target first, then bend up to it from two frets below. The two must sound the same.'] },
{ id: 'w5', title: 'Thumb clamp', bpm: [60, 96], hand: 8, bars: [bar('G', clamp(3)), bar('A', clamp(5))],
  why: 'Gets the thumb used to the low string.', notes: ['Thumb, fingers, thumb, fingers. Shake the hand out if it burns.'] }];
WARM.forEach(p => Object.assign(p, { kind: 'warm', band: 'beat', tone: 'edge', style: 'warm', hard: 0 }));

RC.compile = function (p) {
  const spb = p.spb || 4;
  const bars = p.bars.map(b => typeof b === 'function' ? b(spb) : Object.assign({}, b, { ev: b.ev.map(e => Object.assign({}, e)) })); if (p.key) for (const b of bars) for (const c of b.chords) if (c.length < 3) c.push(RC.number(c[1], p.key)); lean(Object.assign({}, p, { spb }), bars);
  const fr = bars.flatMap(b => b.ev).flatMap(e => e.notes).filter(n => !n.x).map(n => n.f);
  if (!fr.length) fr.push(0, 5);
  return Object.assign({ swing: null, hand: 16, hard: 0, notes: [], why: '' }, p, { spb, bars, lo: Math.min(...fr), hi: Math.max(...fr), bare: bars.some(b => b.ev.some(e => e.notes.some(n => n.f && !n.fin))) });      /* bare: a tab without fingers */
};
RC.pieces = {};
[...CASTLES, ...RIFFS, ...CHORDS, ...WARM].forEach(p => { RC.pieces[p.id] = RC.compile(p); });
RC.castles = CASTLES.map(p => p.id); RC.chords = CHORDS.map(p => p.id); RC.songs = CHORDS.filter(p => p.like).map(p => p.id); RC.riffs = [...RIFFS, ...CHORDS.filter(p => !p.like)].map(p => p.id); RC.warm = WARM.map(p => p.id);
/* what comes after what, when nobody chooses: the Castles steps, with a riff in between */
RC.road = ['c1', 'c3', 'r1', 'c2', 'c8', 'r4', 'c4', 'c9', 'r7', 'c5', 'c6', 'r3', 'c10', 'c11', 'r6', 'c7', 'c12'];
RC.styleName = { hendrix: 'Hendrix style', city: 'City Pop', jazz: 'Jazz', bossa: 'Bossa nova', blues: 'Blues', funk: 'Funk', warm: 'Warm-up', own: 'Your song' };

/* the beat a stroke belongs to, as [bar, step]: an early one belongs to the beat after it */
RC.lands = (p, i, e) => { const t = e.early ? (Math.floor(e.t / p.spb) + 1) * p.spb : e.t; return t < p.bars[i].len ? [i, t] : [(i + 1) % p.bars.length, 0]; };
/* when only bars a to b go round, an early stroke at the very end leads back to a, so it takes the chord from there */
RC.round = (p, a, b) => {
  const e = p.bars[b].ev[p.bars[b].ev.length - 1], to = p.bars[a].ev.find(x => !x.ghost && !x.early && x.notes.length > 1); if (!e || !to || !e.early || (b + 1) % p.bars.length === a || RC.lands(p, b, e)[0] === b) return p;
  const last = Object.assign({}, e, { key: 'round', notes: to.notes.map(n => Object.assign({}, n, { len: e.notes[0].len, leg: '' })) }); return Object.assign({}, p, { moves: null, bars: p.bars.map((x, i) => i === b ? Object.assign({}, x, { ev: [...x.ev.slice(0, -1), last] }) : x) });
};
/* the chords of a riff on their own, one strum each. Every string gives the first note it plays for that chord */
RC.grips = p => Object.assign({}, p, { moves: null, hand: 0, bars: p.bars.map((b, i) => Object.assign({}, b, { ev: b.chords.map(([t], k) => {
  const end = k + 1 < b.chords.length ? b.chords[k + 1][0] : b.len, mine = b.ev.filter(e => !e.ghost && !e.early && e.t >= t && e.t < end), on = new Map(); for (const e of mine) for (const n of e.notes) if (!n.x && !on.has(n.s) && (!n.leg || e === mine[0])) on.set(n.s, Object.assign({}, n, { leg: '', bend: 0, rel: 0, vib: false, len: end - t }));
  return mine.length ? { t, len: end - t, key: i + '.' + mine[0].t, v: .72, notes: [...on.values()] } : null; }).filter(Boolean) })) });

/* ---------- What is remembered: a song and a chord riff in hand, and for each one how much is known and which days it went right ---------- */
RC.fresh = () => ({ v: 3, bpm: {}, mins: 15, tune: 0, mine: [], now: [null, null], log: {}, days: [], seen: false });
RC.upgrade = d => {
  const again = { h1: 'h1b', r5: 'r5b', h3: 'h3b', h4: 'h4b', h5: 'h5b', h6: 'h6b' };             /* these were written again: whoever had one in hand gets the new one */
  if (d.v === 3) { const st = Object.assign(RC.fresh(), d); st.now = st.now.map(id => again[id] || id); return st; }
  const st = Object.assign(RC.fresh(), d.v === 2 ? d : { bpm: d.bpm || {}, tune: d.tune || 0, mine: d.mine || [], now: [null, d.main || null], mins: { 5: 5, 20: 25 }[d.mins] || 15, seen: !!d.seen, at: d.at }, { v: 3 }), [a, b] = st.now.map(id => again[id] || id);
  st.now = [st.mine.some(m => m.id === b) ? b : a || null, RC.chords.includes(b) ? b : null]; return st;             /* it used to be a Castles step and a riff */
};
RC.log = (st, id) => st.log[id] = st.log[id] || { known: 0, run: [], spot: -1 };
RC.after = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
RC.workBpm = (p, st) => Math.round(st.bpm[p.id] || p.bpm[0]);
RC.loopSeconds = (p, a, b, bpm) => p.bars.slice(a, b + 1).reduce((s, x) => s + x.len, 0) / p.spb * 60 / bpm;
const faster = (p, bpm) => Math.min(p.bpm[1], Math.max(bpm + 2, Math.round(bpm * 1.07))), slower = (p, bpm) => Math.max(Math.round(p.bpm[0] * .7), Math.round(bpm * .94));

/* The song stays until it is yours: your own first, then the road. The chords change every few days, learned to the end or not, and come round again */
const seen = (st, id) => st.log[id] || {}, idle = (st, ids) => [...ids].sort((a, b) => (seen(st, a).last || '') < (seen(st, b).last || '') ? -1 : (seen(st, a).last || '') > (seen(st, b).last || '') ? 1 : 0)[0];
RC.stay = p => 2 + Math.ceil(p.bars.length / 2);
RC.hand = st => {
  const songs = [...st.mine.map(m => m.id), ...RC.road], open = ids => ids.filter(i => !seen(st, i).passed); let [s, c] = st.now;
  if (!RC.pieces[s] || seen(st, s).passed) s = open(songs)[0] || idle(st, songs);
  if (!RC.pieces[c] || seen(st, c).stay >= RC.stay(RC.pieces[c]) || (seen(st, c).passed && open(RC.chords).length)) { const left = open(RC.chords); if (st.log[c]) st.log[c].stay = 0; c = left.find(i => !seen(st, i).last) || idle(st, left.length ? left : RC.chords); }
  return st.now = [s, c];
};
/* the one after the song in hand; when all of them are learned, the one that has rested longest */
RC.next = (st, not) => { const left = RC.road.filter(i => !not.includes(i)); return left.find(i => !seen(st, i).passed) || idle(st, left); };
RC.choose = (st, id) => { const L = RC.log(st, id); L.stay = 0; if (L.passed) { delete L.passed; delete L.due; L.run = []; } st.now[RC.chords.includes(id) ? 1 : 0] = id; };
RC.set = st => Object.keys(st.log).filter(id => RC.pieces[id] && st.log[id].passed).sort((a, b) => st.log[a].passed < st.log[b].passed ? -1 : 1);
RC.due = (st, day) => RC.set(st).filter(id => st.log[id].due <= day);
/* the bars to ask for: everything learned so far if that takes about so many seconds, or else one of several stretches of the same length: another one each day, and while there is more to learn, the newest every second day */
RC.part = (st, p, secs) => {
  const n = p.bars.length, k = Math.min(RC.log(st, p.id).known, n) || n, bpm = RC.workBpm(p, st), sec = i => RC.loopSeconds(p, i, i, bpm), cut = []; let b = k - 1, left = RC.loopSeconds(p, 0, b, bpm);
  for (let i = Math.max(1, Math.min(k, Math.ceil(left / (secs || 50) - .2))); i > 0; i--) { let a = b, sum = sec(b); while (a > i - 1 && (i === 1 || sum + sec(a - 1) / 2 <= left / i)) sum += sec(--a); cut.push([a, b]); left -= sum; b = a - 1; }
  const d = st.days.length; return cut[k < n && d % 2 ? 0 : (k < n ? d >> 1 : d) % cut.length];
};

/* What a first try from memory means. Clean: the next bars, more speed, or one of the three days. Broken: that bar is today's work.
   Three practice days running, clean first time at full speed, and it is yours; it comes back after 3 days, a week and three weeks */
const BACK = [3, 7, 21];
RC.result = function (st, id, broke, bpm, day) {
  const L = RC.log(st, id), p = RC.pieces[id], first = L.last !== day; L.last = day;
  if (broke >= 0) {
    L.spot = Math.min(broke, p.bars.length - 1); if (!first) return ''; L.run = [];
    if (L.passed) { L.gap = 0; L.due = RC.after(day, BACK[0]); } else if (L.known >= p.bars.length && (L.miss = (L.miss || 0) + 1) % 3 === 0) st.bpm[id] = slower(p, bpm);
    return '';
  }
  if (!first) return ''; L.miss = 0;
  if (L.passed) { L.gap = Math.min(2, (L.gap || 0) + 1); L.due = RC.after(day, BACK[L.gap]); return ''; }
  if (L.known < p.bars.length) return 'more';
  if (bpm < p.bpm[1]) { st.bpm[id] = faster(p, bpm); return 'faster'; }
  L.run.push(day); if (L.run.length < 3) return 'day';
  L.passed = day; L.spot = -1; L.gap = 0; L.due = RC.after(day, BACK[0]); return 'passed';
};

/* ---------- Notes to play with: solid ones fit the chord, hollow ones lead from one to the next ---------- */
const FITS = [[/^m7b5$/, [0, 3, 6, 10], [5, 8]], [/^m6$/, [0, 3, 7, 9], [2, 5]], [/^(m7|m9)$/, [0, 3, 7, 10], [2, 5]], [/^m(?!aj)/, [0, 3, 7], [5, 10]], [/^(maj7|maj9)$/, [0, 4, 7, 11], [2, 9]], [/^(6|6\/9)$/, [0, 4, 7, 9], [2]], [/^7#9$/, [0, 3, 7, 10], [5]], [/^(7b5|7#11)$/, [0, 4, 6, 10], [2, 9]], [/^7b9$/, [0, 4, 7, 10], [1, 5]], [/^(7sus4|9sus4|11)$/, [0, 5, 7, 10], [2, 9]], [/^(7|9|13)$/, [0, 4, 7, 10], [2, 9]], [/^sus2$/, [0, 2, 7], [4, 9]], [/^/, [0, 4, 7], [2, 9]]];
const played = bars => { const seen = new Set(); return bars.flatMap(b => b.ev).flatMap(e => e.notes).filter(n => !n.x && !seen.has(n.s + '.' + n.f) && seen.add(n.s + '.' + n.f)).map(n => ({ s: n.s, f: n.f, fin: n.fin, home: true })); };
RC.fit = function (p, name) {
  if (!name) return played(p.bars);                            /* no chords written down: the song's own notes */
  const c = RC.chord(name), [home, pass] = p.style === 'blues' ? [[0, 4, 7, 10], [3, 5]] : FITS.find(f => f[0].test(c.q)).slice(1);
  const fr = p.bars.flatMap(b => b.ev).flatMap(e => e.notes).filter(n => !n.x && n.f && n.fin !== 'T').map(n => n.f).sort((a, b) => a - b), lo = Math.max(1, (fr[fr.length >> 1] || 5) - 2), out = [];
  for (let s = 1; s < 6; s++) for (let f = lo <= 2 ? 0 : lo; f <= lo + 3; f++) { const d = (RC.OPEN[s] + f - c.root + 120) % 12; if (home.includes(d)) out.push({ s, f, home: true }); else if (pass.includes(d)) out.push({ s, f, home: false }); }
  return out;
};
/* three neighbours that get on best with every chord of the loop */
RC.three = function (p, a, b) {
  const names = p.bars.slice(a, b + 1).flatMap(x => x.harm.map(h => h[1])), all = new Map(), pitch = n => RC.OPEN[n.s] + n.f;
  (names.length ? names : ['']).forEach(c => RC.fit(p, c).forEach(n => { if (n.s < 2 && names.length) return; const x = all.get(pitch(n)) || { s: n.s, f: n.f, home: true, w: 0 }; x.w += n.home ? 2 : 1; all.set(pitch(n), x); }));
  const line = [...all.values()].filter(x => x.w >= names.length).sort((x, y) => pitch(x) - pitch(y)); let best = line.slice(0, 3), top = -1;
  for (let i = 0; i + 2 < line.length; i++) { const w = line[i].w + line[i + 1].w + line[i + 2].w - (pitch(line[i + 2]) - pitch(line[i])) / 12; if (w > top) { top = w; best = line.slice(i, i + 3); } }
  return best;
};
/* a riff with holes in it: open(bar, step) says which moments are left to the player */
RC.holes = (p, a, b, open) => Object.assign({}, p, { bars: p.bars.map((x, i) => {
  if (i < a || i > b) return x; let you = 0; while (you < x.len && !open(i - a, you, x.len, b - a)) you++;
  return you < x.len ? Object.assign({}, x, { you, ev: x.ev.filter(e => e.t < you) }) : x;
}) });
const YOURS = {
  rhythm: { title: 'Same notes, new rhythm', note: 'Keep every note. Start late, leave gaps, repeat one.', open: () => false },
  ending: { title: 'Same start, new ending', note: 'Start with me, then finish it your own way. Solid dots always fit, hollow ones lead between them.', open: (i, t, len, last) => i === last && (last > 1 || t >= len / 2) },
  fill: { title: 'Chord, then your fill', note: 'I play the chord, you answer it, new every time. Solid dots always fit, hollow ones lead between them.', open: (i, t, len) => t >= len / 2 },
  answer: { title: 'I play a bar, you answer', note: 'Hum the answer before you play it. Copying half of mine is allowed.', open: i => i % 2 === 1 },
  solo: { title: 'Your line over the chords', note: 'The band plays, you sing with the guitar. When the chord changes, land on a solid dot.', open: () => true },
  three: { title: 'Three notes are enough', note: 'Only these three. Change when you play them, not which ones.', open: () => true },
  hum: { title: 'Hum it, then find it', note: 'Once round you hum a line. Once round you play what you hummed.', open: () => true, turns: ['Hum a line', 'Now play it'] }
};
/* what is on offer at this moment of a set, or null while the app is playing */
RC.palette = function (S, bar, t) {
  if (!S.yours) return null; const p = RC.pieces[S.id], x = S.piece.bars[bar], keep = S.offer = S.offer || {};
  if (S.yours === 'rhythm') return keep[bar] = keep[bar] || played([p.bars[bar]]);
  if (x.you === undefined || t < x.you) return null; if (S.yours === 'three') return keep.three = keep.three || RC.three(p, S.a, S.b);
  let c = ''; for (const [at, name] of x.harm) if (at <= t || !c) c = name; return keep[c] = keep[c] || RC.fit(p, c);
};

/* ---------- A day in six steps: warm up, remember, mend, chords, play with it, one take ---------- */
const TIME = { 5: [0, 60, 150, 90, 0, 0], 15: [120, 120, 240, 180, 180, 60], 25: [180, 120, 420, 300, 360, 120] }, AGAIN = { 5: 1, 15: 2, 25: 3 }, TUNING = 35;
/* the exercise that gets the hand ready for a kind of move. With a song of your own in hand, the Castles steps do that job too */
const PREP = { bend: ['w6'], slide: ['c10', 'c5', 'c2'], hammer: ['w4', 'c11', 'c1'], pull: ['w4', 'c6'], pair: ['w2', 'c1', 'c8'], thumb: ['w5', 'c3'], chord: ['w3', 'c4'], change: ['w3', 'w5'], jump: ['c5', 'w1'], single: ['w1', 'w4'] }, HARD = { bend: 4, slide: 2, hammer: 2, pull: 2, pair: 2, thumb: 2, chord: 1.5, change: 1.5, jump: 1, single: .4 };
const LIMBER = { c1: 'w2', c3: 'w5', c8: 'w2', c4: 'w3', c9: 'w4', c6: 'w4', c11: 'w4', c7: 'w3', c12: 'w5', r7: 'w3', r4: 'w6' };
RC.warmFor = function (st) {
  const id = RC.hand(st)[0], p = RC.pieces[id], d = st.days.length, weak = RC.weakest && RC.weakest(st), j = RC.job(st, id), n = {};
  if (p.kind !== 'own' && !(weak && d % 2)) return LIMBER[id] || RC.warm[d % 2 ? 0 : 3];
  if (RC.moves) RC.moves(p).forEach(m => { if (m.bar >= j.a && m.bar <= j.b) n[m.kind] = (n[m.kind] || 0) + HARD[m.kind]; }); const top = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3), kind = weak && d % 2 ? weak : top[d % (top.length || 1)] || 'single';
  const all = PREP[kind].filter(w => w !== id && (p.kind === 'own' || RC.warm.includes(w))); return (all.length ? all : ['w1'])[(d >> 1) % (all.length || 1)];
};
const names = (a, b) => a === b ? `Bar ${a + 1}` : `Bars ${a + 1} ${b === a + 1 ? 'and' : 'to'} ${b + 1}`, small = s => s[0].toLowerCase() + s.slice(1);
/* what a riff needs today: new bars, one bar mended, more speed, or nothing much */
RC.job = function (st, id, broke) {
  const L = RC.log(st, id), p = RC.pieces[id], n = p.bars.length, k = Math.min(L.known, n), at = broke === undefined ? L.spot : broke;
  if (!k || (k < n && at < 0)) return { id, kind: 'new', a: k, b: Math.min(n - 1, k + 1) };
  if (at >= 0) return { id, kind: 'fix', a: Math.min(at, k - 1), b: Math.min(at, k - 1) };
  const [a, b] = RC.part(st, p, 24); return { id, kind: RC.workBpm(p, st) < p.bpm[1] ? 'push' : 'over', a, b };
};
RC.headline = st => ({ new: 'Learn it', fix: 'Clean it up', push: 'Push it', over: 'Own it' })[RC.job(st, RC.hand(st)[0]).kind];
/* moves that kept going wrong and are due again */
const again = (st, day) => RC.back ? RC.back(st, day).slice(0, AGAIN[st.mins]) : [];
/* what there is to play with today: the chords one day, the song the next */
const toy = (st, hand) => { const [s, c] = hand; return !RC.log(st, s).known || (st.days.length % 2 === 0 && RC.log(st, c).known) ? c : s; };
const chordList = (p, a, b) => { const all = p.bars.slice(a, b + 1).flatMap(x => x.chords.map(c => c[1])); return all.filter((c, i) => c !== all[i - 1]); };
RC.outline = function (st, day) {
  const T = TIME[st.mins], hand = RC.hand(st), [s, c] = hand.map(id => RC.pieces[id]), know = RC.log(st, s.id).known, j = RC.job(st, s.id), old = RC.due(st, day).filter(id => !hand.includes(id))[0], more = again(st, day).map(m => `${m.name}, from ${RC.pieces[m.id].title}`), y = RC.pieces[toy(st, hand)];
  return [
    { name: 'Warm-up', line: ['Tune the guitar', ...warms(st).map(id => RC.pieces[id].title)] },
    know ? { name: 'From memory', line: [`${s.title}, no tab`, old && st.mins > 5 && `Still there? ${RC.pieces[old].title}`] } : { name: 'Listen', line: [`${s.title}, hands still`] },
    { name: j.kind === 'new' && !more.length ? 'New bars' : 'The hard spot', line: [...more, j.kind === 'push' ? 'All of it, a little faster' : j.kind === 'over' ? 'Too fast, on purpose' : names(j.a, j.b)] },
    { name: 'Chords', line: [c.title, chordList(c, 0, 99).slice(0, 8).map(RC.nice).join('\u2002')] },
    { name: 'Make it yours', line: [y === c ? `Your own line over ${c.title}` : `New versions of ${s.title}`] },
    { name: 'One take', line: ['From the top, no stopping'] }
  ].map((r, k) => Object.assign({ k, secs: T[k] }, r, { line: r.line.filter(Boolean) })).filter(r => r.secs);
};

/* Each step hands over one set at a time, and what comes back is how it went.
   A set: {step, id, piece, a, b, bpm, loops, guide, band, cover, title, note, ask, secs}. It goes round and round until the player moves on; loops is how often it is meant.
   Back come: true or false (undefined: skipped), and for ask 'broke' and 'spot' a bar, or -1 for none. took: how long it really was */
const speed = (st, id, k) => Math.max(30, Math.round(RC.workBpm(RC.pieces[id], st) * (k || 1)));
function make(C, step, o) {
  const p = o.piece = o.piece || RC.pieces[o.id], bpm = o.bpm = o.bpm || speed(C.st, o.id, o.k), lead = 240 / bpm + 6, loop = RC.loopSeconds(p, o.a, o.b, bpm);
  o.step = step; o.loops = o.loops || Math.max(1, Math.round((o.want - lead) / loop)); if (o.turns) o.loops = 2 * Math.max(1, Math.round(o.loops / 2)); if (o.ask === 'broke') o.loops = Math.min(4, o.loops); o.secs = o.loops * loop + lead + (o.take ? 16 : 0); return o;
}
/* a step with a purse of seconds: go() plays a set and pays for it */
const purse = (C, step, id, secs) => { const q = { left: secs, go: function* (o) { const s = make(C, step, Object.assign({ id }, o)), v = yield s; q.left -= s.took || s.secs; return v; } }; return q; };
/* one try with the tab covered; the first one of the day is the one that counts */
const fromMemory = function* (C, q, id, o) { const p = RC.pieces[id], [a, b] = RC.part(C.st, p, o.fit), s = Object.assign({ id, a, b, band: 1, cover: true, ask: 'broke' }, o), at = yield* q.go(s); if (at !== undefined) { C.today[id] = at; C.told = RC.result(C.st, id, at, speed(C.st, id), C.day); } return at; };
const hear = (p, secs) => { let b = 0; while (b < p.bars.length - 1 && RC.loopSeconds(p, 0, b + 1, p.bpm[1]) <= secs) b++; return { id: p.id, a: 0, b, bpm: p.bpm[1], want: 18, guide: 1, band: 1, hear: true, title: p.title, note: p.why || 'Hands still. Hear how it goes.' }; };

const warms = st => { const first = RC.warmFor(st), rest = RC.warm.filter(w => w !== first); return st.mins > 15 ? [first, rest[st.days.length % rest.length]] : [first]; };
function* warmUp(C) {
  const { st } = C, ids = warms(st);
  for (const id of ids) { const p = RC.pieces[id]; if (yield make(C, 0, { id, a: 0, b: p.bars.length - 1, want: (C.T[0] - TUNING) / ids.length, guide: 1, band: 1, title: p.title, note: p.kind === 'warm' ? p.notes[0] : p.why })) st.bpm[id] = Math.min(p.bpm[1], speed(st, id) + 2); }
}
function* recall(C) {
  const { st, day, hand } = C, id = hand[0], p = RC.pieces[id], q = purse(C, 1, id, C.T[1]);
  let at; if (!RC.log(st, id).known) { yield* q.go(hear(p, 60)); C.heard = id; yield* q.go(Object.assign(hear(p, 24), { want: 32, title: 'Hum it', note: 'Hands still, sing along, as badly as you like. Your fingers need something to follow.' })); } else {
    at = yield* fromMemory(C, q, id, { fit: st.mins === 5 ? 40 : 50, want: 44, title: p.title, note: 'No tab. If you get stuck, tap that bar, look, and carry on.' });
    if (at >= 0 && q.left > 45) { const a = Math.max(0, at - 1), known = RC.log(st, id).known; yield* q.go({ a, b: at, k: .85, want: 22, guide: 1, title: 'Look it up', note: 'With the tab this time. Watch what comes before it.' }); if (q.left > 25) yield* q.go({ a: Math.max(0, at - 2), b: Math.min(known - 1, at + 1), want: 30, band: 1, cover: true, title: 'And again, no tab', note: 'Finding it a second time is what makes it stay.' }); }
  }
  if (st.mins > 5) for (const o of RC.due(st, day).filter(i => !hand.includes(i)).slice(0, st.mins > 15 ? 2 : 1)) if (q.left > 20) yield* fromMemory(C, q, o, { fit: 30, want: 30, title: RC.pieces[o].title, note: 'You passed this one a while ago. Is it still there?' });
  if (at === -1 && q.left > 40) { const [a, b] = RC.part(st, p, 40), m = b > a ? a + 1 + st.days.length % (b - a) : a; if (m > a) yield* q.go({ a: m, b, want: Math.min(34, q.left - 10), band: 1, cover: true, title: `Start at bar ${m + 1}`, note: 'Anybody can start at the top. This is how you get back in when something goes wrong.' }); }
  C.more = Math.max(0, q.left);                                /* nothing old to look at: more time for the hard spot */
}
function* hard(C) {
  const { st, hand } = C; if (seen(st, hand[0]).passed === C.day) hand[0] = RC.hand(st)[0];                        /* passed a minute ago: on to the next one */
  const own = RC.pieces[hand[0]].kind === 'own', q = purse(C, 2, hand[0], C.T[2] + (C.more || 0)); C.more = 0; const kind = yield* work(C, q, hand[0], true), done = kind === 'push' || kind === 'over';
  /* time to spare: play it through, or when it needs no more than that, give the next one a head start */
  if ((own || !done) && q.left > 45 && RC.log(st, hand[0]).known) { const [a, b] = RC.part(st, RC.pieces[hand[0]], 70); yield* q.go({ a, b, k: .9, want: Math.min(70, q.left - 10), band: 1, title: 'Play it through', note: 'No stopping. A wrong note is gone the moment you play the next one.' }); }
  if (!own && (done || C.T[2] > 300)) for (const seen = [...hand]; q.left > 95; ) { const next = RC.next(st, seen); if (!next) break; seen.push(next); yield* work(C, q, next); }
  C.more = Math.max(0, q.left);
}
function* work(C, q, id, main) {
  const { st, day } = C, p = RC.pieces[id], n = p.bars.length, L = RC.log(st, id), done = new Set(), j = RC.job(st, id, C.today[id]);
  const one = (m, o) => Object.assign({ id: m.id, piece: RC.drill(RC.pieces[m.id], m.key), a: 0, b: 0, loops: 5, title: m.name, ask: 'five', drill: m.key }, o);
  /* a move at a time first: the ones the microphone caught going wrong, coming back before they are forgotten */
  if (main) for (const m of again(st, day)) { const late = m.spot.gap > 0, ok = yield* q.go(one(m, { k: late ? 1 : .85, note: `${RC.pieces[m.id].title}, bar ${m.bar + 1}. ${late ? 'It went well last time. Is it still there?' : 'This move goes wrong most often.'}` })); done.add(m.id + m.key); if (ok !== undefined) RC.met(st, m.spot, ok, day); }
  if (!L.known && C.heard !== id) yield* q.go(Object.assign(hear(p, 40), main ? {} : { note: 'Time to spare, so here is what comes next. Hands still.' }));
  if (j.kind !== 'fix' && L.spot >= 0 && L.spot < L.known) { const at = L.spot; if (yield* q.go({ id, a: at, b: at, loops: 5, title: `${names(at, at)}, as promised`, note: 'You picked this one last time. Five clean in a row.', ask: 'five' })) L.spot = -1; }
  /* one bar, slow enough for five clean ones, then a little faster, then back into the riff */
  if (j.kind === 'fix') {
    const bar = j.a, stop = L.known < n ? q.left / 2 : 45, m = RC.weak && RC.weak(st, id, bar, .8)[0]; let k = .7, miss = 0;
    if (m && !done.has(id + m.key)) yield* q.go(one(m, { k, note: `This is where bar ${m.bar + 1} breaks. Only these two beats.` }));
    for (let i = 0; !i || (q.left > stop && k < 1.12 && i < 6); i++) {
      const ok = yield* q.go({ id, a: bar, b: bar, k, loops: 5, guide: i ? 0 : 1, title: names(bar, bar), note: i ? (miss ? 'Slower. Five clean ones beat fifty rough ones.' : 'A little faster.') : p.bars[bar].tip || p.notes[1] || 'Slow enough that you cannot miss.', ask: 'five' });
      if (ok === undefined) break; if (ok) { if (k >= .99) L.spot = -1; if (miss) break; k *= 1.1; } else { if (miss++) break; k *= .88; }      /* twice not clean: enough for today, it comes back tomorrow */
    }
    if (L.known > 1) yield* q.go({ id, a: Math.max(0, bar - 1), b: Math.min(L.known - 1, bar + 1), k: .92, want: 26, band: 1, title: 'Back into it', note: 'Play into it and out of it. That is where it breaks next.' });
  }
  if (L.known < n && (j.kind === 'new' || q.left > 60)) {
    const a = L.known; let b = a, k = .7; C.fresh = true;
    for (let bar = a; bar < Math.min(n, a + 4); bar++) {
      if (bar > a && q.left < (bar - a < 2 ? 75 : 170)) break; b = bar; const ok = yield* q.go({ id, a: bar, b: bar, k, loops: 5, guide: 1, title: names(bar, bar), note: p.bars[bar].tip || (bar === a && p.notes[0]) || 'Listen once, then join in.', ask: 'five' });
      if (ok === false && q.left > 130) yield* q.go({ id, a: bar, b: bar, k: k * .88, loops: 5, guide: 1, title: names(bar, bar), note: 'Slower. Five clean ones beat fifty rough ones.', ask: 'five' });
    }
    if (yield* q.go({ id, a, b, k: .78, want: 28, guide: 1, title: a === b ? 'Again, a little faster' : `${names(a, b)} together`, note: 'Think about the join, not the notes.' })) { L.known = b + 1; L.last = day; }
    if (a) yield* q.go({ id, a: Math.max(0, a - 2), b, k: .82, want: 28, band: 1, title: `Into ${small(names(a, b))}`, note: 'Start two bars earlier and play on into the new part.' });
    if (q.left > 35) yield* q.go({ id, a, b, k: .9, want: 28, band: 1, title: 'On your own', note: 'Without me now.' });
  } else if (j.kind === 'push') {
    for (let i = 0, miss = 0; !i || (q.left > 38 && i < 8); i++) {
      const was = speed(st, id), ok = yield* q.go({ id, a: j.a, b: j.b, want: 34, band: 1, title: miss ? 'A little slower' : 'A little faster', note: miss ? 'Get it clean here first.' : i ? 'Still clean? Once more.' : p.notes[3] || '', ask: 'clean' }); if (ok === undefined || (ok && (miss || was >= p.bpm[1]))) break;
      if (ok) st.bpm[id] = faster(p, speed(st, id)); else { if (miss++) break; st.bpm[id] = slower(p, speed(st, id)); }
    }
  } else if (j.kind === 'over') yield* q.go({ id, a: j.a, b: j.b, bpm: Math.round(p.bpm[1] * 1.1), want: 40, guide: 1, band: 1, easy: true, title: 'Too fast, on purpose', note: 'Hang on. After this, the real speed feels slow.' });
  return j.kind;
}
/* The shapes first, then the rhythm, then with nothing but the names of the chords */
function* changes(C) {
  const { st, day, hand } = C, id = hand[1], p = RC.pieces[id], n = p.bars.length, L = RC.log(st, id), q = purse(C, 3, id, C.T[3] + (st.mins === 5 && C.more || 0)); if (L.day !== day) { L.day = day; L.stay = (L.stay || 0) + 1; }
  const name = b => RC.nice(chordList(p, b, b)[0] || ''), tips = (a, b) => p.bars.slice(a, b + 1).map(x => x.tip).filter(Boolean); let at;
  if (!L.known) yield* q.go(hear(p, 30));
  else {
    at = yield* fromMemory(C, q, id, { fit: 32, want: 30, title: 'Only the names', note: `${p.idea || 'Read the chord, grab the shape.'} Stuck? Tap the bar.` });
    if (at >= 0) {
      const a = at ? at - 1 : 0, b = at || Math.min(1, L.known - 1); if (b > a) yield* q.go({ piece: RC.grips(p), a, b, loops: 5, guide: 1, title: `${name(a)} to ${name(b)}`, note: tips(b, b)[0] || 'Only the change, one strum each. Move the fingers together.', ask: 'five' });
      yield* q.go({ a: at, b: at, k: .85, loops: 5, guide: 1, title: names(at, at), note: p.notes[1] || 'Slow enough that you cannot miss.', ask: 'five' });
    }
  }
  if (L.known < n && (!L.known || q.left > 75)) {
    const a = L.known, b = Math.min(n - 1, a + 1); yield* q.go({ piece: RC.grips(p), a, b, k: .9, want: 26, guide: 1, title: 'Just the shapes', note: tips(a, b)[0] || p.notes[0] });
    yield* q.go({ a, b, k: .75, loops: 5, guide: 1, title: names(a, b), note: tips(a, b)[1] || p.notes[1] || 'Now the rhythm. Listen once, then join in.', ask: 'five' });
    if (yield* q.go({ a, b, k: .88, want: 26, band: 1, title: 'With the band', note: p.notes[2] || 'Without me now.' })) { L.known = b + 1; L.last = day; C.fresh2 = true; }
  }
  if (L.known) for (let i = 0; q.left > 32 && i < 4; i++) {
    const [a, b] = RC.part(st, p, 24), was = speed(st, id), more = !C.fresh2 && at === -1 && L.known >= n && was < p.bpm[1], ok = yield* q.go({ a, b, k: C.fresh2 ? .92 : 1, want: more ? Math.max(34, C.T[3] / 4) : Math.min(100, q.left - 6), band: 1, title: i ? 'A little faster' : `${a || b < Math.min(n, L.known) - 1 ? names(a, b) : 'All of it'}, with the band`, note: (i ? p.notes[3] : C.fresh2 ? at === undefined ? p.idea : p.notes[3] : p.notes[2]) || '', ask: 'clean' }); if (!ok || !more) break; st.bpm[id] = faster(p, was);
  }
  /* a long day has room for one from before */
  const old = C.T[3] > 200 && q.left > 60 && idle(st, RC.chords.filter(i => i !== id && RC.log(st, i).known)); if (old) { yield* fromMemory(C, q, old, { fit: 32, want: 36, title: RC.pieces[old].title, note: 'Only the names. Is it still there?' }); if (q.left > 40) { const [a, b] = RC.part(st, RC.pieces[old], 24); yield* q.go({ id: old, a, b, want: Math.min(90, q.left - 6), band: 1, title: 'With the band', note: RC.pieces[old].notes[2] || '' }); } }
}
function* yours(C) {
  const { st, hand } = C, first = toy(st, hand), secs = C.T[4] + Math.min(C.more || 0, C.T[4] * .4), sets = []; C.more = 0;
  for (const id of [first, hand.find(x => x !== first)]) {
    if (!RC.log(st, id).known) continue; const p = RC.pieces[id], [a, b] = RC.part(st, p, 20), way = (st.days.length >> 1) % 2, pad = p.kind === 'castles' || p.kind === 'own' || p.style === 'city';
    const menu = p.kind === 'chords' ? (way ? ['three', 'answer', 'solo'] : ['rhythm', 'solo', 'hum']) : pad ? (way ? ['ending', 'three', 'fill', 'hum'] : ['rhythm', 'fill', 'answer', 'hum']) : way ? ['ending', 'three', 'answer', 'hum'] : ['rhythm', 'three', 'answer', 'hum'];
    for (const m of menu) if (m !== 'answer' || b > a) sets.push({ m, id, a, b });
  }
  const n = Math.min(sets.length, Math.max(2, Math.round(secs / 65)));       /* a longer round means more versions, not longer ones */
  for (const { m, id, a, b } of sets.slice(0, n)) { const Y = YOURS[m]; yield make(C, 4, { id, piece: RC.holes(RC.pieces[id], a, b, Y.open), a, b, k: .9, want: secs / n, guide: m === 'rhythm' ? 0 : 1, band: 1, yours: m, turns: Y.turns, title: Y.title, note: Y.note }); }
}
/* once through, then listen to it */
function* oneTake(C) {
  const { st, hand } = C; for (const id of st.mins === 25 ? hand : [hand[0]]) {
    const p = RC.pieces[id], known = RC.log(st, id).known; if (!known) continue; const [a, b] = RC.part(st, p, 62), spot = yield make(C, 5, { id, a, b, want: 38, band: 1, cover: C.today[id] === -1 && !(id === hand[0] ? C.fresh : C.fresh2), take: true, title: p.title, note: 'Once, all the way. Whatever happens, don’t stop.', ask: 'spot' });
    if (spot >= 0) RC.log(st, id).spot = Math.min(spot, p.bars.length - 1);
  }
}
const STEPS = [warmUp, recall, hard, changes, yours, oneTake];
/* the day: its rows for the first page, and every step to be opened when its turn comes, or when somebody wants to go there straight away */
RC.plan = function (st, day) { const C = { st, day, T: TIME[st.mins], hand: RC.hand(st).slice(), today: {} }, rows = RC.outline(st, day); return { rows, open: k => STEPS[k](C), get told() { const t = C.told; C.told = ''; return t || ''; } }; };
/* one line about what comes next */
RC.tomorrow = function (st, day) {
  const m = day && RC.back && RC.back(st, RC.after(day, 1))[0]; if (m) return `Next time: ${m.name}, from ${RC.pieces[m.id].title}.`;
  const id = RC.hand(st)[0], j = RC.job(st, id), t = RC.pieces[id].title, run = RC.log(st, id).run.length;
  if (run) return `${t}: ${run} of 3 clean days.`; return j.kind === 'push' ? `Next time: ${t} at ${RC.workBpm(RC.pieces[id], st)}.` : j.kind === 'over' ? 'Next time: from memory, first try.' : `Next time: ${t}, ${small(names(j.a, j.b))}.`;
};
/* everything that is yours, one after the other */
RC.show = function* (st) { for (const id of RC.set(st)) { const piece = RC.pieces[id], bpm = Math.max(piece.bpm[1], RC.workBpm(piece, st)), b = piece.bars.length - 1, loop = RC.loopSeconds(piece, 0, b, bpm), loops = Math.max(1, Math.round(34 / loop)); yield { step: 0, id, piece, a: 0, b, bpm, loops, band: 1, cover: true, title: piece.title, note: '', secs: loops * loop + 240 / bpm + 6 }; } };
/* for the day something becomes yours: a slightly bigger audience each time */
RC.dares = ['Play it on your feet, strap on, start to finish.', 'Film one take on your phone. Don’t watch it yet.', 'Watch the last video. Pick one thing to fix, then film it again.', 'Play it for one person. Tell them it takes thirty seconds.', 'Send a clip to a friend.', 'Play two riffs in a row for two people.', 'Play three in a row for someone, with no stop between them.', 'Take your set out: a party, a jam night, an open mic.'];
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
