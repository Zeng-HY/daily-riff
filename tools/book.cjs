/* Songs for one player that travel with the public page, locked. Twelve digits open them, on any device: typed under All riffs, or as the address https://.../#<digits>.
   The digits are never written into a file here. Lose them, and the songs are lost too.
   usage: book.cjs new|<digits> add <song.json, song link, or a file with a link>...    a song with the same title is replaced
          book.cjs <digits> list
          book.cjs <digits> remove <title>                                              then build and publish */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), RC = require('../src/riffs.js'); require('../src/importer.js'); const FILE = path.join(__dirname, '../src/book.bin');
const key = (number, salt) => crypto.pbkdf2Sync(number, salt, RC.BOOK, 32, 'sha256');
const lock = (songs, number) => { const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(number, salt), iv); return Buffer.concat([salt, iv, c.update(JSON.stringify(songs)), c.final(), c.getAuthTag()]); };
const unlock = (b, number) => { const c = crypto.createDecipheriv('aes-256-gcm', key(number, b.subarray(0, 16)), b.subarray(16, 28)); c.setAuthTag(b.subarray(-16)); return JSON.parse(Buffer.concat([c.update(b.subarray(28, -16)), c.final()])); };
const fresh = () => String(crypto.randomInt(1e11, 1e12)), read = x => { const s = fs.existsSync(x) ? fs.readFileSync(x, 'utf8') : x; return RC.isLink(s) ? JSON.parse(zlib.inflateRawSync(Buffer.from(/add=([\w-]+)/.exec(s)[1], 'base64url'))) : JSON.parse(s); };
module.exports = { lock, unlock, fresh, read };
if (require.main === module) (async () => {
  let [n, what, ...rest] = process.argv.slice(2); const first = n === 'new'; if (first) n = fresh(); else n = RC.bookNumber(n || ''); if (!n || !['add', 'list', 'remove'].includes(what)) throw new Error('see the first lines of this file');
  if (first && fs.existsSync(FILE)) throw new Error('src/book.bin is there already: use its number, or move it away'); let songs = first ? [] : unlock(fs.readFileSync(FILE), n); const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  if (what === 'add') for (const o of rest.map(read)) songs = [...songs.filter(s => !same(s.title, o.title)), o]; if (what === 'remove') songs = songs.filter(s => !same(s.title, rest.join(' ')));
  if (what !== 'list') { const b = lock(songs, n); await RC.openBook(b, n); fs.writeFileSync(FILE, b); }                          /* the page must be able to read it before it replaces the old one */
  songs.forEach(s => console.log(`${s.title}: ${s.bars.length} bars`)); if (first) console.log(`\nThe number, written down nowhere else: ${n.replace(/(\d{4})(?=\d)/g, '$1 ')}`);
})().catch(e => { console.error(/authenticate/.test(e.message) ? 'That is not the number of this book.' : e.message); process.exit(1); });
