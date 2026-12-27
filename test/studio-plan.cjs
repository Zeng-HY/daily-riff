'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
require('../src/planner.js')
const { fresh, today, mark, stats } = globalThis.RiffPlan
const unit = (id, kind, requires = [], speed = 60, minutes = 1) =>
  Object.freeze({id, kind, requires: Object.freeze(requires), level: 1, speed, minutes})
const a = unit('a', 'phrase')
const b = unit('b', 'section', ['a'])
const c = unit('c', 'join', ['a', 'b'])
const f = unit('f', 'full', ['c'], 80, 4.1)
const m = unit('m', 'memory', ['f'], 100, 4.1)
const x = unit('x', 'skill')
const y = unit('y', 'skill', ['x'])
const course = Object.freeze([a, b, c, f, m, x, y])
const copy = obj => JSON.parse(JSON.stringify(obj))
const pass = (s, day, u, speed = 100) => mark(s, day, u, 'pass', speed)
function sections() {
  const s = fresh()
  for (const u of [a,b,c]) pass(s, 0, u, u.speed)
  return s
}

test('standalone script, no DOM or Node globals, serializable independent states', () => {
  const sandbox = {}
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/planner.js'), 'utf8'), sandbox)
  const P = sandbox.RiffPlan
  const s = P.fresh(), empty = P.fresh()
  assert.equal(P.mark(s, 0, a, 'pass', 60), s)
  assert.deepEqual(copy(empty), {version:1,records:{}})
  const snapshot = copy(s)
  assert.equal(P.today(s, 0, course).main.id, 'b')
  assert.equal(P.stats(copy(s), 1, course).passed, 1)
  assert.deepEqual(copy(s), snapshot)
})

test('initial plans and parallel lanes respect all prerequisites', () => {
  const s = fresh()
  const p = today(s, 0, course)
  assert.equal(p.budget, 15)
  assert.equal(p.main.unit, a)
  assert.equal(p.skill.unit, x)
  assert.deepEqual(p.items.map(t=>t.id), ['a','x'])
  for (const u of [b,c,f,m,y]) pass(s,0,u)
  assert.deepEqual(s, fresh())
  pass(s,0,x,60)
  assert.equal(today(s,0,course).skill.unit, y)
  assert.equal(stats(s,0,course).mainPassed, 0)
  pass(s,0,a,60)
  assert.equal(stats(s,0,course).byId.b.unlocked, true)
  assert.equal(stats(s,0,course).byId.c.unlocked, false)
})

test('clean already means three accurate repetitions, no false pass', () => {
  const s = fresh()
  mark(s,0,a,'clean',60)
  assert.equal(today(s,0,course).main.speed,65)
  mark(s,0,a,'clean',100)
  assert.equal(s.records.a.speed,100)
  assert.equal(stats(s,0,course).passed,0)
  mark(s,0,a,'miss',65)
  assert.equal(s.records.a.speed,55)
  assert.equal(today(s,0,course).main.reason,'retry')
  pass(s,0,a,55)
  assert.equal(s.records.a.passed,false)
  pass(s,0,a,60)
  assert.equal(s.records.a.passDay,0)
  assert.equal(s.records.a.due,1)
})

test('fragments, slow full, clean full and same-day memory cannot certify a song', () => {
  let s = sections()
  for (const u of [x,y]) pass(s,0,u)
  assert.equal(stats(s,0,course).mastered,false)
  assert.equal(stats(s,0,[a,b,c,x,y]).mastered,false)
  pass(s,0,f,95)
  mark(s,0,f,'clean',100)
  assert.equal(stats(s,0,course).fullPassed,false)
  pass(s,1,m)
  assert.equal(s.records.m,undefined)
  pass(s,1,f)
  pass(s,1,m)
  assert.equal(stats(s,1,course).fullPassed,true)
  assert.equal(stats(s,1,course).byId.m.unlocked,false)
  assert.equal(stats(s,1,course).memoryDays,0)
  s = copy(s)
  assert.equal(stats(s,2,course).byId.m.unlocked,true)
  pass(s,2,m,95)
  mark(s,2,m,'clean',100)
  assert.equal(stats(s,2,course).mastered,false)
  pass(s,2,m)
  pass(s,2,m)
  assert.equal(stats(s,2,course).memoryDays,1)
  assert.equal(stats(s,2,course).mastered,true)
  assert.equal(stats(s,2,course.filter(u=>u!==m)).mastered,false)
  pass(s,3,m)
  assert.equal(stats(s,3,course).memoryDays,2)
})

test('implicit full gate, multiple tests and day zero', () => {
  const s = fresh(), f1 = unit(1,'full'), f2 = unit(2,'full')
  const m1 = unit(3,'memory'), m2 = unit(4,'memory')
  const all = [f1,f2,m1,m2]
  pass(s,0,m1)
  assert.equal(s.records[3],undefined)
  pass(s,0,f1)
  assert.equal(stats(s,1,all).byId[3].unlocked,false)
  pass(s,1,f2)
  assert.equal(stats(s,1,all).byId[3].unlocked,false)
  pass(s,2,m1)
  assert.equal(stats(s,2,all).mastered,false)
  pass(s,2,m2)
  assert.equal(stats(s,2,all).mastered,true)
  assert.equal(stats(s,2,all).memoryDays,1)
})

test('reviews are spaced, not multiplied by same-day taps, mistakes preserve unlocks', () => {
  const s = fresh()
  pass(s,0,a)
  assert.equal(today(s,0,[a]).items.length,0)
  for (const [d,next,n] of [[1,4,1],[4,11,2],[11,32,3],[41,83,4]]) {
    assert.equal(today(s,d,[a]).review[0].unit,a)
    pass(s,d,a)
    pass(s,d,a)
    assert.equal(s.records.a.reviews,n)
    assert.equal(s.records.a.due,next)
    assert.equal(stats(s,d,[a]).due,0)
  }
  mark(s,83,a,'miss',100)
  assert.equal(s.records.a.speed,90)
  assert.equal(s.records.a.due,84)
  assert.equal(stats(s,83,[a,b]).byId.b.unlocked,true)
  pass(s,84,a,90)
  assert.equal(s.records.a.due,87)
})

test('real duration at playback tempo, no truncation or duplicate tasks', () => {
  const s = sections()
  const short = today(s,0,course,5)
  assert.equal(short.deferred[0].unit,f)
  assert.equal(short.deferred[0].minutes,6)
  assert.equal(short.skill.unit,x)
  assert.equal(short.main,null)
  const regular = today(s,0,course,15)
  assert.equal(regular.main.minutes,6)
  assert.equal(regular.minutes,8)
  pass(s,0,f)
  const next = today(s,1,course,25)
  assert.equal(next.items.find(t=>t.unit===m).minutes,5)
  assert.equal(next.items.find(t=>t.unit===f).minutes,5)
  assert.equal(new Set(next.items.map(t=>t.id)).size,next.items.length)
  assert.equal(today(fresh(),0,[unit('tiny','full',[],70,3.5)],5).minutes,5)
})

test('5-minute rotation services both lanes and due reviews under pressure', () => {
  const s = fresh(), list = []
  for (let i=0;i<20;i++) {
    list.push(unit('p'+i,'phrase',[],100,5), unit('s'+i,'skill',[],100,5))
  }
  for (let d=0;d<12;d++) {
    const p = today(s,d,list,5)
    assert.equal(p.items.length,1)
    pass(s,d,p.items[0].unit)
  }
  const out = stats(s,12,list)
  assert.ok(out.mainPassed >= 3 && out.skillPassed >= 3)
  assert.ok(Object.values(s.records).some(r => r.reviews >= 1))
})

test('missing, cyclic, unordered, and object-property ids', () => {
  const s = fresh()
  const list = [unit('q','phrase',['missing']),unit('loop','join',['loop']),
    unit('k','join',['j']),unit('j','join',['k']), b,a]
  assert.deepEqual(today(s,0,list,25).items.map(t=>t.id),['a'])
  pass(s,0,a)
  assert.equal(today(s,0,list).main.unit,b)
  const weird = [unit('__proto__','phrase'),unit('constructor','skill',['__proto__'])]
  pass(s,0,weird[0])
  pass(s,0,weird[1])
  assert.equal(stats(copy(s),1,weird).passed,2)
  assert.equal({}.passed,undefined)
})

test('bad input rejected, empty course is safe', () => {
  const s = fresh()
  assert.equal(stats(s,0,[]).mastered,false)
  assert.deepEqual(today(s,0,[]).items,[])
  assert.throws(()=>mark(s,0,a,'win',60),RangeError)
  assert.throws(()=>pass(s,0,a,101),RangeError)
  assert.throws(()=>today(s,0.5,course),TypeError)
  assert.throws(()=>today(s,0,course,0),RangeError)
  assert.throws(()=>stats(s,0,[a,a]),/Duplicate/)
  assert.deepEqual(s,fresh())
})

test('mixed 5/15/25 programme reaches full tempo, memory and a long skill chain', () => {
  let s = fresh()
  const list = course.concat(Array.from({length:164},(_,i)=>
    unit('s'+i,'skill',i ? ['s'+(i-1)] : ['y'],50+(i%5)*5,0.5)))
  let day = 0
  for (;day<360;day++) {
    const budget = [5,15,25][day%3]
    const plan = today(s,day,list,budget)
    const before = stats(s,day,list)
    assert.equal(plan.minutes+plan.remaining,budget)
    assert.ok(plan.remaining>=0)
    assert.equal(plan.minutes,plan.items.reduce((n,t)=>n+t.minutes,0))
    assert.equal(new Set(plan.items.map(t=>t.id)).size,plan.items.length)
    for (const t of plan.items) {
      assert.ok(before.byId[t.id].unlocked)
      assert.ok(t.minutes >= t.unit.minutes*100/t.speed - 1e-9)
      mark(s,day,t.unit,day%17===0 ? 'miss' : 'pass',t.speed)
    }
    s = copy(s)
    if (stats(s,day,list).passed===list.length) break
  }
  assert.ok(day<360)
  assert.equal(stats(s,day,list).mastered,true)
})

test('unprompted memory precedes full review even with one slot', () => {
  const s = sections()
  pass(s,0,f)
  const plan = today(s,1,course,5)
  assert.equal(plan.items[0].unit,m)
  assert.equal(plan.minutes,5)
  assert.equal(today(s,1,course,25).items[0].unit,m)
})

test('a clean warm-up followed by a pass counts one due review', () => {
  const s = fresh()
  pass(s,0,a,60)
  mark(s,1,a,'clean',65)
  assert.equal(s.records.a.reviews,0)
  pass(s,1,a,65)
  pass(s,1,a,70)
  assert.equal(s.records.a.reviews,1)
  assert.equal(s.records.a.due,4)
})

test('backlog yields one day of new work and does not stall progression', () => {
  const s = fresh()
  const list = Array.from({length:14},(_,i)=>unit(i,'phrase',[],100,1))
  for (const u of list.slice(0,12)) pass(s,0,u)
  const p = today(s,1,list,5)
  assert.equal(p.review.length,5)
  for (const t of p.items) pass(s,1,t.unit)
  const next = today(s,2,list,5)
  assert.equal(next.review.length,4)
  assert.ok(next.items.some(t=>t.reason==='new'))
})
