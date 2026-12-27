/* Produce static encrypted assets. Keep the private bookmark outside this checkout. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),z=require('node:zlib')
const book=require('./book.cjs')
const root=path.resolve(__dirname,'..'),dest=path.join(root,'src','stream')
const number=fs.readFileSync(process.argv[2],'utf8').trim()
book.unlock(fs.readFileSync(path.join(root,'src/book.bin')),number)
const pack=JSON.parse(fs.readFileSync(process.argv[3],'utf8'))
const secret=crypto.randomBytes(32),token=secret.toString('base64url')
const dir=path.resolve(process.argv[4])
if(dir.startsWith(root+path.sep)||dir===root)throw Error('Keep the bookmark outside the repository')
fs.mkdirSync(dest,{recursive:true})
function seal(bytes){
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',secret,iv)
 const b=Buffer.concat([iv,c.update(bytes),c.final(),c.getAuthTag()])
 const name=crypto.createHash('sha256').update(b).digest('hex').slice(0,24)+'.bin'
 fs.writeFileSync(path.join(dest,name),b)
 return {name,size:b.length}
}
for(const t of Object.values(pack.songs)){
 t.clips=t.audio.map(x=>seal(Buffer.from(x,'base64')))
 delete t.audio
}
const index=seal(z.gzipSync(JSON.stringify(pack),{level:9}))
const migration=book.lock({token},number)
fs.writeFileSync(path.join(dest,'legacy.bin'),migration)
fs.writeFileSync(path.join(dest,'index.json'),JSON.stringify(index))
fs.writeFileSync(dir,'https://zeng-hy.github.io/daily-riff/?studio=2#room='+token)
console.log(index,Object.keys(pack.songs).length)
