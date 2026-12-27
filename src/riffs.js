/* The teaching content: every exercise, the 8-week plan, and how one day's workout is put together.
   Note writing:  <count> <notes> <length in steps>
     notes  = String+fret:finger, joined by "+"   e.g.  E3:T+G4:2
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
    const t = count(p[0], spb), len = +p[2];
    if (p[1] === 'x') return { t, len, ghost: true, notes: [2, 3, 4].map(s => ({ s, x: true, len })) };
    const notes = p[1].split('+').map(tok => {
      const m = NOTE.exec(tok);
      if (!m) throw new Error('bad note "' + tok + '" in "' + s + '"');
      const f = +m[3];
      return { s: S[m[2]], f, fin: f === 0 ? '0' : (m[4] || ''), leg: m[1] === '^' ? 'h' : m[1] === '/' ? 's' : '',
        bend: m[5] === 'b' ? +m[6] : 0, rel: m[5] === 'r' ? +m[6] : 0, vib: !!m[7], len: m[8] ? +m[8] : len };
    });
    return { t, len, notes };
  });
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

/* ---------- Castles steps: the skills inside the song, one per week ---------- */
const G_GHOST = '1 E3:T=3+G4:2+B3:1 2; 1& x 1; 1a G4:2+B3:1 1; 2 x 1; 2e x 1; 2& G4:2=2+B3:1 1; 2a ^B5:4 1; 3 ^B3:1 2; 3& x 1; 3a B3:1=2+e3:1 1; 4 ^e5:4 1; 4e ^e3:1 1; 4& G4:2+B3:1 1; 4a x 1';
const F_GHOST = '1 E1:T=3+G2:2+B1:1 2; 1& x 1; 1a G2:2+B1:1 1; 2 x 1; 2e x 1; 2& G2:2=2+B1:1 1; 2a ^B3:4 1; 3 ^B1:1 2; 3& x 1; 3a B1:1=2+e1:1 1; 4 ^e3:4 1; 4e ^e1:1 1; 4& G2:2+B1:1 1; 4a x 1';
const C_GHOST = '1 D5:1+G5:1+B5:1 2; 1& x 1; 1a G5:1+B5:1 1; 2 x 1; 2e x 1; 2& D5:1+G5:1 1; 2a ^D7:3+^G7:3 1; 3 D5:1+G5:1 2; 3& x 1; 3a G5:1=2+B5:1 1; 4 ^B8:4 1; 4e ^B5:1 1; 4& D5:1+G5:1 1; 4a x 1';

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
CASTLES.forEach((p, i) => Object.assign(p, { kind: 'castles', step: i + 1, style: 'hendrix', band: 'castles', tone: 'edge', swing: [1, .56] }));

/* ---------- Riff of the week ---------- */
const HENDRIX_CHORD = 'A7:2+D6:1+G7:3+B8:4';
const NIGHT = '1 P 2; 1& x 1; 1a P 1; 2 x 1; 2e x 1; 2& P 1; 2a x 1; 3 x 1; 3e P 1; 3& x 1; 3a P 1; 4 P 2; 4& x 1; 4a x 1';
const POOL = '1 P 3; 1a x 1; 2 x 1; 2e x 1; 2& P 1; 2a P 1; 3 x 1; 3e x 1; 3& Q 3; 4e x 1; 4& x 1; 4a x 1';
const same = g => ({ P: g, Q: g });
const E9 = 'D6:1+G7:3+B7:3';

const RIFFS = [
{ id: 'r1', title: 'Loud Neighbour', style: 'hendrix', band: 'rock', tone: 'fuzz', bassRiff: true, bpm: [72, 108], hand: 16, hard: 1,
  bars: [
    bar('E7#9', '1 E0 2; 1& E0 1; 1a D0 1; 2 ^D2:2 3; 2a D0 1; 3 A2:2 2; 3& D0 2; 4 A2:2 1; 4e ^A0 1; 4& E3:3b0.5 2'),
    bar('E7#9', `1 E0 2; 1& E0 1; 1a D0 1; 2 ^D2:2 4; 3& ${HENDRIX_CHORD} 1; 4 ${HENDRIX_CHORD.replace(/:\d/g, '$&~')} 3`)],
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
    bar('A7', '1 G7:3b2 2; 1a B5:1 1; 2 e5:1~ 3; 3 B8:4 1; 3& ^B5:1 1; 3a G7:3 1; 4 G5:1 1; 4& ^G6:2 2'),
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
    bar('E9', `1 E0 2; 1& x 1; 1a D5:1+G6:3+B6:3 1; 2 /D6:1+/G7:3+/B7:3 2; 2& x 1; 2a ${E9} 1; 3 x 1; 3e x 1; 3& D6:1+G7:3=2+B7:3 1; 3a ^B8:4 1; 4 ^B7:3 2; 4& x 1; 4a x 1`),
    bar('E9', `1 E0 2; 1a D5:1 1; 2 ^D6:2 2; 2& A7:3 2; 3 G7:4 1; 3e x 1; 3& A7:3 1; 3a x 1; 4 ${E9} 1; 4e x 1; 4& ${E9} 1; 4a x 1`)],
  why: 'Funk is one chord, placed well.',
  notes: ['Start the chord one fret low and slide up into it. That slide is the hook.',
    'Let go the moment each chord sounds. Short beats loud.',
    'The first beat is home. Hit it harder than anything else in the bar.',
    'Keep the strum small, just the middle strings. Big arms are slow arms.'] }];
RIFFS.forEach(p => p.kind = 'riff');

/* ---------- Warm-ups, one per kind of day ---------- */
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
  const bars = p.bars.map(b => typeof b === 'function' ? b(spb) : b);
  const fr = bars.flatMap(b => b.ev).flatMap(e => e.notes).filter(n => !n.x).map(n => n.f);
  if (!fr.length) fr.push(0, 5);
  return Object.assign({ swing: null, hand: 16, hard: 0, notes: [], why: '' }, p, { spb, bars, lo: Math.min(...fr), hi: Math.max(...fr) });
};
RC.pieces = {};
[...CASTLES, ...RIFFS, ...WARM].forEach(p => { RC.pieces[p.id] = RC.compile(p); });
RC.castles = CASTLES.map(p => p.id); RC.riffs = RIFFS.map(p => p.id); RC.warm = WARM.map(p => p.id);
RC.styleName = { hendrix: 'Hendrix style', city: 'City Pop', jazz: 'Jazz', blues: 'Blues', funk: 'Funk', warm: 'Warm-up', own: 'Yours' };

/* ---------- The plan ---------- */
RC.days = ['Learn', 'Clean', 'Groove', 'Push', 'Show', 'Dare'];
RC.dayTitle = ['Learn it', 'Clean it up', 'Groove it', 'Push it', 'Show it', 'The dare'];
RC.weeks = [
  { name: 'Flat finger', castles: 'c1', riff: 'r1', show: 'One take of each, standing up. If you slip, keep the right hand moving and rejoin on the next bar.', dare: 'Play this week’s riff on your feet, strap on, start to finish.' },
  { name: 'Slides', castles: 'c2', riff: 'r2', show: 'One take each, no restarts. A listener forgives a wrong note but notices a stop.', dare: 'Film one take on your phone. Don’t watch it yet.' },
  { name: 'Thumb', castles: 'c3', riff: 'r3', show: 'Before each take, breathe out and hear the first bar in your head.', dare: 'Watch last week’s video. Pick one thing to fix, then film it again.' },
  { name: 'Ghosts', castles: 'c4', riff: 'r4', show: 'Look up from the neck for the last bar of every round.', dare: 'Play one riff for one person. Tell them it takes 30 seconds.' },
  { name: 'Ladder', castles: 'c5', riff: 'r5', show: 'Go straight from one riff into the next. Practise the gap too.', dare: 'Send a clip to a friend.' },
  { name: 'Falling pairs', castles: 'c6', riff: 'r6', show: 'Start each riff cold, first time, as you would on a stage.', dare: 'Play for two people in the same room.' },
  { name: 'Sandcastle', castles: 'c7', riff: 'r7', show: 'Three riffs back to back. Smile at the mistakes and move on.', dare: 'Play three riffs in a row for someone, without stopping between them.' },
  { name: 'On stage', castles: 'c7', riff: 'r1', set: ['r1', 'r2', 'r5', 'r7', 'c7'], show: 'Your whole set, in order, as if the room were full.', dare: 'Five riffs in front of people: a party, a jam night, an open mic.' }];

const MODES = {
  learn: n => n === 1 ? [[0, 0, .8, 1, 0, 'Listen once, then join in'], [0, 0, 1, 1, 1, 'With the band']]
    : n === 2 ? [[0, 0, .8, 1, 0, 'Bar 1. Listen once, then join in'], [1, 1, .8, 1, 0, 'Bar 2 alone'], [0, 1, .85, 1, 0, 'Join the two bars'], [0, 1, 1, 1, 1, 'With the band']]
    : [[0, 1, .8, 1, 0, 'Bars 1 and 2. Listen once, then join in'], [2, n - 1, .8, 1, 0, 'Bars 3 and 4'], [0, n - 1, .85, 1, 0, 'All four bars'], [0, n - 1, 1, 1, 1, 'With the band']],
  clean: (n, h) => [[0, n - 1, .75, 1, 0, 'Slow and clean'], ...(n > 1 ? [[h, h, .75, 1, 0, `Bar ${h + 1}, the hard one`]] : []), [0, n - 1, .9, 1, 0, 'Back together'], [0, n - 1, .95, 0, 0, 'Now without my guitar']],
  groove: n => [[0, n - 1, .9, 1, 1, 'With the band'], [0, n - 1, .95, 0, 1, 'Just you and the band'], [0, n - 1, 1, 0, 1, 'Full working speed']],
  push: n => [[0, n - 1, .9, 1, 0, 'Easy start'], [0, n - 1, 1, 1, 0, 'Working speed'], [0, n - 1, 1.08, 1, 0, 'A bit too fast'], [0, n - 1, 1.15, 1, 0, 'Much too fast. Hang on'], [0, n - 1, 1, 0, 1, 'Back down. Feels slow now']],
  warm: n => [[0, n - 1, .85, 1, 0, 'Easy'], [0, n - 1, 1, 1, 1, 'A little faster']],
  stage: n => [[0, n - 1, 1, 0, 1, 'No guide, no stopping']]
};
const MODE_OF_DAY = ['learn', 'clean', 'groove', 'push'];
/* seconds for [warm-up, Castles, riff, on stage] */
const TIME = {
  5: [[40, 220, 0, 0], [40, 220, 0, 0], [40, 0, 220, 0], [40, 0, 220, 0]],
  12: [[80, 280, 240, 60], [80, 330, 190, 60], [80, 170, 300, 110], [80, 240, 260, 80]],
  20: [[120, 440, 400, 100], [120, 500, 320, 100], [120, 300, 480, 160], [120, 390, 410, 140]] };

RC.loopSeconds = (p, a, b, bpm) => p.bars.slice(a, b + 1).reduce((s, x) => s + x.len, 0) / p.spb * 60 / bpm;

/* speed the player works at today, stored per exercise */
RC.workBpm = (p, st) => Math.round((st.bpm && st.bpm[p.id]) || p.bpm[0] * (st.level || 1));

RC.build = function (week, day, mins, st) {
  const w = RC.weeks[week], blocks = [];
  const own = (st.mine || []).find(m => m.id === st.main);
  const add = (label, p, mode, secs, note, rate, range) => {
    if (!p || secs < 20) return;
    const n = p.bars.length, base = RC.workBpm(p, st);
    let sets = range ? range : MODES[mode](n, p.hard);
    const most = Math.max(1, Math.floor(secs / 38));
    if (sets.length > most) sets = mode === 'push' || mode === 'learn' ? sets.slice(-most) : sets.slice(0, most);
    const each = secs / sets.length;
    blocks.push({ label, id: p.id, mode, note, rate, sets: sets.map(([a, b, k, guide, band, text]) => {
      const bpm = Math.round(base * k), loop = RC.loopSeconds(p, a, b, bpm), lead = 4 * 60 / bpm + 5;
      const loops = Math.max(2, Math.round((each - lead) / loop));
      return { a, b, bpm, loops, guide: !!guide, band: !!band, text, secs: loops * loop + lead };
    }) });
  };
  const piece = id => RC.pieces[id];
  const mode = MODE_OF_DAY[day], C = piece(w.castles), R = piece(w.riff);
  if (day === 4) {
    add('Warm-up', piece('w5'), 'warm', mins === 5 ? 40 : 80, piece('w5').notes[0]);
    const older = [];
    for (let i = week - 1; i >= 0; i--) older.push(RC.weeks[i].riff, RC.weeks[i].castles);
    const list = (w.set ? w.set.slice(0, mins === 5 ? 3 : 5) : [w.castles, w.riff, ...older.slice(0, { 5: 0, 12: 2, 20: 3 }[mins])]).map(piece);
    if (own) list.push(own);
    /* short takes with a breath between them, the way a performance feels */
    const takes = Math.max(1, Math.min(4, Math.round((mins * 60 - 110) / list.length / 52)));
    list.forEach((p, i) => add(i === 0 ? 'Opener' : i === list.length - 1 ? 'Closer' : 'Next up', p, 'stage', takes * 50, i ? '' : w.show, true,
      Array.from({ length: takes }, (_, k) => [0, p.bars.length - 1, 1, 0, 1, takes > 1 ? `Take ${k + 1}` : 'One take'])));
  } else {
    const [tw, tc, tr, ts] = TIME[mins][day];
    add('Warm-up', piece('w' + (day + 1)), 'warm', tw, piece('w' + (day + 1)).notes[0]);
    const split = own && tc ? .5 : 1;
    add(`Castles step ${C.step}`, C, mode, tc * split, C.notes[day], true);
    if (own && tc) {
      const [a, b] = RC.chunk(own, st), next = `Bars ${a + 1} to ${b + 1}`;
      const sets = [[a, b, .75, 1, 0, `${next}, slowly`], [a, b, 1, 1, 0, next]];
      if (a > 0) sets.push([0, b, .9, 1, 0, 'From the top']);
      add('Your riff', own, mode, tc * split, 'Small piece, slow, until it is boring. Then the next piece.', true, sets);
    }
    add('Riff of the week', R, mode, tr, R.notes[day], true);
    if (mins === 20 && week > 0) {
      const old = RC.weeks[(week * 3 + day) % week];
      add('From before', piece(day % 2 ? old.castles : old.riff), 'groove', 150, 'Still there? Keep it warm.', true);
    }
    add('On stage', tr > tc ? R : C, 'stage', ts, 'One take. Whatever happens, don’t stop.');
  }
  const secs = blocks.reduce((s, b) => s + b.sets.reduce((x, y) => x + y.secs, 0), 0);
  return { week, day, title: RC.dayTitle[day], blocks, secs };
};
/* the two bars of your own riff that are being learned now */
RC.chunk = (p, st) => {
  const c = Math.min((st.chunk && st.chunk[p.id]) || 0, Math.max(0, Math.ceil(p.bars.length / 2) - 1));
  return [c * 2, Math.min(c * 2 + 1, p.bars.length - 1)];
};
/* how a rating changes the working speed */
RC.rate = function (p, feel, st) {
  const now = RC.workBpm(p, st), k = { hard: .93, ok: 1.03, easy: 1.09 }[feel];
  let next = Math.round(now * k);
  if (feel === 'ok' && next === now) next++;
  next = Math.max(Math.round(p.bpm[0] * .7), Math.min(p.bpm[1], next));
  st.bpm = Object.assign({}, st.bpm, { [p.id]: next });
  if (p.kind === 'castles' || p.kind === 'riff') st.level = Math.max(.8, Math.min(1.25, (st.level || 1) + { hard: -.03, ok: 0, easy: .03 }[feel]));
  if (p.kind === 'own' && feel !== 'hard' && next >= p.bpm[1] * .85) {
    const last = Math.ceil(p.bars.length / 2) - 1, c = (st.chunk && st.chunk[p.id]) || 0;
    if (c < last) { st.chunk = Object.assign({}, st.chunk, { [p.id]: c + 1 }); st.bpm[p.id] = Math.round(p.bpm[1] * .65); }
  }
  return { from: now, to: st.bpm[p.id], full: st.bpm[p.id] >= p.bpm[1] };
};
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
