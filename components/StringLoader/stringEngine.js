// Page-side controller of the string-art loader.
//
// The drawing itself (stringCore.js) runs in a Web Worker on an OffscreenCanvas
// whenever the browser can, so the animation keeps its frame rate while the
// page hydrates, measures itself and paints underneath — the main thread is
// busy then, and anything drawn there would stutter. Browsers without
// OffscreenCanvas run the same core here, on the main thread.
//
// This side only does what needs the DOM: splitting the logo outline into one
// stretch per thread, reading colours, finding the header logo, forwarding the
// pointer and the page's load state, and writing the few text changes.

import { LOGO } from "./logoPath";
import { SAMPLES, THREADS, createStringCore } from "./stringCore";

// Split the logo outline into one stretch per thread (in logo units).
function buildPortions(count) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  document.body.appendChild(svg);
  let subs = LOGO.d
    .split(/(?=M)/)
    .filter(Boolean)
    .map((d) => {
      const el = document.createElementNS(ns, "path");
      el.setAttribute("d", d);
      svg.appendChild(el);
      return { el, len: el.getTotalLength(), n: 1 };
    });
  // more outlines than threads: keep the longest ones
  if (subs.length > count) subs = subs.sort((a, b) => b.len - a.len).slice(0, count);
  let left = count - subs.length;
  while (left-- > 0) {
    let best = subs[0];
    for (const s of subs) if (s.len / s.n > best.len / best.n) best = s;
    best.n++;
  }
  const portions = [];
  for (const s of subs) {
    for (let j = 0; j < s.n; j++) {
      const a = (s.len * j) / s.n;
      const b = (s.len * (j + 1)) / s.n;
      const pts = [];
      for (let i = 0; i < SAMPLES; i++) {
        const p = s.el.getPointAtLength(a + ((b - a) * i) / (SAMPLES - 1));
        pts.push([p.x, p.y]);
      }
      portions.push({ pts, mx: pts.reduce((v, p) => v + p[0], 0) / SAMPLES });
    }
  }
  svg.remove();
  return portions.slice(0, count);
}

// The header shows logo.png in its own colours, and in dark mode with
// `filter: invert(1) hue-rotate(180deg)` (components/LightsOut/theme.css).
// Bake the same look once, so the landing matches it exactly. The maths is
// the CSS filter spec's own (sRGB), not ctx.filter, which older Safari lacks.
const HUE_180 = [-0.574, 1.43, 0.144, 0.426, 0.43, 0.144, 0.426, 1.43, -0.856];
function bakeLogo(img, dark) {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  if (!dark) return c;
  const data = g.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const m = HUE_180;
  for (let i = 0; i < px.length; i += 4) {
    const r = 255 - px[i];
    const gr = 255 - px[i + 1];
    const b = 255 - px[i + 2];
    px[i] = m[0] * r + m[1] * gr + m[2] * b; // the typed array clamps to 0–255
    px[i + 1] = m[3] * r + m[4] * gr + m[5] * b;
    px[i + 2] = m[6] * r + m[7] * gr + m[8] * b;
  }
  g.putImageData(data, 0, 0);
  return c;
}

// The loader can start before React has hydrated the page, so it never writes
// to React's elements' attributes: its state flags and the few CSS values it
// sets live on <html> (React doesn't check those), and the two changing texts
// carry suppressHydrationWarning.
const html = () => document.documentElement;

export function createStringLoader({ root, canvas, ui, getTarget, reduced, onFinish }) {
  const cs = getComputedStyle(root);
  const v = (n, f) => cs.getPropertyValue(n).trim() || f;
  const colors = {
    paper: v("--sl-paper", "#f3f3f4"),
    ink: v("--sl-ink-rgb", "11,11,12"),
    accent: v("--sl-accent", "#ff4433"),
    grid: v("--sl-grid", "rgba(17,18,20,.13)"),
    shadow: v("--sl-shadow-rgb", "0,0,0"),
  };
  const dark = document.documentElement.dataset.theme === "dark";
  const portions = reduced ? [] : buildPortions(THREADS);
  const logo = { width: LOGO.width, height: LOGO.height, d: LOGO.d };

  const targetRect = () => {
    const el = getTarget?.();
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width && r.height ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
  };
  const size = () => ({ width: root.clientWidth, height: root.clientHeight, dpr: window.devicePixelRatio || 1 });
  // where the star sits (the same maths as the core), so the CSS text sits under it
  const placeText = ({ width: W, height: H }) => {
    const R = Math.max(92, Math.min(200, Math.min(W * 0.3, H * 0.22)));
    html().style.setProperty("--sl-cy", `${H * 0.4}px`);
    html().style.setProperty("--sl-r", `${R}px`);
  };
  placeText(size());

  let dead = false;
  let worker = null;
  let core = null; // main-thread fallback
  let raf = 0;
  let shown = { pct: -1, strung: -1, done: false, quiet: false };

  // ------------------------------------------------------------ text (the only DOM writes)
  const onPainted = () => {
    // the canvas now paints the paper itself; the CSS paper only covered the first frames
    html().setAttribute("data-sl-painted", "");
  };
  const onProgress = ({ pct, p, strung, done, quiet }) => {
    if (pct !== shown.pct) {
      ui.pct.textContent = `${String(pct).padStart(2, "0")}%`;
      html().style.setProperty("--sl-p", p.toFixed(3));
    }
    if (strung !== shown.strung && ui.count && !reduced) {
      ui.count.textContent = `${strung < THREADS ? "Stringing" : "Strung"} · thread ${String(strung).padStart(2, "0")} / ${THREADS}`;
    }
    if (done && !shown.done) html().setAttribute("data-sl-ending", "");
    // the star is strung and holding still: bring the page back underneath now
    if (quiet && !shown.quiet) html().setAttribute("data-sl-reveal", "");
    shown = { pct, strung, done, quiet };
  };
  let finished = false;
  const onFinished = () => {
    if (finished || dead) return;
    finished = true;
    onFinish?.();
  };

  // ------------------------------------------------------------ main-thread fallback
  const runHere = (cnv) => {
    const ctx = cnv.getContext("2d");
    core = createStringCore({ ctx, logo, portions, colors, reduced });
    const s0 = size();
    core.resize(s0.width, s0.height, s0.dpr);
    core.setTarget(targetRect());
    if (isReady()) core.setReady();
    let last = 0, painted = false;
    const gaps = [];
    const frame = (now) => {
      if (dead) return;
      if (last) gaps.push(now - last);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      const s = core.step(dt);
      if (!painted) { painted = true; onPainted(); }
      onProgress({ pct: Math.round(s.p * 100), p: s.p, strung: s.strung, done: s.done, quiet: s.quiet });
      if (s.finished) {
        window.__stringLoaderStats = {
          thread: "main",
          frames: gaps.length,
          over25: gaps.filter((g) => g > 25).length,
          over50: gaps.filter((g) => g > 50).length,
          max: Math.round(Math.max(0, ...gaps)),
        };
        return onFinished();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };

  // ------------------------------------------------------------ messaging
  const send = (msg, transfer) => {
    if (worker) worker.postMessage(msg, transfer || []);
  };
  const setReady = () => (worker ? send({ type: "ready" }) : core?.setReady());

  // ------------------------------------------------------------ load state
  let loaded = document.readyState === "complete";
  let fontsLoaded = !document.fonts;
  const isReady = () => loaded && fontsLoaded;
  const check = () => isReady() && setReady();
  const onLoad = () => { loaded = true; check(); };
  window.addEventListener("load", onLoad, { once: true });
  document.fonts?.ready.then(() => { fontsLoaded = true; check(); });

  // A canvas can only be handed to a worker once: swap in a new one when needed.
  const freshCanvas = () => {
    const fresh = document.createElement("canvas");
    fresh.className = canvas.className;
    fresh.setAttribute("aria-hidden", "true");
    canvas.replaceWith(fresh);
    canvas = fresh;
    return fresh;
  };

  // ------------------------------------------------------------ start
  const canWork = typeof Worker !== "undefined" && typeof canvas.transferControlToOffscreen === "function";
  if (canWork) {
    try {
      const off = canvas.transferControlToOffscreen();
      worker = new Worker(new URL("./stringWorker.js", import.meta.url), { type: "module" });
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === "painted") onPainted();
        else if (m.type === "progress") onProgress(m);
        else if (m.type === "finished") {
          window.__stringLoaderStats = m.stats;
          onFinished();
        }
      };
      worker.onerror = () => {
        // the worker couldn't start: draw on a fresh canvas here instead
        worker?.terminate();
        worker = null;
        if (!dead) runHere(freshCanvas());
      };
      const s0 = size();
      send({ type: "init", canvas: off, logo, portions, colors, reduced, ...s0, target: targetRect(), ready: isReady() }, [off]);
    } catch {
      // e.g. this canvas was already handed to a worker (React dev mounts twice)
      worker?.terminate();
      worker = null;
      runHere(freshCanvas());
    }
  } else {
    runHere(canvas);
  }

  // The real logo image, for the last stretch of the flight into the header.
  const img = new Image();
  img.decoding = "async";
  img.onload = async () => {
    if (dead) return;
    try {
      const baked = bakeLogo(img, dark);
      if (worker) {
        const bitmap = await createImageBitmap(baked);
        if (!dead) send({ type: "logo", bitmap }, [bitmap]);
      } else {
        core?.setLogoImage(baked);
      }
    } catch {
      /* the vector logo lands on its own */
    }
  };
  img.src = LOGO.src;

  // ------------------------------------------------------------ pointer and size
  const onMove = (e) => (worker ? send({ type: "pointer", x: e.clientX, y: e.clientY, on: true }) : core?.setPointer(e.clientX, e.clientY, true));
  const onOut = () => (worker ? send({ type: "pointer", x: -1e4, y: -1e4, on: false }) : core?.setPointer(-1e4, -1e4, false));
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onMove, { passive: true });
  document.addEventListener("pointerleave", onOut);
  window.addEventListener("blur", onOut);

  let firstResize = true;
  const ro = new ResizeObserver(() => {
    if (firstResize) { firstResize = false; return; } // the initial size was sent with init
    const s = size();
    placeText(s);
    if (worker) send({ type: "resize", ...s, target: targetRect() });
    else if (core) { core.resize(s.width, s.height, s.dpr); core.setTarget(targetRect()); }
  });
  ro.observe(root);

  return {
    skip() {
      if (worker) send({ type: "skip" });
      else core?.skip();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      img.onload = null;
      if (worker) {
        worker.postMessage({ type: "stop" });
        worker.terminate();
        worker = null;
      }
      window.removeEventListener("load", onLoad);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      document.removeEventListener("pointerleave", onOut);
      window.removeEventListener("blur", onOut);
    },
  };
}
