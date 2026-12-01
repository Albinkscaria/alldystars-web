// Runs the loader's drawing off the main thread, on an OffscreenCanvas, so the
// animation keeps its frame rate while the page hydrates, measures itself and
// paints underneath. It reports progress to the page only when it changes.

import { createStringCore } from "./stringCore";

let core = null;
let last = 0;
let sent = { pct: -1, strung: -1, done: false, quiet: false };
let painted = false;
let stopped = false;
// frame timing, reported when it finishes (window.__stringLoaderStats, for checks)
const gaps = [];

const raf =
  typeof self.requestAnimationFrame === "function"
    ? (fn) => self.requestAnimationFrame(fn)
    : (fn) => setTimeout(() => fn(performance.now()), 16);

function frame(now) {
  if (stopped || !core) return;
  if (last) gaps.push([now - last, core.phase()]);
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
  last = now;
  const s = core.step(dt);

  if (!painted) {
    painted = true;
    self.postMessage({ type: "painted" });
  }
  const pct = Math.round(s.p * 100);
  if (pct !== sent.pct || s.strung !== sent.strung || s.done !== sent.done || s.quiet !== sent.quiet) {
    sent = { pct, strung: s.strung, done: s.done, quiet: s.quiet };
    self.postMessage({ type: "progress", pct, p: s.p, strung: s.strung, done: s.done, quiet: s.quiet });
  }
  if (s.finished) {
    stopped = true;
    self.postMessage({
      type: "finished",
      stats: {
        thread: "worker",
        frames: gaps.length,
        over25: gaps.filter(([g]) => g > 25).length,
        // slow frames per phase of the animation: "phase: count >25ms / slowest ms"
        phases: gaps.reduce((o, [g, ph]) => {
          const e = (o[ph] = o[ph] || [0, 0]);
          if (g > 25) e[0]++;
          e[1] = Math.max(e[1], Math.round(g));
          return o;
        }, {}),
      },
    });
    return;
  }
  raf(frame);
}

self.onmessage = (e) => {
  const m = e.data;
  switch (m.type) {
    case "init": {
      const ctx = m.canvas.getContext("2d");
      core = createStringCore({ ctx, logo: m.logo, portions: m.portions, colors: m.colors, reduced: m.reduced });
      core.resize(m.width, m.height, m.dpr);
      if (m.target) core.setTarget(m.target);
      if (m.ready) core.setReady();
      raf(frame);
      break;
    }
    case "resize":
      core?.resize(m.width, m.height, m.dpr);
      if (m.target !== undefined) core?.setTarget(m.target);
      break;
    case "pointer":
      core?.setPointer(m.x, m.y, m.on);
      break;
    case "ready":
      core?.setReady();
      break;
    case "target":
      core?.setTarget(m.target);
      break;
    case "logo":
      core?.setLogoImage(m.bitmap);
      break;
    case "skip":
      core?.skip();
      break;
    case "stop":
      stopped = true;
      break;
  }
};
