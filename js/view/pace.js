// How many pixels the machine can draw in time. The picture keeps its buffers and only fills a smaller corner of them, which costs
// nothing to change; the last pass spreads that corner over the window again and sharpens it a little.

/** Wanted: 60 pictures a second. */
const TIME = 1000 / 60;

export class Pace {
  constructor() { this.lo = 0.5; this.reset(); }
  /** Starts again from the full size, after the player has changed the window or the setting. */
  reset(k = 1) { this.k = k; this.gpu = 0; this.list = []; this.sum = 0; this.rest = 0; this.need = 3; this.tried = null; this.stuck = 0; }
  /** What the graphics card itself needed for one picture, in milliseconds, where the browser tells. */
  drawn(ms) { if (ms > 0 && ms < 400) this.gpu = this.gpu ? this.gpu + (ms - this.gpu) * 0.35 : ms; }
  /** One more picture, `ms` after the last one. Gives back how much of each side to draw, `lo` to 1. */
  step(ms) {
    if (ms > 250) return this.k; /* the tab was away */ this.list.push(ms); this.sum += ms; if (this.sum < 400 || this.list.length < 8) return this.k;
    const L = this.list.sort((a, b) => a - b).slice(0, Math.ceil(this.list.length * 0.8)), real = L.reduce((a, b) => a + b, 0) / L.length, s = this.sum / 1000, g = this.gpu, old = this.k; this.list = []; this.sum = 0; this.stuck -= s;
    // did fewer pixels help at all? If not, something else holds the game up, and the player may as well have the sharp picture
    if (this.tried && !g) { const t = this.tried; this.tried = null; if (real > t.real * 0.96) { this.k = t.k; this.stuck = 20; return this.k; } }
    if (real > TIME * 1.1 && this.k > this.lo && (g ? g > TIME * 0.66 : this.stuck <= 0)) {
      if (!g) this.tried = { k: old, real }; if (this.rest < 6 && this.up) this.need = Math.min(60, this.need * 2); this.up = false; /* it was too much, so wait longer before the next try */
      this.k = Math.max(this.lo, old * Math.min(0.96, Math.max(0.72, Math.sqrt((TIME * 0.78) / (g || real * 0.95))))); this.rest = 0;
    } else if (this.k < 1 && real < TIME * 1.06 && (!g || g < TIME * 0.6)) { this.rest += s; if (this.rest > this.need) { this.k = Math.min(1, old * 1.06); this.rest = 0; this.up = true; } }
    if (this.k !== old) this.gpu *= (this.k / old) ** 2; return this.k;
  }
}

/** Asks the graphics card how long it takes, now and then, without waiting for the answer. Not every browser allows it. */
export class Stopwatch {
  constructor(gl) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.q = null; this.on = false; this.n = 0; }
  begin() { if (!this.ext || this.q || this.n++ % 5) return; const { gl, ext } = this; this.q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.q); this.on = true; }
  end() { if (this.on) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.on = false; } }
  /** Milliseconds, once the answer is there; else 0. */
  read() { const { gl, ext, q } = this; if (!q || this.on || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return 0; const ms = gl.getParameter(ext.GPU_DISJOINT_EXT) ? 0 : gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); this.q = null; return ms; }
}
