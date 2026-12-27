/* Round trip: write our own riffs out as text tab and as Guitar Pro 7, read them back, compare every note. */
const RC = require('../src/riffs.js'); require('../src/importer.js'); const at = require('../vendor/alphaTab.min.js'); const fs = require('fs'), path = require('path');
let bad = 0; const check = (name, ok, more) => { console.log(ok ? 'ok   ' : 'FAIL ', name, more || ''); if (!ok) bad++; };
const flat = p => p.bars.map(b => b.ev.map(e => `${e.t}:` + e.notes.map(n => n.x ? `${n.s}x` : `${n.s}.${n.f}${n.leg || ''}`).sort().join('+')).join(' '));
// --- text tab, 3 characters per sixteenth
const toText = p => { const rows = [5, 4, 3, 2, 1, 0].map(s => RC.STRINGS[s] + '|' + p.bars.map(b => { let r = '-'; for (let t = 0; t < b.len; t++) { const e = b.ev.find(x => x.t === t), n = e && e.notes.find(m => m.s === s); let c = n ? (n.x ? 'x' : (n.leg === 'h' ? 'h' : n.leg === 's' ? '/' : '') + n.f) : ''; r = n && !n.x && n.leg ? r.slice(0, -1) + c : r + c; r = r.padEnd(1 + (t + 1) * 3, '-'); } return r; }).join('|') + '|'); return 'Verse riff, play it twice\n' + rows.join('\n') + '\n\nsome words here'; };
for (const id of ['c1', 'c4', 'c6', 'r1', 'r3', 'r7']) { const p = RC.pieces[id], q = RC.fromText(toText(p), 'x'); const a = flat(p).join('|'), b = flat(q).join('|'); check('text ' + id, a === b, a === b ? '' : `\n   want ${a.slice(0, 160)}\n   got  ${b.slice(0, 160)}`); }
// --- the messy kind people post
const messy = `Tuning: Eb Ab Db Gb Bb Eb
[Intro]
e|-----------------|--------------------|  x2
B|--5--5h7-----8b10|r8~---5-------------|
G|--5--5h7--/9-----|--------7p5---------|
D|-----------------|------------7--x-x--|
A|-----------------|---------------x-x--|
E|-----------------|--------------------|
Then the verse starts`;
const m = RC.fromText(messy, ''); check('messy text: 2 bars', m.bars.length === 2, flat(m).join(' | ')); const all = m.bars.flatMap(b => b.ev).flatMap(e => e.notes);
check('  bend read as a bend', all.some(n => n.f === 8 && n.bend === 2)); check('  hammer pair', all.filter(n => n.f === 7 && n.leg === 'h').length === 2); check('  muted strokes', m.bars[1].ev.filter(e => e.ghost).length === 2);
for (const [name, txt] of [['words only', 'hello there\nno tab here'], ['bass tab', 'G|---5---|\nD|-------|\nA|--3----|\nE|-------|']]) { let msg = ''; try { RC.fromText(txt); } catch (e) { msg = e.message; } check('refuses ' + name, !!msg, msg); }
// --- Guitar Pro 7 made from the same riffs
const tex = p => { const S = s => 6 - s; const bars = p.bars.map(b => { const out = []; b.ev.forEach((e, i) => { const next = i + 1 < b.ev.length ? b.ev[i + 1].t : b.len, gap = next - e.t, SZ = [[8, '2'], [6, '4{d}'], [4, '4'], [3, '8{d}'], [2, '8'], [1, '16']]; let left = gap; const [n0, dur] = SZ.find(z => z[0] <= left); left -= n0; const rests = []; while (left > 0) { const z = SZ.find(z => z[0] <= left); left -= z[0]; const [rd, rdot] = z[1].split('{'); rests.push(`r.${rd}${rdot ? '{d}' : ''}`); } const [d, dot] = dur.split('{'); out.push('(' + e.notes.map(n => n.x ? `x.${S(n.s)}` : `${n.f}.${S(n.s)}`).join(' ') + `).${d}${dot ? '{d}' : ''}`, ...rests); }); return out.join(' '); }); return `\\title "${p.title}"\n\\tempo ${p.bpm[1]}\n\\track "Lead"\n\\staff {tabs}\n\\tuning (Eb4 Bb3 Gb3 Db3 Ab2 Eb2)\n` + bars.join(' |\n'); };
const plain = p => flat(p).join('|').replace(/[hs](?=[+ |]|$)/g, '');
for (const id of ['c1', 'c4', 'r3', 'r7']) {
  try {
    const p = RC.pieces[id], imp = new at.importer.AlphaTexImporter(); imp.initFromString(tex(p), new at.Settings()); const score = imp.readScore(); const bytes = new at.exporter.Gp7Exporter().export(score, new at.Settings());
    if (id === 'c4') fs.writeFileSync(path.join(__dirname, 'out', 'sample.gp'), bytes);
    const info = RC.readScore(bytes, at), q = RC.fromScore(info, 0, 0, p.bars.length - 1), a = plain(p), b = plain(q);
    check(`Guitar Pro ${id}`, a === b && q.bpm[1] === p.bpm[1] && !q.alt, a === b ? `"${q.title}", ${q.bpm[1]} bpm, ${bytes.length} bytes` : `\n   want ${a.slice(0, 160)}\n   got  ${b.slice(0, 160)}`);
  } catch (e) { check('Guitar Pro ' + id, false, e.stack.split('\n').slice(0, 4).join('\n')); }
}
try {   /* accents, ghost notes and written dynamics */
  const read = t => { const imp = new at.importer.AlphaTexImporter(); imp.initFromString('\\track "a"\n\\staff {tabs}\n\\tuning (E4 B3 G3 D3 A2 E2)\n' + t, new at.Settings()); return RC.compile(RC.fromScore(RC.readScore(new at.exporter.Gp7Exporter().export(imp.readScore(), new at.Settings()), at), 0, 0, 0)).bars[0].ev.map(e => +e.v.toFixed(2)); };
  const a = read('5.3{ac}.4 5.3.4 5.3{g}.4 5.3.4'), b = read('5.3.4{dy pp} 5.3.4{dy ff} 5.3.4{dy p} 5.3.4{dy f}'); check('accent and ghost note', a[0] > .9 && a[2] < .5 && a[1] > a[2] && a[1] < a[0], a.join(' ')); check('written dynamics', b[1] > b[3] && b[3] > b[2] && b[2] > b[0], b.join(' '));
} catch (e) { check('dynamics', false, e.stack.split('\n').slice(0, 3).join(' ')); }
{ const q = RC.compile(RC.fromText(['e|--------------------|', 'B|--5----(5)---5-----|', 'G|--------------------|', 'D|--------------------|', 'A|--------------------|', 'E|--------------------|'].join('\n'), '')), v = q.bars[0].ev.map(e => +e.v.toFixed(2)); check('a number in brackets is soft', v.length === 3 && v[1] < .5 && v[0] > .6 && v[2] > .5, v.join(' ')); }
{
  const info = RC.readScore(new Uint8Array(fs.readFileSync(path.join(__dirname, 'out', 'sample.gp'))), at);
  const bars = info.score.masterBars;
  bars[0].tempoAutomations = [{value: 99}];
  bars[1].tempoAutomations = [{value: 140}];
  bars[0].tripletFeel = at.model.TripletFeel.Dotted8th;
  const p = RC.fromScore(info, 0, 0, 1);
  check('tempo at selection start', p.bpm[1] === 99 && RC.fromScore(info, 0, 1, 1).bpm[1] === 140);
  RC.setFeel(p, 'auto');
  check('written dotted eighths', p.swing[0] === 2 && p.swing[1] === .75);
  RC.setFeel(p, '16');
  check('sixteenth shuffle', p.swing[0] === 1 && p.swing[1] === 2/3);
  RC.setFeel(p, 'straight');
  check('straight override', !p.swing);
}
// --- real files in the older formats, if they have been fetched
const dir = path.join(__dirname, 'samples'); if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) {
  try { const info = RC.readScore(new Uint8Array(fs.readFileSync(path.join(dir, f))), at), q = RC.fromScore(info, info.tracks[0].i, 0, Math.min(info.bars, 8) - 1); const N = q.bars.flatMap(b => b.ev).flatMap(e => e.notes);
    check('file ' + f.padEnd(16), N.length > 0 && q.bars.every(b => b.ev.every(e => e.t >= 0 && e.t < b.len)), `${q.bars.length} bars, ${N.length} notes, slides ${N.filter(n => n.leg === 's').length}, hammers ${N.filter(n => n.leg === 'h').length}, bends ${N.filter(n => n.bend).map(n => n.bend).join('/') || 0}, muted ${N.filter(n => n.x).length}, ${q.bpm[1]} bpm`); } catch (e) { check('file ' + f, false, e.message); } }
let msg = ''; try { RC.readScore(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), at); } catch (e) { msg = e.message; } check('refuses a broken file', !!msg, msg);
process.exit(bad ? 1 : 0);
