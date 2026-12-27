/* Packs a song into a link that adds it to the page on whatever device opens it. The song itself never reaches a server.
   usage: link.cjs song.json [address of the page]   - see fromLink in src/importer.js for what goes into song.json */
const zlib = require('zlib'), fs = require('fs'), RC = require('../src/riffs.js'); require('../src/importer.js');
const pack = o => '#add=' + zlib.deflateRawSync(Buffer.from(JSON.stringify(o)), { level: 9 }).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
module.exports = pack;
if (require.main === module) { const link = (process.argv[3] || 'https://zeng-hy.github.io/daily-riff/') + pack(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))), p = RC.fromLink(link); console.log(link); console.error(`${p.title}: ${p.bars.length} bars, ${link.length} characters`); }
