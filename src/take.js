/* One take: recorded on this device, played straight back, then gone. Nothing is stored or sent. */
(function (root) {
'use strict';
const RC = root.RC;
const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* older Safari */ } };
class Take {
  constructor(player) { this.P = player; this.buf = null; }
  /* a page may only ask for the microphone when it comes over https */
  get can() { return !!(root.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && root.MediaRecorder); }
  /* true once the tape is running; false if the browser or the player says no */
  async start() {
    this.drop(); session('play-and-record');
    try {
      const mic = this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), bits = [], r = this.rec = new MediaRecorder(mic);
      r.ondataavailable = e => { if (e.data.size) bits.push(e.data); }; this.done = new Promise(ok => { r.onstop = () => ok(bits.length ? new Blob(bits, { type: r.mimeType }) : null); r.onerror = () => ok(null); });
      await new Promise(ok => { r.onstart = ok; setTimeout(ok, 1500); r.start(); }); this.from = this.P.now(); return true;
    } catch (e) { this.off(); return false; }
  }
  /* true when there is something to hear; first is the moment bar one began */
  async stop(first) {
    const r = this.rec, ctx = this.P.ctx; if (!r) return false; if (r.state !== 'inactive') r.stop(); const tape = await Promise.race([this.done, new Promise(ok => setTimeout(() => ok(null), 3000))]); this.off();
    try {
      const buf = await ctx.decodeAudioData(await tape.arrayBuffer()), d = buf.getChannelData(0); let top = 0; for (let i = 0; i < d.length; i += 3) top = Math.max(top, Math.abs(d[i]));
      if (top < .002) return false; this.skip = Math.max(0, first - this.from + (ctx.outputLatency || ctx.baseLatency || 0)); this.gain = Math.min(12, .8 / top); this.buf = buf; return this.skip < buf.duration;
    } catch (e) { return false; }
  }
  play(at) { const ctx = this.P.ctx, s = this.src = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = this.gain; s.buffer = this.buf; s.connect(g); g.connect(ctx.destination); s.start(at, this.skip); }
  quiet() { if (this.src) { try { this.src.stop(); } catch (e) { /* already over */ } this.src = null; } }
  off() { if (this.mic) this.mic.getTracks().forEach(t => t.stop()); this.mic = this.rec = null; session('playback'); }
  drop() { this.quiet(); if (this.rec && this.rec.state !== 'inactive') { this.rec.onstop = null; this.rec.stop(); } this.off(); this.buf = null; }
}
RC.Take = Take;
})(typeof globalThis !== 'undefined' ? globalThis : this);
