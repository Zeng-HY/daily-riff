/* A made-up player for the tests: a second guitar whose sound goes only into the microphone, together with a little of what the app plays.
   robot.how(e, round, nth) says what it does with a note: nothing (plays it), false (leaves it out), or a number of frets to be off by. */
window.robot = { how: () => 0, delay: .05, jitter: .008, leak: .5, tone: 'edge', cents: 0, asked: 0, refuse: false, played: [], lights: [] };
navigator.mediaDevices.getUserMedia = async () => {
  robot.asked++; if (robot.refuse) throw new DOMException('no', 'NotAllowedError'); const P = RC.app.P, ctx = P.ctx, dest = ctx.createMediaStreamDestination();
  if (robot.off) robot.off(); const R = robot.rig = new RC.Rig(ctx), tap = ctx.createGain(); R.out.disconnect(); R.out.connect(dest); tap.gain.value = robot.leak; P.rig.out.connect(tap); tap.connect(dest); robot.off = () => { try { P.rig.out.disconnect(tap); R.out.disconnect(); } catch (e) { /* gone */ } };
  const hum = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); let r = 5; for (let i = 0; i < d.length; i++) { r = r * 16807 % 2147483647; d[i] = (r / 1073741823.5 - 1) * .002; } hum.buffer = b; hum.loop = true; hum.connect(dest); hum.start(); return dest.stream;
};
/* one open string, so many cents off */
robot.pluck = async (s, cents) => {
  const P = RC.app.P, R = robot.rig, e = { step: 0, v: .75, notes: [{ s, f: 0, end: 2.6 }] }; R.alt = null; R.for = null; R.tune = P.tune + cents / 100; await R.warm({ items: [{ k: 'g', e }] }, robot.tone); const t = P.now() + .03; R.guitar(e, x => t + x);
};
addEventListener('DOMContentLoaded', () => {
  const P = RC.app.P, heed = P.heed, load = P.load.bind(P), light = RC.Neck.prototype.light; let r = 3; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  RC.Neck.prototype.light = function (n, secs, tag) { const x = robot.played.find(q => q.tag === tag); if (x) robot.lights.push(P.now() - x.t); return light.call(this, n, secs, tag); };
  P.heed = (e, t, round) => {
    heed(e, t, round); const R = robot.rig; if (!R || !RC.app.ear.on) return; const by = robot.how(e, round); if (by === false) return; const late = robot.delay + (rnd() - .5) * 2 * robot.jitter, tag = round + '.' + e.i; robot.played.push({ tag, t: t + late }); if (robot.played.length > 60) robot.played.shift();
    R.alt = P.p.alt; R.tune = P.tune + robot.cents / 100; if (R.for !== P.tl) { R.for = P.tl; R.warm(P.tl, robot.tone); } if (R.warmed !== robot.tone) { R.warmed = robot.tone; R.tone(robot.tone); }
    R.guitar(by ? Object.assign({}, e, { notes: e.notes.map(n => Object.assign({}, n, { f: n.f + by })) }) : e, s => Math.max(P.now(), P.at(round, s) + late));
  };
});
