/* Hold diagrams share the same string order as RC.OPEN: bass at left. */
(function(R){
 const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function diagram(g) {
  const frets=g.frets, fingers=g.fingers, held=frets.filter(f=>f>0);
  const first=Math.max(1,Math.min(...held,Math.max(1,Math.max(...held)-3))),rows=Math.max(4,Math.max(...held)-first+1);
  const text=(x,y,s,size=13,c='currentColor')=>`<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="middle" font-weight="600">${esc(s)}</text>`;
  const line=(x,y,u,v,w=1)=>`<path d="M${x} ${y}L${u} ${v}" stroke="currentColor" opacity=".72" stroke-width="${w}"/>`;
  let svg=text(11,43,first,12),step=100/rows;
  for(let i=0;i<=rows;i++)svg+=line(28,25+i*step,158,25+i*step,i||first>1?1:3);
  frets.forEach((f,i)=>{const x=28+i*26;svg+=line(x,25,x,125,2-i*.22);
   if(f<1)svg+=text(x,17,f?'×':'○',15);
   else {const y=25+(f-first+.5)*step,r=Math.min(11,step*.48);
    svg+=`<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`+text(x,y+4,fingers[i]===5?'T':fingers[i]||'•',Math.min(14,r*1.45),'var(--dot,#fff3db)')}
  });
  return `<svg viewBox="0 0 174 132" role="img" aria-label="${esc(g.name)} · 6→1 弦 ${frets.map(f=>f<0?'×':f).join(' ')}">${svg}</svg>`
 }
 function shapes(p,a,b) {
  let list=[],t=0;
  for(let k=a;k<=b;k++){
   const bar=p.bars[k],changes=bar.chords.length?bar.chords:[[0,'']];
   changes.forEach(([at,label],i)=>{
    const ev=bar.ev.filter(e=>!e.ghost&&e.t>=at&&e.t<(changes[i+1]?.[0]??bar.len));
    if(!ev.length)return;
    const best=ev.reduce((a,b)=>a.notes.length>=b.notes.length?a:b);
    if(!label&&best.notes.length<2)return;
    const frets=Array(6).fill(-1),fingers=Array(6).fill(0);
    const add=n=>{if(!n.x&&frets[n.s]<0){frets[n.s]=n.f;fingers[n.s]=n.fin==='T'?5:+n.fin||0}};
    best.notes.forEach(add);
    if(label&&best.notes.length<4)ev[0].notes.filter(n=>n.s<2).forEach(add);
    const g={t:t+at,name:label?R.nice(label):'双音',shape:'',frets,fingers,hint:''};
    if(list.length===0||list.at(-1).name!==g.name||list.at(-1).frets.join()!=frets.join())list.push(g)
   });t+=bar.len;
  }return list
 }
 let list=[],last;
 function follow(pos){
  const box=document.getElementById('hold');if(!list.length||!box)return;
  const g=list.filter(g=>g.t<=(pos?.step||0)).pop()||list[0];
  if(last===g)return;last=g;box.innerHTML='<b>'+esc(g.name)+'</b>'+diagram(g);
 }
 R.gripView={diagram,shapes,esc,follow,prepare(p,a,b,hide){
  list=hide?[]:shapes(p,a,b);last=null;document.getElementById('hold').hidden=!list.length;follow(null)
 }}
})(globalThis.RC);
;
