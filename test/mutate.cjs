/* Plants one mistake at a time and makes sure check_riffs notices it. */
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../src/riffs.js'), 'utf8'), chk = fs.readFileSync(path.join(__dirname, 'check_riffs.cjs'), 'utf8');
const dir = fs.mkdtempSync(path.join(__dirname, '.mut-')); fs.mkdirSync(dir + '/src'); fs.mkdirSync(dir + '/test'); fs.writeFileSync(dir + '/test/check_riffs.cjs', chk);
const cases = [
  ['wrong note', "2& G4:2 2; 3 B3:1+e3:1 2; 3& ^B5", "2& G3:2 2; 3 B3:1+e3:1 2; 3& ^B5"],
  ['bar too long', '4 G4:2+B3:1 4\')', '4 G4:2+B3:1 6\')'],
  ['overlap', '1 A5:1 2; 1& A8:4 2', '1 A5:1 3; 1& A8:4 2'],
  ['hammer from a dead note', '1 >E0 2; 1a D5:1 1; 2 ^D6', '1 >E0 2; 1a ^D5:1 1; 2 ^D6'],
  ['slide changes finger', '1& /D7:3+/G7:3+/B5:1 6', '1& /D7:4+/G7:3+/B5:1 6'],
  ['one finger, two frets', "2 ^B5:4 2; 2& ^B3:1 2; 3 E3:T 8", "2 ^B5:2 2; 2& ^B3:1 2; 3 E3:T 8"],
  ['fingers crossed', '2 D7:3 2; 2& G5:1 2; 3 B6:2 2', '2 D7:3 2; 2& G5:1 2; 3 B6:2+e5:3 2'],
  ['huge stretch', "same('D8:1+G9:2+B10:3+e10:4')", "same('D8:1+G9:2+B10:3+e15:4')"],
  ['early stroke, old chord', "4a ${ring(pluck(n)[1], 2)} 1_", "4a ${ring(e, 2)} 1_"],
  ['early stroke, too early', "2a ${ring(e, 2)} 1_", "2& ${ring(e, 2)} 1_"],
  ['impossible jump', "3 B3:1~ 8'", "3 B3:1 2; 3& B15:1 2'"],
  ['wrong chord name', "bar('F7', SWAY(", "bar('Fm7', SWAY("],
  ['chord one fret off', "A8:2+D7:1+G8:4", "A8:2+D8:3+G8:4"],
  ['chord without its seventh', "'E8:2+D8:3+G8:4'", "'E8:2+G8:4+B8:4'"]];
let miss = 0;
for (const [name, a, b] of cases) {
  if (!src.includes(a)) { console.log('NOT FOUND in source:', name); miss++; continue; }
  fs.writeFileSync(dir + '/src/riffs.js', src.replace(a, b)); let out = '';
  try { out = execFileSync('node', [dir + '/test/check_riffs.cjs'], { encoding: 'utf8' }); } catch (e) { out = e.stdout || String(e); }
  const hit = out.split('\n').find(l => /^(BAD|WARN)/.test(l)); console.log(hit ? 'caught ' : 'MISSED ', name.padEnd(26), hit || ''); if (!hit) miss++;
}
fs.rmSync(dir, { recursive: true, force: true }); process.exit(miss ? 1 : 0);
