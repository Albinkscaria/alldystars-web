// Drawing core of the string-art loader. It touches no DOM, so the same code
// runs inside a Web Worker on an OffscreenCanvas (normal case: the animation
// keeps its frame rate whatever the page is doing on the main thread) or on
// the main thread as a fallback.
//
// The star is strung thread by thread while the page loads; the visitor's
// pointer plucks the threads; at 100% every thread peels off its pins and
// lands on its own stretch of the alldystars logo, which then flies into the
// header and hands over to the header's own logo image.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const sine = (u) => -(Math.cos(Math.PI * u) - 1) / 2;
const lerp = (a, b, u) => a + (b - a) * u;

export const NT = 10; // pins per half-axis → 4 × (NT − 1) = 36 threads
export const THREADS = 4 * (NT - 1);
export const SAMPLES = 36; // points per thread while it morphs into the logo

// All timings in seconds.
export const T = {
  minLoad: 1.8, // shortest time the stringing takes, even on a warm cache
  maxWait: 8, // never hold the visitor longer than this
  pull: 0.4, // one thread pulled taut
  writeSpan: 0.55, // left→right stagger of the writing
  writeDur: 0.85, // one thread travelling into the logo
  solid: 0.35,
  hold: 0.1,
  // the strung star holds still this long before writing; the page underneath
  // is unhidden at its start, so the GPU's burst of painting it lands on a still frame
  beat: 0.4,
  fly: 0.75,
};

const makeCanvas = (w, h) => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

function buildThreads() {
  const th = [];
  for (let i = 1; i < NT; i++) {
    for (const [sx, sy] of [[1, -1], [-1, 1], [1, 1], [-1, -1]]) {
      th.push({ a: [(sx * i) / NT, 0], b: [0, (sy * (NT - i)) / NT] });
    }
  }
  return th;
}

/**
 * @param {object} o
 * @param {CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D} o.ctx
 * @param {{width:number,height:number,d:string}} o.logo
 * @param {Array<{pts:number[][], mx:number}>} o.portions   one stretch of the logo outline per thread
 * @param {object} o.colors   { paper, ink: "r,g,b", accent, grid, shadow: "r,g,b" }
 * @param {boolean} o.reduced
 */
export function createStringCore({ ctx, logo, portions, colors, reduced }) {
  const canvas = ctx.canvas;
  const logoPath = new Path2D(logo.d);
  const threads = buildThreads();
  const N = threads.length;

  // Pair threads with stretches of the logo, left with left.
  if (!reduced && portions?.length) {
    const tSorted = threads.map((_, i) => i).sort((i, j) => threads[i].a[0] + threads[i].b[0] - (threads[j].a[0] + threads[j].b[0]));
    const pSorted = [...portions].sort((a, b) => a.mx - b.mx);
    tSorted.forEach((ti, k) => (threads[ti].portion = pSorted[k % pSorted.length]));
  }

  const start = new Array(N).fill(null);
  const pl = threads.map(() => ({ d: 0, v: 0, s: 0.5, nx: 0, ny: 0 }));

  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, ls = 1, lx = 0, ly = 0, sc = 1;
  let gridPattern = null;
  let logoRaster = null; // the vector logo drawn once at its big size, reused every frame
  let logoImg = null; // the header's own logo, baked to match its CSS filter
  let targetRect = null; // the header logo's box, in CSS px
  let target = null;

  const ptr = { x: -1e4, y: -1e4, on: false };
  let ready = false;

  let t = 0, p = 0;
  let tDone = null, tQuiet = null, tWrite = null, tSolid = null, tFly = null, finished = false;

  const ink = (a) => `rgba(${colors.ink},${a})`;

  function resize(w, h, ratio) {
    W = w;
    H = h;
    dpr = Math.min(ratio || 1, 2);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    cx = W / 2;
    cy = H * 0.4;
    R = clamp(Math.min(W * 0.3, H * 0.22), 92, 200);
    sc = R / 200;
    ls = Math.min(W - 48, 820, (H * 0.5 * logo.width) / logo.height) / logo.width;
    lx = cx - (logo.width * ls) / 2;
    ly = H * 0.42 - (logo.height * ls) / 2;

    for (const th of threads) {
      th.ax = cx + th.a[0] * R; th.ay = cy + th.a[1] * R;
      th.bx = cx + th.b[0] * R; th.by = cy + th.b[1] * R;
      th.grad = null;
      if (!th.portion) continue;
      const to = th.portion.pts.map(([x, y]) => [lx + x * ls, ly + y * ls]);
      const f = to[0], l = to[to.length - 1];
      const d1 = Math.hypot(th.ax - f[0], th.ay - f[1]) + Math.hypot(th.bx - l[0], th.by - l[1]);
      const d2 = Math.hypot(th.bx - f[0], th.by - f[1]) + Math.hypot(th.ax - l[0], th.ay - l[1]);
      th.to = d1 <= d2 ? to : to.reverse();
      th.stagger = th.portion.mx / logo.width;
    }

    // The dot paper: one dot on a tile, repeated by the GPU (same grid as the CSS paper).
    const step = W < 600 ? 16 : 20;
    const tw = Math.max(1, Math.round(step * dpr));
    const tile = makeCanvas(tw, tw);
    const g = tile.getContext("2d");
    g.fillStyle = colors.grid;
    g.beginPath();
    g.arc(tw / 2, tw / 2, 1.1 * dpr, 0, TAU);
    g.fill();
    gridPattern = ctx.createPattern(tile, "repeat");

    // The big logo, filled once here: filling its 2,300-point outline on every
    // frame of the fade-in and the flight would cost far more than a bitmap.
    const rw = Math.max(1, Math.ceil(logo.width * ls * dpr));
    const rh = Math.max(1, Math.ceil(logo.height * ls * dpr));
    logoRaster = makeCanvas(rw, rh);
    const lg = logoRaster.getContext("2d");
    lg.setTransform(ls * dpr, 0, 0, ls * dpr, 0, 0);
    lg.fillStyle = `rgb(${colors.ink})`;
    lg.fill(logoPath, "evenodd");
    target = null;
    warm();
  }

  // Draw each kind of mark once, nearly invisibly, before the first real frame:
  // the GPU prepares its shaders now instead of stalling a frame mid-animation.
  function warm() {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 0.004;
    const th = threads[0];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = gradFor(th, th.bx, th.by);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(th.ax, th.ay);
    ctx.quadraticCurveTo(cx, cy, th.bx, th.by);
    ctx.stroke();
    ctx.strokeStyle = ink(1);
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy);
    ctx.lineTo(cx, cy + 10);
    ctx.lineTo(cx + 20, cy);
    ctx.stroke();
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, R);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, R, R * 0.9, 0, 0, TAU);
    ctx.fill();
    if (logoRaster) ctx.drawImage(logoRaster, lx, ly, logo.width * ls, logo.height * ls);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // ------------------------------------------------------------ input
  const setPointer = (x, y, on) => { ptr.x = x; ptr.y = y; ptr.on = on; };
  const setReady = () => { ready = true; };
  const setTarget = (rect) => { targetRect = rect; target = null; };
  // the header's logo image: upload it to the GPU now, with an invisible draw,
  // rather than on its first visible frame mid-flight
  let warmImage = false;
  const setLogoImage = (img) => { logoImg = img; warmImage = true; };

  const skip = () => {
    if (tFly !== null && t >= tSolid) return;
    for (let k = 0; k < N; k++) if (start[k] === null) start[k] = t - T.pull;
    p = 1;
    if (tDone === null) tDone = t;
    tSolid = t;
    tWrite = t - T.writeSpan - T.writeDur + 0.2;
    tQuiet = t;
    tFly = tSolid + T.solid + T.hold;
  };

  // Spring for each plucked thread: pushed while the pointer is near, rings when it leaves.
  const pluck = (k, th, dt) => {
    const st = pl[k];
    let goal = 0, near = false;
    if (ptr.on) {
      const dx = th.bx - th.ax, dy = th.by - th.ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
      const s = clamp(((ptr.x - th.ax) * dx + (ptr.y - th.ay) * dy) / L2, 0.08, 0.92);
      const px = th.ax + dx * s, py = th.ay + dy * s;
      const dd = Math.hypot(ptr.x - px, ptr.y - py), RAD = 80 * Math.max(sc, 0.7);
      if (dd < RAD) {
        let nx = -dy / L, ny = dx / L;
        if ((ptr.x - px) * nx + (ptr.y - py) * ny > 0) { nx = -nx; ny = -ny; }
        Object.assign(st, { s, nx, ny });
        goal = (1 - dd / RAD) ** 1.5 * 22 * Math.max(sc, 0.7);
        near = true;
      }
    }
    const K = 900, C = near ? 40 : 6;
    for (let n = 0, h = dt / 4; n < 4; n++) {
      st.v += (-K * (st.d - goal) - C * st.v) * h;
      st.d += st.v * h;
    }
    return st;
  };

  const fitTarget = () => {
    const r = targetRect;
    if (!r || !r.width || !r.height) return null;
    const k = Math.min(r.width / logo.width, r.height / logo.height);
    return { k, x: r.left + (r.width - logo.width * k) / 2, y: r.top + (r.height - logo.height * k) / 2 };
  };

  // A thread's gradient only changes while its free end moves: rebuild it then.
  const gradFor = (th, ex, ey) => {
    const key = `${Math.round(ex * 2)},${Math.round(ey * 2)}`;
    if (th.grad && th.gradKey === key) return th.grad;
    const g = ctx.createLinearGradient(th.ax, th.ay, ex, ey);
    g.addColorStop(0, ink(0.38));
    g.addColorStop(0.5, ink(0.95));
    g.addColorStop(1, ink(0.38));
    th.grad = g;
    th.gradKey = key;
    return g;
  };

  const curves = [];
  const lines = [];

  /** Advance by dt seconds and draw one frame. Returns the state the page shows in text. */
  function step(dt) {
    t += dt;

    // Progress: honest about the real load, but never faster than minLoad.
    const isReady = ready || t > T.maxWait;
    const u = clamp(t / T.minLoad);
    const base = clamp(sine(u) * 0.85 + u * 0.15);
    const goal = isReady ? base : Math.min(base, 0.9) + (t > T.minLoad ? 0.08 * (1 - Math.exp(-(t - T.minLoad) / 2)) : 0);
    p += (goal - p) * Math.min(1, dt * 10);
    if (isReady && p > 0.997) p = 1;
    if (p >= 1 && tDone === null) tDone = t;

    if (reduced) {
      if (tDone !== null && tFly === null) { tSolid = 0; tFly = tDone + 0.35; }
    } else {
      for (let k = 0; k < N; k++) if (start[k] === null && p >= (k / N) * 0.94) start[k] = t;
      if (tWrite === null && p >= 1 && start.every((s) => s !== null)) {
        tQuiet = Math.max(t, Math.max(...start) + T.pull);
        tWrite = tQuiet + T.beat;
        tSolid = tWrite + T.writeSpan + T.writeDur - 0.2;
        tFly = tSolid + T.solid + T.hold;
      }
    }
    if (tFly !== null && t >= tFly && !target) target = fitTarget() || { none: true };

    const fly = tFly === null ? 0 : sine(seg(t, tFly, tFly + T.fly));
    const reveal = tFly === null ? 0 : sine(seg(t, tFly + 0.05, tFly + T.fly + 0.05));
    const NEVER = 1e9; // "not yet" — finite, so the easing maths never produces NaN
    const tW = tWrite ?? NEVER;

    // Paper and dot grid (they fade as the logo flies, and the page shows through).
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (reveal < 1) {
      ctx.globalAlpha = 1 - reveal;
      ctx.fillStyle = colors.paper;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (gridPattern) {
        ctx.fillStyle = gridPattern;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.globalAlpha = 1;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let strung = 0;
    if (!reduced) {
      // Loom: two hairline axes with pins.
      const loomIn = sine(seg(t, 0.05, 0.4));
      const loom = loomIn * (1 - sine(seg(t, tW, tW + 0.35)));
      if (loom > 0) {
        const e = loomIn * R;
        ctx.strokeStyle = ink(0.5 * loom);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - e, cy); ctx.lineTo(cx + e, cy);
        ctx.moveTo(cx, cy - e); ctx.lineTo(cx, cy + e);
        ctx.stroke();
        ctx.fillStyle = ink(loom);
        ctx.beginPath();
        for (let i = -NT; i <= NT; i++) {
          if (!i) continue;
          const s = sine(seg(t, 0.08 + Math.abs(i) * 0.02, 0.25 + Math.abs(i) * 0.02));
          if (s <= 0) continue;
          const r = 1.8 * s;
          const x1 = cx + (i * R) / NT, y2 = cy + (i * R) / NT;
          ctx.moveTo(x1 + r, cy); ctx.arc(x1, cy, r, 0, TAU);
          ctx.moveTo(cx + r, y2); ctx.arc(cx, y2, r, 0, TAU);
        }
        ctx.fill();
      }
      // Soft shade under the star as it fills.
      const sh = sine(seg(t, 0.4, (tDone ?? T.minLoad) + 0.2)) * (1 - sine(seg(t, tW, tW + 0.5)));
      if (sh > 0) {
        const g = ctx.createRadialGradient(cx, cy + 16 * sc, 10, cx, cy + 16 * sc, R * 1.05);
        g.addColorStop(0, `rgba(${colors.shadow},${0.13 * sh})`);
        g.addColorStop(1, `rgba(${colors.shadow},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 16 * sc, R * 1.05, R * 0.9, 0, 0, TAU);
        ctx.fill();
      }

      // Threads: this frame's geometry first…
      const solid = tSolid === null ? 0 : sine(seg(t, tSolid, tSolid + T.solid));
      if (solid < 1) {
        curves.length = 0;
        lines.length = 0;
        for (let k = 0; k < N; k++) {
          if (start[k] === null) continue;
          const th = threads[k];
          const u2 = sine(seg(t, start[k], start[k] + T.pull));
          if (u2 >= 1) strung++;
          const ms = tW + (th.stagger || 0) * T.writeSpan;
          const m = th.to ? sine(seg(t, ms, ms + T.writeDur)) : 0;
          if (m <= 0) {
            const sag = (1 - u2) * 24 * sc * Math.sin(u2 * Math.PI);
            const ex = lerp(th.ax, th.bx, u2), ey = lerp(th.ay, th.by, u2);
            let qx = (th.ax + ex) / 2 + sag * 0.7, qy = (th.ay + ey) / 2 + sag;
            if (u2 >= 1) {
              const st = pluck(k, th, dt);
              if (Math.abs(st.d) > 0.05) {
                qx = lerp(th.ax, th.bx, st.s) + st.nx * st.d * 2;
                qy = lerp(th.ay, th.by, st.s) + st.ny * st.d * 2;
              }
            }
            const w = 1.25 + Math.min(0.8, Math.abs(pl[k].d) * 0.03);
            const fade = tWrite === null ? 1 : 1 - solid;
            curves.push([th.ax, th.ay, qx, qy, ex, ey, gradFor(th, ex, ey), w, u2 < 1, fade]);
          } else {
            // Each point lets go a beat after the one before it: a pen stroke, not a jump.
            const pts = new Array(SAMPLES);
            for (let i = 0; i < SAMPLES; i++) {
              const f = i / (SAMPLES - 1);
              const mi = sine(clamp(m * 1.5 - f * 0.5));
              const [tx, ty] = th.to[i];
              pts[i] = [
                lerp(lerp(th.ax, th.bx, f), tx, mi),
                lerp(lerp(th.ay, th.by, f), ty, mi) - Math.sin(mi * Math.PI) * 18 * sc,
              ];
            }
            lines.push([pts, (0.75 + 0.25 * m) * (1 - solid), (1.25 + 0.5 * m) * Math.max(0.75, ls)]);
          }
        }

        // …then one soft shadow for the threads lying on the star (two batched
        // strokes, no blur). Threads lifting off to write cast none: stroking
        // their long moving shapes twice more halved the frame rate on big screens.
        const fadeAll = 1 - solid;
        const tracePaths = (oy) => {
          ctx.beginPath();
          for (const c of curves) {
            ctx.moveTo(c[0], c[1] + oy);
            ctx.quadraticCurveTo(c[2], c[3] + oy, c[4], c[5] + oy);
          }
        };
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        tracePaths(4);
        ctx.strokeStyle = `rgba(${colors.shadow},${0.06 * fadeAll})`;
        ctx.lineWidth = 6;
        ctx.stroke();
        tracePaths(3);
        ctx.strokeStyle = `rgba(${colors.shadow},${0.1 * fadeAll})`;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // …and the threads themselves.
        for (const c of curves) {
          ctx.beginPath();
          ctx.moveTo(c[0], c[1]);
          ctx.quadraticCurveTo(c[2], c[3], c[4], c[5]);
          ctx.globalAlpha = c[9];
          ctx.strokeStyle = c[6];
          ctx.lineWidth = c[7];
          ctx.stroke();
          ctx.globalAlpha = 1;
          if (c[8]) {
            ctx.fillStyle = colors.accent;
            ctx.beginPath();
            ctx.arc(c[4], c[5], 2.2, 0, TAU);
            ctx.fill();
          }
        }
        // The writing threads in one stroke: their alpha and width differ only
        // slightly at any moment, and one draw call instead of 36 keeps the
        // writing smooth while the GPU also composites the page underneath.
        if (lines.length) {
          let aSum = 0, wSum = 0;
          ctx.beginPath();
          for (const [pts, a, w] of lines) {
            aSum += a;
            wSum += w;
            ctx.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          }
          ctx.lineJoin = "bevel";
          ctx.strokeStyle = ink(aSum / lines.length);
          ctx.lineWidth = wSum / lines.length;
          ctx.stroke();
          ctx.lineJoin = "round";
        }
      }
      drawLogo(solid, fly, reveal);
    } else {
      // Reduced motion: the finished logo, a progress line, then a fade.
      drawLogo(sine(seg(t, 0.05, 0.4)), 0, reveal);
    }

    if (warmImage && logoImg) {
      warmImage = false;
      ctx.save();
      ctx.globalAlpha = 0.002;
      ctx.drawImage(logoImg, 0, 0, 2, 2);
      ctx.restore();
    }

    if (tWrite !== null) strung = N;
    const done = tDone !== null;
    // reduced motion has no writing: the page can come back once it's done
    const quiet = reduced ? done : tQuiet !== null && t >= tQuiet;
    if (tFly !== null && t >= tFly + T.fly + 0.1) finished = true;
    return { p, strung, done, quiet, finished };
  }

  function drawLogo(solid, fly, reveal) {
    if (solid <= 0) return;
    let k = ls, x = lx, y = ly, a = solid, asImage = 0;
    if (target && !target.none && !reduced) {
      k = lerp(ls, target.k, fly);
      x = lerp(lx, target.x, fly);
      y = lerp(ly, target.y, fly);
      // the last stretch of the flight hands over to the header's own image
      if (logoImg) asImage = sine(seg(fly, 0.55, 1));
    } else {
      a *= 1 - reveal;
    }
    if (asImage < 1 && logoRaster) {
      ctx.save();
      ctx.globalAlpha = a * (1 - asImage);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(logoRaster, x, y, logo.width * k, logo.height * k);
      ctx.restore();
    }
    if (asImage > 0) {
      ctx.save();
      ctx.globalAlpha = a * asImage;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(logoImg, x, y, logo.width * k, logo.height * k);
      ctx.restore();
    }
  }

  // what's on screen at time t (for frame-timing checks)
  const phase = () =>
    tFly !== null && t >= tFly ? "fly" : tSolid !== null && t >= tSolid ? "logo" : tWrite !== null && t >= tWrite ? "write" : tQuiet !== null && t >= tQuiet ? "still" : "string";

  return { phase, resize, step, skip, setPointer, setReady, setTarget, setLogoImage, isFinished: () => finished };
}
