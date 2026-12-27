"""Local-only builder. Never put unencrypted practice data in dist/."""
import json,os,base64,sys,math,re
from pathlib import Path as P
root=P(__file__).resolve().parents[1]
dest=root.parent
course=dest/'Daily-Riff-Course'
work=root/'test/out/redesign'
def read(f):return json.loads(f.read_text('utf-8-sig'))
saved=course/'daily-riff.course.json'
if saved.is_file() and '--refresh' not in sys.argv:
 bundle=saved.read_text('utf8').replace('<','\\u003c')
else:
 html=(dest/'Daily-Riff-版本清单.html').read_text('utf8')
 tracks=json.loads(html.split('const tracks=',1)[1].split(', el=x=>',1)[0])
 route=read(work/'route/route.json')
 drill=read(work/'rhythm/drill.json')
 whole=read(work/'whole/whole.json')
 grips=read(work/'grip/grips.json')
 shapes=read(work/'voicings/shapes.json') if (work/'voicings/shapes.json').exists() else {}
 bars=read(dest/'BiliNotes/media/BV1DN4y1v73A_p1/tab.json')
 beats=read(P(os.environ['TEMP'])/'riff-course/draft.json') if (P(os.environ['TEMP'])/'riff-course/draft.json').exists() else {}
 lessons=read(course/'lessons.json')
 def time(b):return bars[b-1]['start'] if b<=88 else 214
 def beat(bar,step):
  ev=bars[bar-1]['events']
  return next((t for i,t,_ in ev if i==step),time(bar)+(time(bar+1)-time(bar))*step/16)
 import io,soundfile as sf,numpy as np
 songs={}
 for original in tracks:
  alt=original.pop('alternate',None)
  for add,x in [('',original),('x',alt)]:
   if not x:continue
   code=x['code']+add
   songs[code]=x
   wave,sr=sf.read(io.BytesIO(base64.b64decode(x['audio'][1])))
   hop=sr//40
   rms=np.sqrt(np.mean(wave[:len(wave)//hop*hop].reshape((-1,hop))**2,axis=1))
   x['envelope']=np.clip(np.round(100*rms/max(.001,np.percentile(rms,99))),0,100).astype(int).tolist()
   x['holds']=shapes.get(code,[])
   x['beats']=[]
   if code=='15A':
    x['holds']=[dict(g,t=beat(g['bar'],g['beat']*4)) for g in grips]
    for j in range(1,89):
     for i in range(4):x['beats'].append([round(beat(j,i*4),3),str(j) if i==0 else ''])
    x['bounds']=[round(time(j)-.065,3) for j in range(1,90)]
   elif code in beats:
    d=beats[code];ev=d['ev'];dt=15/d['bpm']
    bias=sorted(e['t']-x['start']-e['p']*dt for e in ev)[len(ev)//2]
    if abs(bias)>12:continue
    for j,(a,b) in enumerate(d['bars']):
     for z in range(0,round(b),4):
      t=bias+(a+z)*dt
      if 0<=t<x['end']-x['start']:x['beats'].append([round(t,3),str(j+1) if z==0 else ''])
 for l in lessons:
  l.update(drill.get(l['id'],{}))
  if l['code'].startswith('15'):
   shift={'15a':1,'15b':9,'15c':37,'15d':63}[l['code']]
   l.update(first=shift+l['a'],last=shift+l['b'])
 if '--draft' not in sys.argv:
  assert len(drill)==len(lessons)==164 and len(route)==42
  assert all(x['holds'] for x in songs.values())
  assert set(range(1,89))==set(g['bar'] for g in grips)
  assert all(len(g['frets'])==len(g['fingers'])==6 for x in songs.values() for g in x['holds'])
 print(len(songs),len(drill),len(shapes),len(grips))
 bundle=json.dumps(dict(songs=songs,sections=whole,lessons=lessons,route=route),ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
page=(root/'dist/index.html').read_text('utf8')
def embed(m):
 f=root/'dist'/m[1]
 return 'data:application/octet-stream;base64,'+base64.b64encode(f.read_bytes()).decode()
page=re.sub(r'(?<=data-sound=")(sound-[\da-f]+\.bin)',embed,page)
page=page.replace('<!--PERSONAL-->','<script id="myCourse" type="application/json">'+bundle+'</script>')
page=page.replace('<link rel="manifest" href="app.webmanifest">','')
page=page.replace("'vendor/alphaTab.min.js'", "'data:text/javascript;base64,"+base64.b64encode((root/'vendor/alphaTab.min.js').read_bytes()).decode()+"'")
for name in ['icon-180.png','icon-512.png']:
 page=page.replace('href="'+name+'"','href="data:image/png;base64,'+base64.b64encode((root/'dist'/name).read_bytes()).decode()+'"')
book=root/'src/book.bin'
if book.exists():
 page=page.replace('<script id="myCourse"', '<script type="application/octet-stream" id="privateBook">data:application/octet-stream;base64,'+base64.b64encode(book.read_bytes()).decode()+'</script><script id="myCourse"')
if not saved.exists() or '--refresh' in sys.argv: saved.write_text(bundle,'utf8')
(dest/'Daily-Riff-Studio.html').write_text(page,'utf8')
