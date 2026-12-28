/* Practice room. A whole performance, its sections, and optional technique studies
   have separate gates. The player's private source data stays out of the build. */
;(function(R,P){
'use strict'
const $=id=>document.getElementById(id), root=$('studio'), G=R.gripView, esc=G.esc
const embedded=$('myCourse');let pack=embedded?JSON.parse(embedded.textContent):null
let tracks=pack?.songs||{}, lessons=pack?.lessons||[], route=pack?.route||[]
const key='daily-studio-1', day=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000}
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const note=m=>['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][m%12]
let store={},snapshot=null
function syncProgress(){
 try{
  const raw=localStorage.getItem(key)
  if(!raw||raw===snapshot)return false
  const latest=JSON.parse(raw)
  if(!latest?.courses)return false
  store=latest;snapshot=raw
  return true
 }catch{return false}
}
syncProgress()
store.courses??={}; store.mins||=15
const vault=new Promise(resolve=>{
 try{
  const req=indexedDB.open('daily-riff-progress',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('backup')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=req.onblocked=()=>resolve(null)
 }catch{resolve(null)}
})
async function backup(raw){
 const db=await vault
 if(!db)return false
 return new Promise(resolve=>{
  const tx=db.transaction('backup','readwrite')
  tx.objectStore('backup').put(raw,key)
  tx.oncomplete=()=>resolve(true)
  tx.onabort=tx.onerror=()=>resolve(false)
 })
}
let restored=false,writeFailed=false
function save(){
 const raw=JSON.stringify(store)
 try{localStorage.setItem(key,raw);snapshot=raw;writeFailed=false}
 catch{writeFailed=true}
 backup(raw).catch(()=>false).then(ok=>{
  if(!ok&&writeFailed)alert('设备未能保存，请在「进度备份」中导出文件。')
 })
}
const ready=Promise.race([new Promise(resolve=>setTimeout(resolve,1800)),(async()=>{
 const db=await vault
 if(!db)return
 const prev=await new Promise(resolve=>{
  const req=db.transaction('backup').objectStore('backup').get(key)
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>resolve(null)
 })
 syncProgress()
 if(snapshot){if(!prev)await backup(snapshot);return}
 if(!prev||Object.values(store.courses).some(c=>Object.keys(c.records).length))return
 const old=JSON.parse(prev)
 if(!old.courses)return
 store=old;restored=true;save()
 if(!root.hidden&&root.querySelector('.calendar'))enter()
})().catch(()=>{})])
function backupPanel(){
 const isApp=navigator.standalone||matchMedia('(display-mode: standalone)').matches
 const scopeName=location.protocol==='file:'?'本地文件':isApp?'主屏幕 App':'浏览器'
 const missing=primary==='15A'&&!state.records.p1?.passed
 return (missing?'<div class="restoreFirst"><span>这里还没有《小小虫》第 1–2 小节的通过记录。</span>'+button('补记已通过','recover','line')+'</div>':'')+
 '<details class="progressTools"><summary>'+scopeName+' · '+(restored?'已从本机备份恢复':'进度备份')+'</summary><p>Safari 和主屏幕可能各自保存记录。换入口前先导出，在新入口导入。文件仅含本主线和专项进度，不含私人链接或音频。</p><div class="row">'+button('导出进度','export','line')+'<label>导入进度 <input id="progressFile" type="file" accept=".json,application/json"></label></div></details>'
}
function recover(){
 if(primary!=='15A'||state.records.p1?.passed)return
 const dialog=document.createElement('dialog')
 const yesterday=new Date((day()-1)*86400000).toISOString().slice(0,10)
 dialog.className='recoverBox'
 dialog.innerHTML='<h2>补记自测</h2><p>《小小虫》前奏 · 第 1–2 小节</p><label>通过日期 <input type="date" max="'+new Date(day()*86400000).toISOString().slice(0,10)+'" value="'+yesterday+'"></label><p>只补这一句，不改变其他通过记录。</p><div class="row">'+button('取消','cancel','quiet')+button('确认已通过','confirm','pri')+'</div>'
 root.append(dialog)
 dialog.onclose=()=>dialog.remove()
 dialog.onclick=e=>{
  const a=e.target.closest('button')?.dataset.do
  if(!a)return
  e.stopPropagation()
  if(a==='cancel')return dialog.close()
  const t=dialog.querySelector('input').valueAsNumber/86400000
  if(!Number.isInteger(t)||t<0||t>day())return
  if(syncProgress())prepare()
  if(primary!=='15A'||state.records.p1?.passed){dialog.close();return screen('today')}
  const u=byId('p1'),tmp=P.fresh()
  P.mark(tmp,t,u,'pass',u.speed)
  const existing=state.records.p1
  const record=tmp.records.p1
  if(existing?.lastDay>t)Object.assign(record,{lastDay:existing.lastDay,grade:existing.grade,speed:existing.speed})
  record.manual=true
  state.records.p1=record
  historyOf(state);save();dialog.close();screen('today')
 }
 dialog.showModal()
}
function exportProgress(){
 const file=new Blob([JSON.stringify({format:'riff-1',main:primary,records:state.records,history:historyOf(state)})],{type:'application/json'})
 const a=document.createElement('a');a.href=URL.createObjectURL(file)
 a.download='Daily-Riff-'+new Date(day()*86400000).toISOString().slice(0,10)+'.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function importProgress(e){
 const f=e.target.files[0];if(!f)return
 try{
  if(f.size>2000000)throw Error()
  const d=JSON.parse(await f.text())
  if(d.format!=='riff-1'||d.main!==primary||!d.records)throw Error()
  if(syncProgress())prepare()
  if(d.main!==primary)throw Error()
  const candidate=JSON.parse(JSON.stringify(state))
  for(const u of all()){
   const r=d.records[u.id],old=candidate.records[u.id]
   if(!r)continue
   if(r.kind!==u.kind||!(r.speed>=40&&r.speed<=100)||!Number.isInteger(r.lastDay)||!Number.isInteger(r.due)||typeof r.passed!=='boolean'||(r.passed&&!Number.isInteger(r.passDay))||(r.days&&!Array.isArray(r.days)))throw Error()
   if(!old||(!old.passed&&r.passed)||(r.passed===old.passed&&r.lastDay>old.lastDay))candidate.records[u.id]=r
  }
  const h=historyOf(candidate)
  for(const [n,ids] of Object.entries(d.history||{})){
   if(!/^\d{1,6}$/.test(n)||!Array.isArray(ids))throw Error()
   h[n]=[...new Set([...(h[n]||[]),...ids.filter(id=>byId(id))])]
  }
  P.stats(candidate,day(),all())
  state=store.courses[primary||'preview']=candidate;save();screen('today')
  alert('已合并当前课程进度。')
 }catch{alert('无法导入，请选择同一主线导出的进度文件。')}
}
const kind={phrase:'短句',section:'整段',join:'串联',full:'全曲',memory:'背弹',skill:'专项'}
const mode=(x)=>x.kind==='skill'?'skill':'song'
let units,sections,skills,primary,state,stats,queue,active,source,version=0
const button=(label,action,cls='',other='')=>'<button type="button" class="'+cls+'" data-do="'+esc(action)+'" '+other+'>'+label+'</button>'
const chip=(txt,on,cmd)=>button(txt,cmd,'chip','aria-pressed="'+on+'"')
const all=()=>[...units,...skills]
function makeUnit(obj){
 const u={requires:[],speed:65,level:2,...obj}
 u.minutes=(u.end-u.start)/60
 return u
}
function mainUnits(){
 if(!primary)return []
 const t=tracks[primary],bounds=t.bounds,out=[]
 let last=null,prior=null
 const add=(x)=>{const u=makeUnit({code:primary,requires:last?[last]:[],start:bounds[x.first-1],end:bounds[x.last],...x});out.push(u);last=u.id}
 for(const [i,s] of sections.entries()){
  const set=t.phrases.filter(x=>x.first>=s.first&&x.first<=s.last)
  for(const l of set)add({...l,id:'p'+l.first,kind:'phrase',title:s.name,name:l.action||l.skill,start:bounds[l.first-1],end:bounds[l.last],code:primary})
  add({...s,id:'s'+i,title:s.name,name:s.skill,kind:'section',speed:75})
  if(prior)add({id:'j'+i,kind:'join',title:prior.name+' → '+s.name,name:s.bridge,check:'不停拍跨过段落分界，换段前后的低音都要清楚。',first:Math.max(prior.first,prior.last-1),last:Math.min(s.last,s.first+1),speed:80})
  if(s.last<bounds.length-1 && (primary==='15A'?[8,36,62].includes(s.last):i%3===2))add({id:'run'+i,kind:'join',title:'从头弹到'+s.name,name:'从开头一口气弹到这里。记下第一次停顿的位置。',check:'全程不重来，错一个音也继续走拍。',first:1,last:s.last,speed:80})
  prior=s
 }
 const span={first:1,last:bounds.length-1,speed:100,level:5}
 add({...span,id:'all',kind:'full',title:'从头到尾',name:'跟原速完整弹奏，不再分段循环。',check:'能独立保持速度，所有转段和收尾都完整。'})
 add({...span,id:'memory',kind:'memory',title:'隔日背弹',name:'关掉提示与示范，独立演奏全曲。',check:'从记忆起奏，完成全部段落，中途不看谱、不重来。'})
 return out
}
function studyUnits(){
 const out=[],last={}
 for(const r of route){
  if(!tracks[r.code]||r.code.startsWith('15'))continue
  const group=lessons.filter(l=>l.code===r.code)
  const name=tracks[r.code].title
  for(const [i,l] of group.entries()){
   const requires=i?[group[i-1].id]:(r.prereq||[]).map(c=>last[c]).filter(Boolean)
   out.push(makeUnit({...l,kind:'skill',title:name,requires,stage:r.stage,name:l.action||l.skill,focus:r.focus,reason:r.reason}))
   last[r.code]=l.id
  }
 }
 return out
}
function fromPiece(p){
 const tl=R.timeline(p,0,p.bars.length-1),sec=s=>R.warp(p.swing,s)*60/p.bpm[1]/p.spb
 const bounds=[...tl.starts,tl.len].map(sec),beats=[],phrases=[],spans=[]
 for(let i=0;i<p.bars.length;i++){
  for(let j=0;j<p.bars[i].len;j+=p.spb)beats.push([sec(tl.starts[i]+j),j?'':String(i+1)])
  if(i%2===0){
   const last=Math.min(i+2,p.bars.length),ev=p.bars.slice(i,last).flatMap(b=>b.ev)
   const skill=ev.some(e=>e.ghost)?'短促闷音后准时回到有音高的音。':ev.some(e=>e.notes.some(n=>n.bend))?'先听目标音，再推到相同音高。':ev.some(e=>e.notes.length>2)?'低音先走稳，再合上高声部。':'先唱出句子，再按原节奏弹。'
   phrases.push({first:i+1,last,skill:p.bars[i].tip||skill,check:'慢速连弹三次，保持原来的起音和停顿。'})
  }
  if(i%8===0)spans.push({first:i+1,last:Math.min(i+8,p.bars.length),name:'第 '+(i/8+1)+' 段',skill:'把本段的短句连起来，不在换把时停顿。',bridge:'最后两小节接下一段的开头。',check:'完整弹一遍，不停顿。'})
 }
 return {code:p.id,title:p.title,artist:'我的谱',start:0,end:sec(tl.len),piece:p,beats,bounds,phrases,sections:spans,
  tuning:R.OPEN.map((v,i)=>v+(p.alt?.[i]||0)),capo:0,holds:G.shapes(p,0,p.bars.length-1).map(g=>({...g,t:sec(g.t)})),
  notes:tl.ev.flatMap(e=>e.notes.map(n=>[sec(e.step),sec(n.end)-sec(e.step),6-n.s,n.x?-1:n.f]))}
}
function prepare(){
 const mine=R.app.st.mine
 for(const p of mine)if(R.pieces[p.id])tracks[p.id]=fromPiece(R.pieces[p.id])
 primary=mine.some(x=>x.id===store.primary)?store.primary:pack?'15A':null
 if(primary==='15A'){tracks[primary].phrases=lessons.filter(l=>l.code.startsWith('15'));tracks[primary].sections=pack.sections}
 sections=tracks[primary]?.sections||[]
 units=mainUnits();skills=studyUnits()
 if(!pack){
  for(const id of R.songs){
   const p=R.pieces[id],t=tracks[id]=fromPiece(p)
   t.artist='和弦练习'
   t.phrases.forEach((l,i)=>skills.push(makeUnit({...l,id:id+'-'+i,code:id,title:p.title,kind:'skill',stage:1,name:l.skill,start:t.bounds[l.first-1],end:t.bounds[l.last],focus:p.why,requires:i?[id+'-'+(i-1)]:[]})))
  }
 }
 state=store.courses[primary||'preview']??=P.fresh()
}
// Keep old pass dates even when the same phrase is reviewed on later days.
function historyOf(course){
 const days=course.history??={}
 for(const [id,r] of Object.entries(course.records)){
  for(const n of [r.passDay,r.lastDay,r.lastProgress,r.lastReview,...(r.days||[])]){
   if(!Number.isInteger(n))continue
   const passed=r.passDay===n||r.days?.includes(n)||(r.lastDay===n&&r.passed&&r.grade==='pass')
   const list=days[n]??=[]
   if(passed&&!list.includes(id))list.push(id)
  }
 }
 return days
}
function calendar(){
 const now=day(),d=new Date(),history=historyOf(state)
 const number=1+Object.keys(history).filter(x=>+x<now).length
 const summary=(n,title)=>{
  const passed=(history[n]||[]).map(byId).filter(Boolean)
  if(!passed.length)return ''
  const names=passed.map(u=>esc(tracks[u.code].title)+' · '+esc(scope(u)))
  const first=names.slice(0,2).join('　/　')
  return '<div class="previous"><b>'+title+'</b>　'+first+(names.length>2?'<details><summary>另有 '+(names.length-2)+' 项</summary>'+names.slice(2).join('<br>')+'</details>':'')+'</div>'
 }
 return '<div class="calendar"><div class="dateLine"><b>'+(Object.keys(history).length?'第 '+number+' 天':'尚无练习记录')+'</b>　'+(d.getMonth()+1)+' 月 '+d.getDate()+' 日 · 星期'+'日一二三四五六'[d.getDay()]+'</div>'+summary(now-1,'昨天通过')+summary(now,'今天通过')+'</div>'
}
function category(t){
 if(!t)return '自由练习'
 return ({review:'到期复习',retry:'回练',continue:'继续练习'})[t.reason]||(t.kind==='skill'?'专项新课':'今日新课')
}
function refresh(){stats=P.stats(state,day(),all());queue=P.today(state,day(),all(),store.mins)}
const status=u=>stats.byId[u.id]
const label=u=>u.kind==='skill'?u.title:tracks[u.code].title+' · '+u.title
const scope=u=>u.kind!=='skill'?'第 '+u.first+'–'+u.last+' 小节':u.code+'  ·  '+fmt(u.start+tracks[u.code].start)+'–'+fmt(u.end+tracks[u.code].start)
function header(activeTab){
 return '<header><b>Daily Riff</b><nav>'+[['today','今天'],['song','整曲'],['skills','专项'],['shelf','曲库']].map(([k,n])=>button(n,k,activeTab===k?'on':'')).join('')+'</nav>'+button('原练习室','classic','quiet')+'</header>'
}
const nextMain=()=>units.find(u=>status(u).unlocked&&!status(u).passed)
const byId=id=>all().find(u=>u.id===id)
function line(u,side=''){
 const s=status(u)
 return button('<i>'+(!s.unlocked?'·':s.due?'↺':s.passed?'✓':'▷')+'</i><span><b>'+esc(u.name)+'</b><small>'+esc(scope(u))+'</small></span><em>'+(side||(!s.unlocked?'预习':s.speed+'%'))+'</em>','open:'+u.id,'unit')
}
function meter(){
 const passed=units.filter(u=>u.kind==='section'&&status(u).passed).length
 return '<div class="road">'+units.filter(u=>u.kind==='section').map(u=>button(u.first,'open:'+u.id,status(u).passed?'done':status(u).unlocked?'lit':'','aria-label="'+esc(u.title)+'"')).join('')+'</div><small>整段通过 '+passed+' / '+sections.length+'　 ·　原速全曲 '+(stats.fullPassed?'✓':'待完成')+'　 ·　隔日背弹 '+(stats.mastered?'✓':'待完成')+'</small>'
}
function today(){
 const q=queue.items,hero=q.find(x=>x.kind==='memory')||q.find(x=>x.kind!=='skill'&&x.reason!=='review')||q[0]
 const first=hero?.unit||nextMain()||units.at(-1)||skills[0]
 const mins=store.mins
 const suggest=q.slice().sort((x,y)=>Number(y===hero)-Number(x===hero))
 session=suggest.map(t=>t.id);sessionDay=day()
 const spare=Math.max(0,mins-queue.minutes)
 const daily=suggest.map((a,i)=>{const u=a.unit
  const time=a.minutes+(i===0?spare-(suggest.length>1?Math.floor(spare*.3):0):i===1?Math.floor(spare*.3):0)
  return button('<i>'+String(i+1).padStart(2,'0')+'</i><span><b>'+esc(label(u))+'</b><small>'+category(a)+' · '+esc(scope(u))+'<br>'+esc(u.name)+'</small></span><em>'+time+'′</em>','open:'+u.id,'unit')
 }).join('')
 return header('today')+calendar()+backupPanel()+'<div class="duo"><div><div class="kicker">'+category(hero)+' · '+kind[first.kind]+'　/　'+esc(scope(first))+'</div><h1>'+esc(tracks[first.code].title)+'</h1><h2>'+esc(first.name)+'</h2><p>'+esc(first.pulse||first.check||'先听一遍，再把起音在闷弦上打出来。')+'</p>'+button('开始练习　▶','open:'+first.id,'pri')+'</div><div class="paper agenda"><div class="row"><h2>今日安排</h2><div>'+[5,15,25].map(n=>chip(n+'′',n===mins,'mins:'+n)).join('')+'</div></div>'+(daily||'<p>今日已完成。可以自由复习，明天再看进度。</p>')+'</div></div>'+
 (primary?'<div class="summary"><div class="row"><b>'+esc(tracks[primary].title)+' · 整曲进度</b>'+button('查看路线 →','song')+'</div>'+meter()+'</div>':button('选择一份完整曲谱 →','shelf','line'))
}

function roadmap(){
 if(!primary)return shelf()
 const t=tracks[primary],next=nextMain()
 let cards='',i=0
 for(const s of sections){
  let group=[]
  while(i<units.length&&!['full','memory'].includes(units[i].kind)){
   const u=units[i];if(group.length&&u.kind==='phrase'&&u.first>s.last)break
   group.push(u);i++
   if(u.kind!=='phrase'&&units[i]?.kind==='phrase')break
  }
  const done=group.filter(x=>status(x).passed).length
  cards+='<details class="paper" '+(group.includes(next)?'open':'')+'><summary>'+esc(s.name)+'　<small>'+s.first+'–'+s.last+' 小节 · '+done+'/'+group.length+'</small></summary>'+group.map(u=>line(u,kind[u.kind]+' · '+(status(u).unlocked?status(u).speed+'%':'预习'))).join('')+'</details>'
 }
 return header('song')+'<div class="kicker">整曲路线</div><h1>'+esc(t.title)+'</h1>'+meter()+'<p>先拼短句，再过整段和段落交界。可以随时预习全曲。原速通弹后，另一天独立背弹，才计入曲库。</p><div class="paper">'+units.slice(-2).map(u=>line(u)).join('')+'</div>'+cards
}
function library(){
 const groups=new Map()
 for(const u of skills){if(!groups.has(u.code))groups.set(u.code,[]);groups.get(u.code).push(u)}
 const next=skills.find(u=>status(u).unlocked&&!status(u).passed)
 let last=0,html=header('skills')+'<div class="kicker">专项练习 · 只统计选段</div><h1>一步一项技能</h1>'
 for(const [code,group] of groups){
  const u=group[0],t=tracks[code]
  if(last!==u.stage){last=u.stage;html+='<h2 class="stage">0'+last+'　'+['落点与停顿','低音与和弦','切分与分声部','连奏与推弦','换把与复合律动'][last-1]+'</h2>'}
  html+='<details class="paper" '+(group.includes(next)?'open':'')+'><summary>'+esc(u.title)+'　<small>'+esc(code)+' · '+esc(u.focus||'和弦')+'</small></summary><p>'+esc(t.desc||'')+' '+esc(u.reason||'')+'</p>'+group.map(l=>line(l)).join('')+'</details>'
 }
 return html
}
function shelf(){
 const ids=[...(pack?['15A']:[]),...R.app.st.mine.map(o=>o.id)]
 return header('shelf')+'<div class="kicker">我的曲库</div><h1>整曲与选段</h1><p>只把包含全曲的谱设为主线。已完成的短句不会被当作整首歌。</p><div class="paper">'+
 ids.map(id=>button('<span><b>'+esc(tracks[id].title)+'</b><small>'+tracks[id].sections.length+' 段 · '+(id==='15A'?'已核对 88 小节':'自带谱，选用前请确认完整')+'</small></span><em>'+(primary===id?stats.mastered?'已背弹':'当前主线':'设为整曲')+'</em>','primary:'+id,'unit')).join('')+
 button('<span>＋ 导入 Guitar Pro / MusicXML<small>在原练习室添加完整曲谱后，从课程进入这里。</small></span>','import','unit')+
 button('<span>专项练习<small>'+skills.length+' 条短句 · 按难度排列</small></span><em>查看 →</em>','skills','unit')+'</div>'+
 (pack?'':'<p>私人课程可在本机专用 HTML 中直接使用。这里也可选择已有的本地曲包。</p><input id="courseFile" type="file" accept=".json">')
}
let examDone=false,attempt=0,session=[],sessionDay=0
let page='today',aud=[],which=0,A=0,B=0,repeat=true,hidden=false,step=0,frameId,canvas,ctx,view,speed=70,holdIndex=-2
const current=()=>aud[which]
function stop(){cancelAnimationFrame(frameId);for(const a of aud.filter(Boolean)){a.pause();if(a.src.startsWith('blob:'))URL.revokeObjectURL(a.src);a.removeAttribute('src');a.load()}aud=[];version++;R.app.awake(false)}
function screen(name){
 stop();if(syncProgress())prepare();page=name;refresh()
 R.app.show('studio');root.hidden=false;R.app.paint('hendrix')
 root.innerHTML=({today,song:roadmap,skills:library,shelf}[name])()
 if($('progressFile'))$('progressFile').onchange=importProgress
 if($('courseFile'))$('courseFile').onchange=readPack
 scrollTo(0,0)
}
function showClassic(){
 stop();root.hidden=true;R.app.home()
}
function readPack(e){
 const file=e.target.files[0];if(!file)return
 file.text().then(s=>{const d=JSON.parse(s);if(!d.songs?.['15A']||!d.sections?.length||!d.route?.length||!d.lessons?.length)throw Error()
 attach(d);prepare();screen('today')}).catch(()=>alert('此处需要 Daily Riff 私人课程 JSON。'))
}
function attach(d){
 pack=d;for(const [k,x] of Object.entries(d.songs))if(/^[0-9]{2}[A-Z]x?$/.test(k))tracks[k]=x
 lessons=d.lessons;route=d.route
}
function play(){const a=current();if(!a)return
 if(step===2&&testOnly()){a.currentTime=A;attempt=performance.now();examDone=false;cue()}
 if(a.currentTime<A||a.currentTime>=B-.006)a.currentTime=A
 a.playbackRate=speed/100;a.play().catch(e=>{if(e.name!=='AbortError'&&$('cue'))$('cue').textContent='浏览器未能播放，请重试。'})
}
function seek(t){if(current())current().currentTime=Math.min(B,Math.max(A,t))}
function toggle(){if(current()?.paused)play();else {current()?.pause();attempt=0}}
function selectAudio(i){if(!aud[i]||which===i)return
 const was=current(),t=was?.currentTime||A,running=was&&!was.paused;was?.pause();which=i;seek(t);if(running)play()
}
function text(id,s){if($(id)&&$(id).textContent!==s)$(id).textContent=s}
function setSpeed(v){speed=Math.max(40,Math.min(100,v));for(const a of aud.filter(Boolean))a.playbackRate=speed/100;text('pace',speed+'%')}
function cue(){
 const u=active,review=status(u),exam=u.kind==='memory'
 const msg=[u.pulse||'先听开头和收尾。手指在弦上轻敲落点，休止也要数拍。',u.action||u.name,u.check||'不跟示范，靠自己保持速度和节奏。'][step]
 text('cue',nudge())
 function nudge(){return step===3?'左手虚按，跟着木击声打出每一次起音。重合的和弦只打一下。 '+(u.pulse||''):msg}
 for(const [i,b] of [...$('modes').children].entries())b.setAttribute('aria-pressed',step===[0,3,1,2][i])
 $('assess').hidden=step!==2;$('audioSwitch').hidden=step===2
 $('notation').hidden=hidden;$('blind').hidden=!hidden
 $('gradePass').disabled=!review.unlocked||(testOnly()&&!examDone)
 $('scrubber').disabled=step===2
 $('loopStudy').disabled=step===2
 $('advanceStudio').hidden=step===2
 $('hideTab').textContent=hidden?'看谱':'背弹'
 $('hideTab').hidden=step===2
 $('fixBar').hidden=nothingToCut()
 $('restore').hidden=step===2||A===active.start&&Math.abs(B-active.end)<.02
 function nothingToCut(){return step===2||B-A<6||A!==active.start||Math.abs(B-active.end)>.02}
 text('gradeNote',review.unlocked&&testOnly()&&!examDone?'点播放开始原速静默计时。完整弹完才能记通过，中断后重新开始。':!review.unlocked?'预习不计通过。先完成前置任务，背弹需隔日。':exam?'关谱、无示范，独立完成后自评。':'自评 · 不用提示完整弹准，才点通过。')
}
function testOnly(){return active.kind==='full'||active.kind==='memory'}
function setMode(n){
 if(n===2){A=active.start;B=Math.min(active.end,source.end-source.start);syncRange()}
 if(!$('gradePass'))return
 step=n;examDone=false;attempt=0;current()?.pause()
 if(n===3&&!aud[2]){aud[2]=new Audio(rhythmTrack(source));aud[2].onended=()=>{if(which===2&&repeat){seek(A);play()}}}
 selectAudio(n===3?2:aud[1]?1:0)
 hidden=n===2;repeat=n!==2&&!testOnly()
 if(current()){current().muted=n===2;seek(A)}
 $('audioSwitch').style.display=n===3?'none':''
 setSpeed(n===0||n===2&&testOnly()?100:status(active).speed);cue();holdIndex=-2
}
// Only actual attacks are sounded. A rake across strings is one gesture.
function rhythmTrack(t){
 const sr=16000,y=new Float32Array(Math.ceil((t.end-t.start)*sr))
 let last=-1
 for(const [at,d,s,f] of t.notes){
  if(at-last<.042)continue
  last=at
  const i=Math.round(at*sr),freq=f<0?1300:s>3?340:690
  for(let k=0;k<1000&&i+k<y.length;k++){
   const a=k/sr
   y[i+k]=(.6*Math.sin(a*6.283*freq)+.27*Math.sin(a*6.283*freq*1.67))*Math.exp(-a*85)
  }
 }
 return wav(y,sr)
}
async function renderPiece(p){
 const tl=R.timeline(p,0,p.bars.length-1),sec=s=>R.warp(p.swing,s)*60/p.bpm[1]/p.spb
 const sr=22050,ac=new OfflineAudioContext(1,Math.ceil(sec(tl.len)*sr),sr),rig=new R.Rig(ac)
 rig.alt=p.alt;R.ensureKit();await R.kit.opening;await rig.warm(tl,p.tone)
 for(const e of tl.ev)rig.guitar(e,sec)
 return wav((await ac.startRendering()).getChannelData(0),sr)
}
function wav(y,sr){
 const n=y.length*2,b=new DataView(new ArrayBuffer(44+n))
 function put(i,s){for(const c of s)b.setUint8(i++,c.charCodeAt(0))}
 put(0,'RIFF');b.setUint32(4,36+n,true);put(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,sr,true);b.setUint32(28,sr*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);put(36,'data');b.setUint32(40,n,true)
 y.forEach((v,i)=>b.setInt16(44+i*2,Math.max(-1,Math.min(1,v))*32767,true))
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))
}

function holdMarkup(g,next){
 if(!g)return '<p>此段没有标注和弦。请跟随下方六线谱。</p>'
 const dots=g.frets.map(f=>f<0?'×':f).join(' ')
 return '<div class="shape">'+G.diagram(g)+'</div><div class="how"><small>当前 · '+esc(dots)+'</small><h2>'+esc(g.name)+(g.shape&&g.shape!==g.name?' <small>'+esc(g.shape)+' 指型</small>':'')+'</h2><p>'+esc(g.hint||'从左到右为六弦到一弦。')+'</p></div>'+
 (next?'<div class="up"><span>接下来<br><b>'+esc(next.name)+'</b></span>'+G.diagram(next)+'</div>':'')
}
function draw(t){
 if(!canvas||!current())return
 const holds=source.holds,hi=Math.max(0,holds.findLastIndex(h=>h.t<=t+.012))
 if(hi!==holdIndex){
  const g=holds[hi],next=holds.slice(hi+1).find(h=>h.t<B&&h.frets.join()!==g.frets.join())
  $('changes').innerHTML=holdMarkup(g,next);holdIndex=hi
 }
 const dpr=Math.min(2,devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight
 if(w<2||h<2)return
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=w*dpr;canvas.height=h*dpr}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h)
 const marked=source.ornaments?.some(m=>m.t>=A&&m.t<B)
 const scale=(h-(marked?88:72))/5,px=Math.max(135,Math.min(280,(w-66)/(B-A))),left=Math.max(A,t-(w-70)*.24/px),X=u=>38+(u-left)*px
 view={px,left};ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 13px Jost, sans-serif'
 for(let j=0;j<6;j++){
  const y=34+j*scale;ctx.fillStyle='#5f4635';ctx.fillText(note(source.tuning[5-j]),13,y);ctx.fillStyle='#947f69';ctx.fillRect(25,y,w-25,.55+.13*j)
 }
 ctx.save();ctx.beginPath();ctx.rect(25,0,w-25,h);ctx.clip()
 for(const [u,l] of source.beats)if(u>=A&&u<B&&X(u)<w&&X(u)>22){
  ctx.fillStyle=l?'#bda685':'#e1d0b1';ctx.fillRect(X(u),23,1,h-47)
  if(l){ctx.fillStyle='#846447';ctx.fillText(l,X(u),12)}
 }
 ctx.fillStyle='#195542';let edge=-50
 for(const g of holds)if(g.t>=A&&g.t<B&&X(g.t)>edge&&X(g.t)<w){
  ctx.textAlign='left';ctx.fillText(g.name,X(g.t)+12,12);edge=X(g.t)+ctx.measureText(g.name).width+22
 }
 ctx.textAlign='center';if(source.envelope){
  ctx.fillStyle='#976644'
  for(let j=Math.max(0,Math.floor(left*40));j<source.envelope.length&&X(j/40)<w&&j/40<B;j++){
   const dy=source.envelope[j]*.075
   ctx.fillRect(X(j/40),h-11-dy,Math.max(1,px/40-1),dy*2)
  }
 }
 ctx.fillStyle='#bf642c';ctx.fillRect(X(t)-1,22,2,h-29)
 ctx.font='bold 16px Jost, sans-serif'
 for(const [u,d,s,f] of source.notes){
  if(u<A-.005||u+d<left-.1)continue
  if(u>=B||X(u)>w+10)break
  const x=X(u),y=34+(s-1)*scale,on=t>=u-.012&&t<u+Math.max(.08,d)
  ctx.fillStyle=on?'#8c2534':'#605446';ctx.fillRect(x,y-1,Math.min(X(B)-x,d*px),2)
  const width=f>=10?20:14
  ctx.fillStyle=on?'#8c2534':'#f4ead3';ctx.fillRect(x-width/2,y-10,width,20)
  ctx.fillStyle=on?'#fff4de':f<0?'#a63826':'#2a1b14';ctx.fillText(f<0?'×':f,x,y)
 }
 if(marked){
  ctx.font='bold 13px system-ui';ctx.fillStyle='#8c2534'
  for(const m of source.ornaments){
   if(m.t<A||m.t>=B||X(m.t)<22)continue
   const x=X(m.t)
   ctx.fillText(m.text==='拍一下'?'拍':m.text,x+(m.bend?13:0),h-32)
   if(m.bend){
    const y=34+(m.string-1)*scale
    ctx.strokeStyle='#8c2534';ctx.lineWidth=2;ctx.beginPath()
    ctx.moveTo(x+7,y);ctx.lineTo(X(m.t+.13),y-11);ctx.lineTo(X(m.t+.17),y-11);ctx.lineTo(X(m.t+.23),y);ctx.stroke()
   }
  }
 }
 ctx.restore()
}
function finishTest(){
 if(attempt&&step===2&&testOnly()&&speed===100&&performance.now()-attempt>=(B-A)*980){
  examDone=true;attempt=0;cue();text('gradeNote','计时完成。确认未看提示、无停顿且速度稳定，再记为通过。')
 }
}
function tick(){
 const a=current();if(!a)return
 let t=a.currentTime
 if(t>=B-.004&&!a.paused){if(repeat)seek(A);else{a.pause();finishTest()}t=repeat?A:B}
 if(!a.paused&&t<A-.02)seek(A)
 $('scrubber').value=t
 text('timer',fmt(Math.max(0,t-A))+' / '+fmt(B-A))
 text('listenBtn',a.paused?'▶ 播放':'Ⅱ 暂停')
 text('blindText',a.paused?'独立演奏 · 点播放静默计时':'独立演奏中 · 保持拍点')
 for(const [i,b] of [...$('audioSwitch').children].entries())b.setAttribute('aria-pressed',b.dataset.do==='audio:'+which)
 $('loopStudy').setAttribute('aria-pressed',repeat)
 if(!hidden)draw(t)
 frameId=requestAnimationFrame(tick)
}
function syncRange(){
 $('scrubber').min=A;$('scrubber').max=B
 const cut=A!==active.start||Math.abs(B-active.end)>.02
 $('restore').hidden=!cut
 $('fixBar').hidden=cut||B-A<6
}
function focusAt(t){
 if(B-A<6)return
 const bounds=source.bounds
 let label='前后两秒'
 if(bounds){
  const i=Math.max(0,bounds.findLastIndex(v=>v<=t))
  A=Math.max(active.start,bounds[Math.max(0,i-1)])
  B=Math.min(active.end,bounds[Math.min(bounds.length-1,i+2)])
  label='第 '+(i+1)+' 小节附近'
 }else{A=Math.max(active.start,t-2);B=Math.min(active.end,t+2)}
 syncRange();setMode(1);repeat=true;setSpeed(Math.max(40,speed-10));text('cue',label+' · 先解决卡点，再点「回到整段」检验衔接。')
}
function grade(grade){
 if(!status(active).unlocked||(grade==='pass'&&testOnly()&&!examDone))return
 if(grade==='pass'&&speed<(['memory','full'].includes(active.kind)?100:active.speed)){text('gradeNote','本次速度低于通过要求，继续慢练。');return}
 const courseId=primary||'preview'
 if(syncProgress())state=store.courses[courseId]??=P.fresh()
 historyOf(state)
 P.mark(state,day(),active,grade,speed)
 historyOf(state);save();refresh()
 current()?.pause()
 if(grade==='miss'&&B-A>6){focusAt(current().currentTime);setSpeed(status(active).speed);return}
 if(grade!=='pass'){setMode(1);text('cue',grade==='miss'?'先慢一点，单练出错的落点。':'升速后再练一遍，注意留白。');return}
 const s=status(active)
 if(!s.passed)return
 const more=(sessionDay===day()&&session.map(byId).find(x=>x&&x.id!==active.id&&state.records[x.id]?.lastDay!==day()&&status(x).unlocked))||all().find(x=>mode(x)===mode(active)&&status(x).unlocked&&!status(x).passed)
 $('modes').hidden=true;$('advanceStudio').hidden=true
 $('assess').innerHTML='<b>'+(stats.mastered&&active.kind==='memory'?'已加入可背弹曲库':'已通过 · '+(writeFailed?'请导出进度':'本机已保存')+' · 下次复习 '+(s.nextDue-day())+' 天后')+'</b>'+button('回到今天','today','line')+(more?button('下一项 →','open:'+more.id,'pri'):'')
}
async function practice(u){
 stop();const token=version;active=u;source=tracks[u.code];A=Math.max(0,u.start);B=Math.min(u.end,source.end-source.start)
 which=source.clips?1:0;R.app.awake(true);holdIndex=-2
 root.innerHTML='<div class="room"><div class="row roomhead">'+button('‹ 返回','back','line')+'<div><small>'+esc(kind[u.kind]+' · '+scope(u))+'</small><h2>'+esc(label(u))+'</h2></div><div id="modes">'+['听拍','节奏','练句','自测'].map((s,i)=>chip(s,i===0,'mode:'+[0,3,1,2][i])).join('')+'</div></div>'+
 '<small role="status" id="net"></small><p id="cue" role="status">正在准备谱面…</p><div class="paper board"><div class="row setup"><b>'+esc(source.tuning.map(note).join('  '))+(source.capo?'　夹 '+source.capo+' 品':'')+'</b><small>1 食　2 中　3 无　4 小　T 拇　○ 空　指法图 × 不弹　谱中竖排 × 同拍一次</small>'+button('练卡点','fix','quiet','id="fixBar"')+button('回到整段','restore','quiet','id="restore" hidden')+button('背弹','hide','quiet','id="hideTab"')+'</div>'+
 '<div id="notation"><div id="changes"></div><canvas id="scoreCanvas" aria-label="可点击定位的六线谱"></canvas></div><div id="blind" hidden><b id="blindText"></b></div>'+
 '<div class="row seek"><input type="range" step=".005" aria-label="片段进度" min="'+A+'" max="'+B+'" value="'+A+'" id="scrubber"><span id="timer"></span></div></div>'+
 '<div class="row tools">'+button('▶ 播放','play','pri','id="listenBtn" disabled')+button('循环','loop','chip','id="loopStudy"')+
 '<div id="audioSwitch">'+((source.audio||source.clips)?chip('现场原声',true,'audio:1'):'')+chip('合成吉他',!(source.audio||source.clips),'audio:0')+'</div><div class="row speed">'+button('−','minus','chip')+'<b id="pace">100%</b>'+button('+','plus','chip')+'</div>'+button('下一步','advance','line','id="advanceStudio"')+'</div>'+
 '<div id="assess" hidden><small id="gradeNote"></small><div class="row">'+button('有卡顿','grade:miss','line')+button('已连准三遍','grade:clean','line')+button('独立通过','grade:pass','pri','id="gradePass"')+'</div></div>'+
 '<details><summary>练习目标与指法说明</summary><p>'+esc(u.name)+' '+esc(u.check||'')+'</p><p>'+esc(source.memo||source.desc||'')+'</p><p>图中从左到右是六到一弦。旋律段给落点或双音，指法可按手型调整。速度为选段比例。底部波形表示实录的整体响度，可能包含人声和伴奏。推弦等装饰请对照原声。</p></details></div>'
 canvas=$('scoreCanvas');ctx=canvas.getContext('2d');scrollTo(0,0)
 canvas.onclick=e=>{if(view&&step!==2)seek(view.left+(e.clientX-canvas.getBoundingClientRect().left-38)/view.px)}
 $('scrubber').oninput=e=>seek(+e.target.value)
 try{
 const urls=source.clips?[null,await clip(source,1,$('net'))]:source.audio?source.audio.map(x=>'data:audio/mpeg;base64,'+x):[await renderPiece(source.piece)]
 if(token!==version){for(const s of urls)if(s?.startsWith('blob:'))URL.revokeObjectURL(s);return}
 aud=urls.map(s=>{if(!s)return null;const a=new Audio(s);a.preload='auto';a.onended=()=>{if(a===current()){if(repeat){seek(A);play()}else finishTest()}};return a})
 text('net','');$('listenBtn').disabled=false;setMode(u.kind==='memory'?2:0);tick()
 }catch(e){if(token===version){text('net','');text('cue','音频加载失败，请检查网络。');$('listenBtn').disabled=false;text('listenBtn','重试');$('listenBtn').onclick=e=>{e.stopPropagation();practice(u)}}}
}
root.onclick=e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const [cmd,...args]=b.dataset.do.split(':'),v=args.join(':')
 if(['today','song','skills','shelf'].includes(cmd))return screen(cmd)
 if(cmd==='recover')return recover()
 if(cmd==='export')return exportProgress()
 if(cmd==='classic'||cmd==='import'){showClassic();if(cmd==='import')$('toRiffs').click();return}
 if(cmd==='mins'){if(syncProgress())prepare();store.mins=+v;save();return screen('today')}
 if(cmd==='primary'){syncProgress();store.primary=v;save();prepare();return screen('song')}
 if(cmd==='open'){practice(byId(v));return}
 if(cmd==='back')return screen(page)
 if(!current())return
 if(cmd==='fix'){focusAt(current().currentTime);return}
 if(cmd==='restore'){A=active.start;B=Math.min(active.end,source.end-source.start);syncRange();setMode(1);return}
 if(cmd==='play')toggle()
 if(cmd==='mode'||cmd==='advance')setMode(cmd==='mode'?+v:[3,2,0,1][step])
 if((cmd==='minus'||cmd==='plus')&&!(step===2&&testOnly()))setSpeed(speed+(cmd==='minus'?-5:5))
 if(cmd==='loop')repeat=!repeat
 if(cmd==='audio'&&step!==2&&step!==3){if(+v===0&&source.clips)synth();else selectAudio(+v)}
 if(cmd==='hide'&&step!==2){hidden=!hidden;$('hideTab').textContent=hidden?'看谱':'背弹';cue()}
 if(cmd==='grade'&&step===2)grade(v)
}
const file=document.body.dataset.course
const savedKey='daily-riff:studio:access',oldKey='daily-riff:studio:book'
const get=k=>{try{return localStorage.getItem(k)||''}catch{return ''}}
const ticket=/^#room=([\w-]{43})$/.exec(location.hash)?.[1]
const oldNumber=()=>R.bookNumber(get(oldKey))||R.app.st.book?.number
const cacheName='riff-private-stream-v1', inFlight=new Map()
let roomKey,busy=false
function showRate(node,label,done,total,started){
 if(!node||!node.isConnected)return
 const speed=done/Math.max(.1,(performance.now()-started)/1000)
 node.textContent=label+' · '+Math.floor(done*100/total)+'% · '+(done/1e6).toFixed(2)+' / '+(total/1e6).toFixed(2)+' MB'+(done?' · '+(speed/1e6).toFixed(2)+' MB/s':'')
}
async function data(info,node,label){
 const url='stream/'+info.name
 let job=inFlight.get(url)
 if(!job){
  job={nodes:new Map(),start:performance.now(),count:0}
  inFlight.set(url,job)
  job.promise=(async()=>{
   const cache=await window.caches?.open(cacheName).catch(()=>null)
   const known=await cache?.match(url).catch(()=>null)
   const res=known||await fetch(url)
   if(!res.ok)throw Error('网络暂时无法读取课程文件')
   let bytes
   if(!known&&res.body?.getReader){
    const reader=res.body.getReader();bytes=new Uint8Array(info.size)
    while(true){
     const {done,value}=await reader.read();if(done)break
     bytes.set(value,job.count);job.count+=value.length
     for(const [n,l] of job.nodes)showRate(n,l,job.count,info.size,job.start)
    }
    if(job.count!==info.size)throw Error('下载中断')
   }else bytes=new Uint8Array(await res.arrayBuffer())
   let plain
   try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},roomKey,bytes.subarray(12))}
   catch(e){if(known)await cache.delete(url);throw e}
   if(!known&&cache)await cache.put(url,new Response(bytes)).catch(()=>{})
   return plain
  })().finally(()=>inFlight.delete(url))
 }
 if(node){job.nodes.set(node,label);showRate(node,label,job.count,info.size,job.start)}
 return job.promise
}
async function clip(t,i,node){
 const bytes=await data(t.clips[i],node,i?'现场原声':'合成吉他')
 return URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}))
}
async function synth(){
 if(!source.clips||aud[0])return selectAudio(0)
 const tok=version,btn=root.querySelector('[data-do="audio:0"]')
 btn.disabled=true
 try{
  const url=await clip(source,0,$('net'))
  if(tok!==version){URL.revokeObjectURL(url);return}
  const a=aud[0]=new Audio(url)
  a.onended=()=>{if(a===current()&&repeat){seek(A);play()}}
  text('net','')
  if(step===0||step===1)selectAudio(0)
 }catch{if(tok===version)text('net','合成音加载失败，请点合成吉他重试。')}
 finally{btn.disabled=false}
}
function enter(){syncProgress();prepare();screen('today')}
function resumeToday(){
 if(root.hidden||document.hidden||page!=='today'||!root.querySelector('.calendar'))return
 if(syncProgress()||sessionDay!==day())enter()
}
addEventListener('pageshow',resumeToday)
document.addEventListener('visibilitychange',resumeToday)
addEventListener('storage',e=>{if(e.key===key)resumeToday()})
setInterval(resumeToday,60000)
async function openRoom(explicit){
 await ready
 if(pack)return enter()
 if(busy)return
 const token=typeof explicit==='string'?explicit:ticket||get(savedKey)
 const number=R.bookNumber(location.hash.slice(8))||oldNumber()
 if(!token&&!number){
  enter()
  const notice=document.createElement('p')
  notice.textContent='在新设备上，请打开你的专属链接进入实曲课程。'
  root.querySelector('header').after(notice);return
 }
 busy=true
 R.app.show('studio');root.hidden=false
 root.innerHTML='<div class="duo"><div><h1>Daily Riff</h1><p id="courseMessage" role="status">正在准备今天的练习…</p></div></div>'
 const message=$('courseMessage')
 try{
  let secret=token
  if(!secret){
   const r=await fetch('stream/legacy.bin')
   secret=(await R.readLocked(await r.arrayBuffer(),number)).token
  }
  const raw=Uint8Array.from(atob(secret.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0))
  roomKey=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
  const bytes=await data({name:file,size:+document.body.dataset.bytes},message,'课程')
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const d=await new Response(stream).json()
  attach(d)
  try{localStorage.setItem(savedKey,secret);localStorage.removeItem(oldKey)}catch{}
  if(!ticket)history.replaceState(null,'','#studio')
  document.querySelector('link[rel=manifest]')?.remove()
  enter()
  const wanted=[...new Set([queue.main,queue.skill].filter(Boolean).map(a=>tracks[a.unit.code]?.clips?.[1]).filter(Boolean))]
  for(const entry of wanted){
   if(page!=='today')break
   await data(entry,null,'').catch(()=>{})
  }
 }catch(e){
  message.textContent='课程暂未载入，请检查网络或重新打开专属链接。'
  const retry=document.createElement('button');retry.className='pri';retry.textContent='重试';retry.onclick=()=>openRoom(explicit);message.after(retry)
 }finally{busy=false}
}
$('courseOpen').onclick=()=>openRoom()
if(embedded&&!location.hash)ready.then(enter)
else if(ticket||location.hash==='#studio'||location.hash.startsWith('#studio-')||(!location.hash&&(get(savedKey)||oldNumber())))openRoom()
})(globalThis.RC,globalThis.RiffPlan)
