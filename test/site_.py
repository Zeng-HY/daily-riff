"""What the browser tests share: the real home server with a progress file of its own, and a meter on everything that goes to the loudspeaker."""
import sys, tempfile, threading
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent)); import serve
def site():
    s = serve.make('127.0.0.1', 0, Path(tempfile.mkdtemp()) / 'progress.json'); threading.Thread(target=s.serve_forever, daemon=True).start(); return s, f'http://127.0.0.1:{s.server_port}/'
EARS = """const f = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...r) { const c = this.context; if (d instanceof AudioDestinationNode && !(c instanceof OfflineAudioContext)) { if (!c.ear) { c.ear = c.createAnalyser(); c.ear.fftSize = 8192; window.meter = () => { const d = new Float32Array(8192); c.ear.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; return Math.sqrt(s / 8192); }; } f.call(this, c.ear); } return f.call(this, d, ...r); }; window.meter = () => 0;"""
