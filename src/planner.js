/* Daily Riff — single-course, local calendar days. See api.md. */
;(function (root) {
  'use strict'

  const intervals = [1, 3, 7, 21, 42, 84]
  const fresh = () => ({ version: 1, records: {} })
  const record = (state, id) => Object.prototype.hasOwnProperty.call(state.records, id)
    ? state.records[id] : undefined
  const isTest = u => u.kind === 'full' || u.kind === 'memory'
  const start = u => u.speed ?? 60
  const target = u => isTest(u) ? 100 : start(u)
  const key = u => String(u.id)

  function checkDay(day) {
    if (!Number.isSafeInteger(day)) throw new TypeError('day must be an integer')
  }

  // A first pass remains earned. Later mistakes affect spacing and tempo only.
  function mark(state, day, unit, grade, speed) {
    checkDay(day)
    if (!['miss', 'clean', 'pass'].includes(grade)) throw new RangeError('Invalid grade')
    if (!Number.isFinite(speed) || speed <= 0 || speed > 100) {
      throw new RangeError('Expected speed in (0,100]')
    }
    const old = record(state, unit.id)
    if (old && old.lastDay > day) return state
    if (!(unit.requires || []).every(id => {
      const r = record(state, id)
      return r && r.passed && r.passDay <= day
    })) return state

    // mark receives only one unit. stats also checks the whole current catalogue.
    if (unit.kind === 'memory') {
      const fulls = Object.values(state.records).filter(r => r.kind === 'full')
      if (!fulls.length || !fulls.every(r => r.passed && r.passDay < day)) return state
    }

    const r = old || {
      kind: unit.kind, passed: false, passDay: null, reviews: 0,
      best: 0, streak: 0, lastProgress: null, lastReview: null
    }
    const qualified = grade === 'pass' && speed >= target(unit)
    if (!r.passed) r.lastProgress = day
    if (r.passed && r.due <= day && r.lastDay < day) {
      r.lastReview = day
      r.reviewSpeed = r.speed
    }
    // A warm-up clean may precede the independent take on the same day.
    const dueReview = r.lastReview === day && r.reviewSpeed != null
    if (grade === 'pass') r.best = Math.max(r.best, speed)
    if (qualified && unit.kind === 'memory') {
      const days = r.days || (r.days = [])
      if (days[days.length - 1] !== day) days.push(day)
    }
    if (qualified && !r.passed) {
      r.passed = true
      r.passDay = day
      r.due = day + 1
    } else if (dueReview && qualified && speed >= r.reviewSpeed) {
      r.reviewSpeed = null
      r.reviews++
      // Use long maintenance intervals only for full-speed performances.
      r.streak = Math.min(r.streak + 1, speed === 100 ? intervals.length - 1 : 3)
      r.due = day + intervals[r.streak]
    } else if (grade === 'miss' || !r.passed || dueReview) {
      if (grade !== 'clean') r.streak = 0
      r.due = day + 1
    }
    r.speed = grade === 'miss'
      ? Math.max(Math.min(40, speed), speed - 10)
      : Math.min(100, speed + 5)
    r.lastDay = day
    r.grade = grade
    // Also safe after JSON.parse, including ids such as "__proto__".
    if (!old) Object.defineProperty(state.records, unit.id, {
      value: r, enumerable: true, writable: true, configurable: true
    })
    return state
  }

  function stats(state, day, units) {
    checkDay(day)
    const catalogue = new Map(units.map(u => [key(u), u]))
    if (catalogue.size !== units.length) throw new Error('Duplicate unit id')
    const fulls = units.filter(u => u.kind === 'full')
    const memories = units.filter(u => u.kind === 'memory')
    const byId = Object.create(null)
    const visiting = new Set()
    const memoryDays = new Set()
    let fullDay = -Infinity
    for (const u of fulls) {
      fullDay = Math.max(fullDay, record(state, u.id)?.passDay ?? Infinity)
    }
    // Missing prerequisites and cycles stay closed. Array order is teaching
    // priority, so a prerequisite need not be adjacent to its dependent unit.
    function read(u) {
      const id = key(u)
      if (byId[id]) return byId[id]
      if (visiting.has(id)) return { passed: false }
      visiting.add(id)
      const r = record(state, id)
      const isMemory = u.kind === 'memory'
      const unlocked = (u.requires || []).every(dep => {
        const required = catalogue.get(String(dep))
        return required && read(required).passed
      }) && (!isMemory || (fulls.length > 0 && day > fullDay &&
        fulls.every(f => read(f).passed)))
      visiting.delete(id)
      const days = isMemory && unlocked && r
        ? (r.days || []).filter(d => d > fullDay && d <= day) : []
      for (const d of days) memoryDays.add(d)
      const passed = !!(unlocked && r?.passed && r.passDay <= day &&
        r.best >= target(u) && (!isMemory || days.length))
      return byId[id] = {
        unlocked, passed, due: !!(unlocked && r && r.due <= day),
        speed: r?.speed ?? start(u), nextDue: r?.due ?? null
      }
    }
    const result = {
      total: units.length, passed: 0, due: 0, mainTotal: 0, mainPassed: 0,
      skillTotal: 0, skillPassed: 0, fullPassed: false, memoryDays: 0,
      mastered: false, byId
    }
    for (const u of units) {
      const status = read(u)
      const lane = u.kind === 'skill' ? 'skill' : 'main'
      result[lane + 'Total']++
      if (status.passed) {
        result.passed++
        result[lane + 'Passed']++
      }
      if (status.due) result.due++
    }
    result.fullPassed = fulls.length > 0 && fulls.every(u => read(u).passed)
    result.memoryDays = memoryDays.size
    result.mastered = result.fullPassed && memories.length > 0 &&
      memories.every(u => read(u).passed)
    return result
  }

  function today(state, day, units, budget = 15) {
    if (!Number.isSafeInteger(budget) || budget < 1) throw new RangeError('Invalid budget')
    const { byId } = stats(state, day, units)
    const items = [], deferred = []
    const lanes = { main: [], skill: [], review: [] }
    const last = { main: -Infinity, skill: -Infinity, review: -Infinity }
    let remaining = budget
    for (const unit of units) {
      const { id, kind } = unit
      const s = byId[id], r = record(state, id)
      const lane = kind === 'skill' ? 'skill' : 'main'
      last[lane] = Math.max(last[lane], r?.lastProgress ?? -Infinity)
      last.review = Math.max(last.review, r?.lastReview ?? -Infinity)
      if (!s.unlocked || (s.passed && !s.due)) continue
      const reason = s.passed ? 'review' : !r ? 'new' :
        r.grade === 'miss' ? 'retry' : 'continue'
      const duration = unit.minutes ?? 1
      if (!Number.isFinite(duration) || duration <= 0 ||
          !Number.isFinite(s.speed) || s.speed <= 0 || s.speed > 100) {
        throw new RangeError('Invalid minutes or speed for ' + id)
      }
      const minutes = Math.max(1, Math.ceil(duration * 100 / s.speed - 1e-9))
      const task = { id, unit, kind, speed: s.speed, minutes, reason }
      if (minutes > budget) deferred.push(task)
      else lanes[s.passed ? 'review' : lane].push(task)
    }

    // Resume due work before starting more. Allow another independent unit
    // after a miss today. Stable sorting preserves course order on ties.
    const priority = t => {
      const r = record(state, t.id)
      return !r ? 1 : r.lastDay === day && r.grade === 'miss' ? 2 : 0
    }
    for (const queue of Object.values(lanes)) {
      queue.sort((a, b) => priority(a) - priority(b) ||
        (byId[a.id].nextDue ?? Infinity) - (byId[b.id].nextDue ?? Infinity))
    }
    const take = lane => {
      const queue = lanes[lane]
      const i = queue.findIndex(t => t.minutes <= remaining)
      if (i < 0) return false
      const task = queue.splice(i, 1)[0]
      items.push(task)
      remaining -= task.minutes
      return true
    }
    // Short sessions rotate scarce slots by the least recently practised lane.
    // In a longer session reserve a first slot for each before extra reviews.
    const order = Object.keys(lanes).sort((a, b) => last[a] - last[b])
    // Give the first unprompted recall its slot before replaying the song.
    if (lanes.main[0]?.kind === 'memory' && lanes.main[0].reason === 'new') {
      order.splice(order.indexOf('main'), 1)
      order.unshift('main')
    }
    // When reviews overflow the session, slow the introduction of new
    // material. A lane can yield at most one consecutive practice day here.
    const backlog = lanes.review.reduce((sum, t) => sum + t.minutes, 0) > budget
    const paused = []
    for (const lane of order) {
      const head = lanes[lane][0]
      if (backlog && head?.reason === 'new' && !isTest(head.unit) && last[lane] === day - 1) {
        paused.push(lane)
      } else {
        take(lane)
      }
    }
    while (remaining && lanes.review.length && take('review')) { /* fit oldest first */ }
    for (const lane of paused) take(lane)
    if (budget >= 25) {
      take('main')
      take('skill')
    }
    items.sort((a, b) => Number(b.kind === 'memory') - Number(a.kind === 'memory'))
    const first = main => items.find(t => (t.kind !== 'skill') === main) ?? null
    return {
      items, main: first(true), skill: first(false),
      review: items.filter(t => t.reason === 'review'),
      budget, minutes: budget - remaining, remaining, deferred
    }
  }

  root.RiffPlan = Object.freeze({ fresh, today, mark, stats })
})(globalThis)
;
