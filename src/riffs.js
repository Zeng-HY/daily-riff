/* The teaching content: every exercise, how one day's fifteen minutes are put together, and when a riff is yours.
   Note writing:  <count> <notes> <length in steps>
     notes  = String+fret:finger, joined by "+"   e.g.  E3:T+G4:2
     > in front: dig in,  < in front: barely touch it   (without them the beat and the style decide)
     ^ hammer-on or pull-off from the last note on that string,  / slide from it
     ~ vibrato,  b2 bend up two semitones,  r2 start bent and release,  =6 ring longer than the event
     x = muted strum                                                                                  */
(function (root) {
'use strict';
const RC = root.RC = root.RC || {};
const S = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
RC.OPEN = [40, 45, 50, 55, 59, 64];
RC.STRINGS = ['E', 'A', 'D', 'G', 'B', 'e'];

const NOTE = /^([\^\/])?([EADGBe])(\d+)(?::([T0-4]))?(?:(b|r)([\d.]+))?(~)?(?:=([\d.]+))?$/;
function count(c, spb) {
  const m = /^(\d)(e|&|a)?$/.exec(c);
  if (!m) throw new Error('bad count "' + c + '"');
  const off = spb === 3 ? { '&': 1, a: 2 } : { e: 1, '&': 2, a: 3 };
  return (m[1] - 1) * spb + (m[2] ? off[m[2]] : 0);
}
function events(text, spb) {
  return text.split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const p = s.split(/\s+/);
    if (p.length !== 3) throw new Error('bad event "' + s + '"');
    const t = count(p[0], spb), len = +p[2], mark = p[1][0] === '>' ? 1 : p[1][0] === '<' ? -1 : 0, say = mark ? p[1].slice(1) : p[1];
    if (say === 'x') return { t, len, mark, ghost: true, notes: [2, 3, 4].map(s => ({ s, x: true, len })) };
    const notes = say.split('+').map(tok => {
      const m = NOTE.exec(tok);
      if (!m) throw new Error('bad note "' + tok + '" in "' + s + '"');
      const f = +m[3];
      return { s: S[m[2]], f, fin: f === 0 ? '0' : (m[4] || ''), leg: m[1] === '^' ? 'h' : m[1] === '/' ? 's' : '',
        bend: m[5] === 'b' ? +m[6] : 0, rel: m[5] === 'r' ? +m[6] : 0, vib: !!m[7], len: m[8] ? +m[8] : len };
    });
    return { t, len, mark, notes };
  });
}
/* how hard each stroke is picked, 0 to 1. A player leans on the beat, a jazz player between the beats, and a melody rises and falls */
const LEAN = { hendrix: [.76, .56, .66, .56, .06], city: [.7, .54, .62, .54, .1], funk: [.74, .54, .64, .56, .12], blues: [.74, .58, .64, .58, .04], jazz: [.6, .6, .7, .7, 0] };
function lean(p, bars) {
  const [on, e, and, a, back] = LEAN[p.style] || LEAN.hendrix;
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
RC.chord = function (name) {
  const m = /^([A-G])(#|b)?(.*)$/.exec(name);
  return { root: (ROOTS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12, q: m[3] };
};
/* bar('G', '...')  or  bar('Gm7 3&:C9', '...', bass)  - names are placed on their count */
function bar(chords, text, bass) {
  return spb => {
    const place = str => str.split(' ').map((c, i) => {
      const k = c.indexOf(':');
      return k < 0 ? [i ? NaN : 0, c] : [count(c.slice(0, k), spb), c.slice(k + 1)];
    });
    return { len: 4 * spb, ev: events(text, spb), chords: place(chords), harm: place(bass || chords) };
  };
}
const strum = (pattern, grips) => pattern.replace(/\b([PQ])\b/g, (_, k) => grips[k]);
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
const POOL = '1 >P 3; 1a x 1; 2 >x 1; 2e x 1; 2& P 1; 2a P 1; 3 x 1; 3e x 1; 3& >Q 3; 4e x 1; 4& x 1; 4a <x 1';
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
{ id: 'r2', title: 'Night Bus', style: 'city', band: 'city', tone: 'city', bpm: [72, 104], hand: 16, hard: 1,
  bars: [
    bar('Fmaj7', strum(NIGHT, same('D10:2+G9:1+B10:3'))),
    bar('Em7', strum(NIGHT, same('D9:3+G7:1+B8:2'))),
    bar('Dm7', strum(NIGHT, same('D7:3+G5:1+B6:2'))),
    bar('Cmaj7', strum(NIGHT, same('D5:2+G4:1+B5:3')))],
  why: 'City Pop rhythm guitar: small chords, light hand, lots of air.',
  notes: ['Three strings only. Get the strum on the first chord. The other three are the same strum, lower down.',
    'On an X, touch the strings but don’t press. If a note rings, that is too much pressure.',
    'Play lighter than you think. The band carries the weight and you are the sparkle.',
    'Change chords during the two X strokes at the end of each bar.'] },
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
{ id: 'r5', title: 'Rooftop Pool', style: 'city', band: 'city', tone: 'city', bpm: [72, 104], hand: 16, hard: 3,
  bars: [
    bar('Fmaj7', strum(POOL, same('D3:1+G5:3+B5:3+e5:3'))),
    bar('E7', strum(POOL, same('D2:1+G4:3+B3:2+e4:4'))),
    bar('Am7', strum(POOL, same('D5:1+G5:1+B5:1+e5:1'))),
    bar('Gm7 3&:C9', strum(POOL, { P: 'D3:1+G3:1+B3:1+e3:1', Q: 'D2:1+G3:3+B3:3+e3:3' }))],
  why: 'The change behind a lot of City Pop: five chords, all inside four frets.',
  notes: ['Learn the grips without strumming. Press, lift, press again, until the hand finds each one by itself.',
    'Move only the fingers that have to move.',
    'Let the first chord of each bar bloom, then keep everything after it short.',
    'Gm7 to C9 comes quickly. Think of the pair as one gesture.'] },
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
{ id: 'w5', title: 'Thumb clamp', bpm: [60, 96], hand: 8, bars: [bar('G', clamp(3)), bar('A', clamp(5))],
  why: 'Gets the thumb used to the low string.', notes: ['Thumb, fingers, thumb, fingers. Shake the hand out if it burns.'] }];
WARM.forEach(p => Object.assign(p, { kind: 'warm', band: 'beat', tone: 'edge', style: 'warm', hard: 0 }));

RC.compile = function (p) {
  const spb = p.spb || 4;
  const bars = p.bars.map(b => typeof b === 'function' ? b(spb) : Object.assign({}, b, { ev: b.ev.map(e => Object.assign({}, e)) })); lean(Object.assign({}, p, { spb }), bars);
  const fr = bars.flatMap(b => b.ev).flatMap(e => e.notes).filter(n => !n.x).map(n => n.f);
  if (!fr.length) fr.push(0, 5);
  return Object.assign({ swing: null, hand: 16, hard: 0, notes: [], why: '' }, p, { spb, bars, lo: Math.min(...fr), hi: Math.max(...fr) });
};
RC.pieces = {};
[...CASTLES, ...RIFFS, ...WARM].forEach(p => { RC.pieces[p.id] = RC.compile(p); });
RC.castles = CASTLES.map(p => p.id); RC.riffs = RIFFS.map(p => p.id); RC.warm = WARM.map(p => p.id);
RC.styleName = { hendrix: 'Hendrix style', city: 'City Pop', jazz: 'Jazz', blues: 'Blues', funk: 'Funk', warm: 'Warm-up', own: 'Yours' };

/* ---------- What is remembered: two riffs in hand, and for each one how much is known and which days it went right ---------- */
RC.fresh = () => ({ v: 2, bpm: {}, mins: 15, tune: 0, mine: [], now: [], log: {}, days: [], seen: false });
RC.upgrade = d => d.v === 2 ? Object.assign(RC.fresh(), d) : Object.assign(RC.fresh(), { bpm: d.bpm || {}, tune: d.tune || 0, mine: d.mine || [], now: [null, d.main || null], mins: { 5: 5, 20: 25 }[d.mins] || 15, seen: !!d.seen, at: d.at });
RC.log = (st, id) => st.log[id] = st.log[id] || { known: 0, run: [], spot: -1 };
RC.after = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
RC.workBpm = (p, st) => Math.round(st.bpm[p.id] || p.bpm[0]);
RC.loopSeconds = (p, a, b, bpm) => p.bars.slice(a, b + 1).reduce((s, x) => s + x.len, 0) / p.spb * 60 / bpm;
const faster = (p, bpm) => Math.min(p.bpm[1], Math.max(bpm + 2, Math.round(bpm * 1.07))), slower = (p, bpm) => Math.max(Math.round(p.bpm[0] * .7), Math.round(bpm * .94));

/* one Castles step and one riff; when one is passed, the next in line takes its place */
RC.hand = st => {
  const line = [RC.castles, RC.riffs], all = [...RC.castles, ...RC.riffs, ...st.mine.map(m => m.id)], out = [], last = id => (st.log[id] || {}).last || '';
  line.forEach((ids, k) => { let id = st.now[k]; if (!RC.pieces[id] || RC.log(st, id).passed) id = st.now[k] = ids.find(i => !(st.log[i] || {}).passed) || null; if (id) out.push(id); });
  while (out.length < 2) out.push(all.filter(i => !out.includes(i)).sort((a, b) => last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0)[0]);     /* nothing new left: the one not played for longest */
  return out;
};
RC.choose = (st, id) => { const L = RC.log(st, id); if (L.passed) { delete L.passed; delete L.due; L.run = []; } st.now[RC.castles.includes(id) ? 0 : 1] = id; };
RC.set = st => Object.keys(st.log).filter(id => RC.pieces[id] && st.log[id].passed).sort((a, b) => st.log[a].passed < st.log[b].passed ? -1 : 1);
RC.due = (st, day) => RC.set(st).filter(id => st.log[id].due <= day);
/* the bars to ask for: the whole of a short riff; of a long one the last four learned, and once it is all learned, a different eight each day */
RC.part = (st, p) => { const n = p.bars.length, k = Math.min(RC.log(st, p.id).known, n); if (k < n) return [Math.max(0, k - 4), Math.max(0, k - 1)]; const i = 8 * (st.days.length % Math.ceil(n / 8)); return [i, Math.min(n, i + 8) - 1]; };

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
const FITS = [[/^m/, [0, 3, 7], [5, 10]], [/^7#9$/, [0, 3, 7, 10], [5]], [/^(7|9|13)$/, [0, 4, 7, 10], [2, 9]], [/^sus2$/, [0, 2, 7], [4, 9]], [/^/, [0, 4, 7], [2, 9]]];
const played = bars => { const seen = new Set(); return bars.flatMap(b => b.ev).flatMap(e => e.notes).filter(n => !n.x && !seen.has(n.s + '.' + n.f) && seen.add(n.s + '.' + n.f)).map(n => ({ s: n.s, f: n.f, fin: n.fin, home: true })); };
RC.fit = function (p, name) {
  if (!name) return played(p.bars);                            /* no chords written down: the song's own notes */
  const c = RC.chord(name), [home, pass] = p.style === 'blues' ? [[0, 4, 7, 10], [3, 5]] : c.q === 'maj7' ? [[0, 4, 7, 11], [2, 9]] : FITS.find(f => f[0].test(c.q)).slice(1);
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

/* ---------- Fifteen minutes: from memory, the hard spot, swap, make it yours, one take ---------- */
const TIME = { 5: [60, 180, 0, 0, 60], 15: [120, 300, 180, 240, 60], 25: [120, 540, 240, 360, 120] }, WARM_UP = 120;
const LIMBER = { c1: 'w2', c3: 'w5', c8: 'w2', c4: 'w3', c9: 'w4', c6: 'w4', c11: 'w4', c7: 'w3', c12: 'w5', r2: 'w3', r5: 'w3', r7: 'w3', r4: 'w4' };
const names = (a, b) => a === b ? `Bar ${a + 1}` : `Bars ${a + 1} ${b === a + 1 ? 'and' : 'to'} ${b + 1}`;
/* what a riff needs today: new bars, one bar mended, more speed, or nothing much */
RC.job = function (st, id, broke) {
  const L = RC.log(st, id), p = RC.pieces[id], n = p.bars.length, k = Math.min(L.known, n), [a, b] = RC.part(st, p), at = broke === undefined ? L.spot : broke;
  if (!k || (k < n && at < 0)) return { id, kind: 'new', a: k, b: Math.min(n - 1, k + 1), w: 3 };
  if (at >= 0) return { id, kind: 'fix', a: Math.min(at, k - 1), b: Math.min(at, k - 1), w: 3 };
  return RC.workBpm(p, st) < p.bpm[1] ? { id, kind: 'push', a, b, w: 2 } : { id, kind: 'over', a, b, w: 1 };
};
RC.headline = st => { const k = RC.hand(st).map(id => RC.job(st, id).kind); return k.includes('new') ? 'Learn it' : k.includes('fix') ? 'Clean it up' : k.includes('push') ? 'Push it' : 'Own it'; };
/* the two take turns: one is made new, the other is recorded, and tomorrow the other way round */
const turn = (st, k) => { const h = RC.hand(st), known = h.filter(id => RC.log(st, id).known), of = known.length ? known : h; return of[(st.days.length + k) % of.length]; };
const warmFor = st => LIMBER[RC.hand(st)[st.days.length % 2]] || 'w1';
RC.outline = function (st, day) {
  const T = TIME[st.mins], hand = RC.hand(st), name = id => RC.pieces[id].title, jobs = hand.map(id => RC.job(st, id)), know = hand.some(id => RC.log(st, id).known), old = RC.due(st, day).filter(id => !hand.includes(id))[0];
  const need = [...jobs].sort((x, y) => y.w - x.w), one = need[0].w > need[1].w ? need[0] : jobs[st.days.length % 2], work = (st.mins === 5 ? [one] : jobs).map(j => `${name(j.id)}: ${j.kind === 'push' ? 'a little faster' : j.kind === 'over' ? 'too fast, on purpose' : names(j.a, j.b).toLowerCase()}`);
  return [
    { i: -1, name: 'Warm-up', line: [name(warmFor(st))], secs: st.mins === 25 ? WARM_UP : 0 },
    know ? { name: 'From memory', line: ['Both, no tab', old && st.mins > 5 && `Still there? ${name(old)}`] } : { name: 'Listen', line: ['Hear both, hands still'] },
    { name: jobs.every(j => j.kind === 'new') ? 'Learn it' : 'The hard spot', line: work },
    { name: 'Swap', line: ['Back and forth, with the band'] },
    { name: 'Make it yours', line: [`New versions of ${name(turn(st, 0))}`] },
    { name: 'One take', line: [st.mins === 25 ? 'One of each, no stopping' : `${name(turn(st, 1))}, no stopping`] }
  ].map((r, k) => Object.assign({ i: k - 1, secs: T[k - 1] }, r, { line: r.line.filter(Boolean) })).filter(r => r.secs);
};
/* The day, one set at a time. Each yield is something to play, and what comes back is the player's answer.
   A set: {round, id, piece, a, b, bpm, loops, guide, band, cover, title, note, ask, secs} */
RC.day = function* (st, day) {
  const T = TIME[st.mins], start = RC.hand(st), today = {}, fresh = new Set(), speed = (id, k) => Math.max(30, Math.round(RC.workBpm(RC.pieces[id], st) * (k || 1)));
  const make = o => {
    const p = o.piece = o.piece || RC.pieces[o.id], bpm = o.bpm = o.bpm || speed(o.id, o.k), lead = 240 / bpm + 1, loop = RC.loopSeconds(p, o.a, o.b, bpm);
    o.loops = o.loops || Math.max(1, Math.round((o.want - lead) / loop)); if (o.turns) o.loops = 2 * Math.max(1, Math.round(o.loops / 2)); o.secs = o.loops * loop + lead + (o.take ? 22 : o.ask ? 7 : 4); return o;
  };
  const listen = (id, round) => { const p = RC.pieces[id]; return make({ round, id, a: 0, b: Math.min(3, p.bars.length - 1), bpm: p.bpm[1], want: 18, guide: 1, band: 1, hear: true, title: p.title, note: p.why }); };

  if (st.mins === 25) { const id = warmFor(st), p = RC.pieces[id]; yield make({ round: -1, id, a: 0, b: p.bars.length - 1, want: WARM_UP - 14, guide: 1, title: p.title, note: p.notes[0] }); st.bpm[id] = Math.min(p.bpm[1], speed(id) + 2); }

  /* 1. no tab; on the very first day there is nothing to remember yet, so listen */
  const known = start.filter(id => RC.log(st, id).known), old = st.mins > 5 ? RC.due(st, day).filter(id => !start.includes(id)).slice(0, st.mins > 15 ? 2 : 1) : [], ask = [...known, ...old]; let pot = T[0] + T[1];
  for (const id of start) if (!RC.log(st, id).known) { const s = listen(id, 0); pot -= s.secs; yield s; }
  for (const id of ask) {
    const p = RC.pieces[id], [a, b] = RC.part(st, p), s = make({ round: 0, id, a, b, want: Math.min(38, T[0] / ask.length - 9), band: 1, cover: true, title: p.title, note: old.includes(id) ? 'You passed this one a while ago. Is it still there?' : 'No tab. If you get stuck, tap that bar, look, and carry on.', ask: 'broke' });
    pot -= s.secs; const at = yield s; if (at === null) today[id] = Math.min(Math.max(p.hard, a), b); else { today[id] = at; s.said = RC.result(st, id, at, s.bpm, day); }     /* nobody answered: work on the hard bar, judge nothing */
  }

  /* 2. only what broke, slow enough for five clean ones, then a little faster */
  const hand = RC.hand(st), odd = st.days.length % 2, jobs = (odd ? [hand[1], hand[0]] : hand).map(id => RC.job(st, id, today[id])).sort((x, y) => y.w - x.w);
  for (const [i, j] of jobs.entries()) {
    if (st.mins === 5 && i && pot < 60) break;                 /* five minutes are enough for one of them */
    const id = j.id, p = RC.pieces[id], L = RC.log(st, id); let left = st.mins === 5 ? pot : pot * j.w / jobs.slice(i).reduce((s, x) => s + x.w, 0), miss = 0, ok; const spend = o => { const s = make(Object.assign({ round: 1, id }, o)); left -= s.secs; pot -= s.secs; return s; };
    if (!start.includes(id) && !L.known) yield spend(listen(id, 1));
    if (j.kind !== 'fix' && L.spot >= 0 && L.spot < L.known) { const at = L.spot; ok = yield spend({ a: at, b: at, loops: 5, title: `${names(at, at)}, as promised`, note: 'You picked this one last time. Five clean in a row.', ask: 'five' }); if (ok) L.spot = -1; }
    if (j.kind === 'new') {
      let k = .7; fresh.add(id);
      for (let bar = j.a; bar <= j.b; bar++) {
        ok = yield spend({ a: bar, b: bar, k, loops: 5, guide: 1, title: names(bar, bar), note: bar === j.a && p.notes[0] || 'Listen once, then join in.', ask: 'five' });
        if (!ok && left > 60 + (j.b - bar) * 45) yield spend({ a: bar, b: bar, k: k * .88, loops: 5, guide: 1, title: names(bar, bar), note: 'Slower. Five clean ones beat fifty rough ones.', ask: 'five' });
      }
      for (let pass = 0; !pass || left > 34; pass++, k = Math.min(1, k + .08)) { yield spend({ a: j.a, b: j.b, k: k + .08, want: 30, guide: pass ? 0 : 1, band: pass ? 1 : 0, title: j.a === j.b ? 'Again, on your own' : `${names(j.a, j.b)} together`, note: pass ? 'Without me now.' : 'Think about the join, not the notes.' }); L.known = Math.max(L.known, j.b + 1); L.last = day; }
    } else if (j.kind === 'fix') {
      const [lo, hi] = RC.part(st, p); let k = .7;
      for (let go = 0; !go || left > 60; go++) {
        ok = yield spend({ a: j.a, b: j.b, k, loops: 5, guide: go ? 0 : 1, title: names(j.a, j.b), note: go ? (miss ? 'The same speed again. Take your time.' : 'A little faster.') : p.notes[1] || 'Slow enough that you cannot miss.', ask: 'five' });
        if (ok) { if (k >= .99) L.spot = -1; miss = 0; k = Math.min(1.1, k * 1.1); } else if (++miss > 1) { miss = 0; k *= .9; }
      }
      if (hi > lo) yield spend({ a: Math.max(lo, j.a - 1), b: Math.min(hi, j.b + 1), k: .92, want: 24, band: 1, title: 'Back into the riff', note: 'Play into it and out of it. That is where it breaks next.' });
    } else if (j.kind === 'push') {
      do {
        const was = speed(id); ok = yield spend({ a: j.a, b: j.b, want: 28, band: 1, title: 'A little faster', note: miss ? 'The same speed again.' : p.notes[3] || '', ask: 'clean' }); if (ok && was >= p.bpm[1]) break;
        if (ok) { miss = 0; st.bpm[id] = faster(p, speed(id)); } else if (++miss > 1) { miss = 0; st.bpm[id] = slower(p, speed(id)); }
      } while (left > 34);
    } else yield spend({ a: j.a, b: j.b, bpm: Math.round(p.bpm[1] * 1.1), want: Math.min(34, left), guide: 1, band: 1, title: 'Too fast, on purpose', note: 'Hang on. After this, the real speed feels slow.' });
  }

  /* 3. two riffs, again and again: finding it afresh each time is the exercise */
  if (T[2]) for (let k = 0; k < 4; k++) { const id = hand[k % 2], p = RC.pieces[id], [a, b] = RC.part(st, p); yield make({ round: 2, id, a, b, want: T[2] / 4 - 4, guide: fresh.has(id) && k < 2 ? 1 : 0, band: 1, cover: today[id] === -1 && !fresh.has(id), title: p.title, note: k < 2 && p.notes[2] || 'You have to find it again. That is the exercise.' }); }

  /* 4. the same riff, never the same twice; time left over from the hard spot goes here */
  if (T[3] || pot > 50) {
    const first = turn(st, 0), secs = T[3] + Math.max(0, pot), sets = [];
    for (const id of [first, hand.find(x => x !== first)]) {
      const p = RC.pieces[id], [a, b] = RC.part(st, p), way = (st.days.length >> 1) % 2, chords = p.kind === 'castles' || p.style === 'city';
      const menu = chords ? (way ? ['ending', 'three', 'fill', 'hum'] : ['rhythm', 'fill', 'answer', 'hum']) : way ? ['ending', 'three', 'answer', 'hum'] : ['rhythm', 'three', 'answer', 'hum'];
      for (const m of [...menu, ...Object.keys(YOURS).filter(m => !menu.includes(m))]) if ((m !== 'answer' || b > a) && RC.log(st, id).known) sets.push({ m, id, a, b });
    }
    const n = Math.min(sets.length, Math.max(T[3] ? 4 : 1, Math.round(secs / 75)));       /* a longer round means more versions, not longer ones */
    for (const { m, id, a, b } of sets.slice(0, n)) { const Y = YOURS[m]; yield make({ round: 3, id, piece: RC.holes(RC.pieces[id], a, b, Y.open), a, b, k: .9, want: secs / n - 5, guide: m === 'rhythm' ? 0 : 1, band: 1, yours: m, turns: Y.turns, title: Y.title, note: Y.note }); }
  }

  /* 5. one take, then listen to it */
  for (const id of new Set(st.mins === 25 ? [turn(st, 1), turn(st, 0)] : [turn(st, 1)])) {
    const p = RC.pieces[id], [a, b] = RC.part(st, p), spot = yield make({ round: 4, id, a, b, want: 34, band: 1, cover: today[id] === -1 && !fresh.has(id), take: true, title: p.title, note: 'Once, all the way. Whatever happens, don’t stop.', ask: 'spot' });
    if (spot >= 0) RC.log(st, id).spot = Math.min(spot, p.bars.length - 1);
  }
};
/* one line about what comes next */
RC.tomorrow = function (st) {
  const jobs = RC.hand(st).map(id => RC.job(st, id)), name = j => RC.pieces[j.id].title, fix = jobs.find(j => j.kind === 'fix'), near = jobs.map(j => [j, RC.log(st, j.id).run.length]).sort((x, y) => y[1] - x[1])[0], more = jobs.find(j => j.kind === 'new'), push = jobs.find(j => j.kind === 'push');
  if (near[1]) return `${name(near[0])}: ${near[1]} of 3 clean days.`; if (fix) return `Next time: ${name(fix)}, ${names(fix.a, fix.b).toLowerCase()}.`; if (more) return `Next time: ${name(more)}, ${names(more.a, more.b).toLowerCase()}.`; return push ? `Next time: ${name(push)} at ${RC.workBpm(RC.pieces[push.id], st)}.` : 'Next time: both from memory, first try.';
};
/* everything that is yours, one after the other */
RC.show = function* (st) { for (const id of RC.set(st)) { const piece = RC.pieces[id], bpm = Math.max(piece.bpm[1], RC.workBpm(piece, st)), b = piece.bars.length - 1, loop = RC.loopSeconds(piece, 0, b, bpm), loops = Math.max(1, Math.round(34 / loop)); yield { round: 0, id, piece, a: 0, b, bpm, loops, band: 1, cover: true, title: piece.title, note: '', secs: loops * loop + 240 / bpm + 6 }; } };
/* for the day something becomes yours: a slightly bigger audience each time */
RC.dares = ['Play it on your feet, strap on, start to finish.', 'Film one take on your phone. Don’t watch it yet.', 'Watch the last video. Pick one thing to fix, then film it again.', 'Play it for one person. Tell them it takes thirty seconds.', 'Send a clip to a friend.', 'Play two riffs in a row for two people.', 'Play three in a row for someone, with no stop between them.', 'Take your set out: a party, a jam night, an open mic.'];
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
