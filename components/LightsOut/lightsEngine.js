import { applyTheme, getTheme } from "./themeStore";

/**
 * "Lights out" engine: the pull cord physics, the bulb flicker, the room
 * going dark / light, and the warm beam + dust in dark mode.
 * Framework-free; LightsOut.jsx mounts it once for the whole site.
 *
 * Larger screens get the hanging lamp; on phones the lamp is hidden (CSS) and
 * the header's wall switch asks for a toggle with toggleFrom(point), so the
 * same flicker closes in on the switch instead of the bulb. The beam and dust
 * only exist while the lamp is on screen.
 */

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, u) => a.map((x, i) => Math.round(x + (b[i] - x) * u));

// darkness over time, 0 = lit, 1 = black. Irregular, like a real bulb.
const OFF = [[0, 0], [0.05, 0.9], [0.09, 0.15], [0.15, 0.95], [0.2, 0.35], [0.24, 0.7], [0.3, 0.1], [0.38, 1]];
// light coming back, 0 = dark, 1 = fully lit. A tube light catching.
const ON = [[0, 0], [0.06, 0.8], [0.1, 0.08], [0.17, 0.55], [0.22, 0], [0.3, 0.95], [0.34, 0.4], [0.42, 1]];
const curve = (c, x) => {
  if (x <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (x <= c[i][0]) {
      const a = c[i - 1];
      const b = c[i];
      return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0]));
    }
  }
  return c[c.length - 1][1];
};
const spring = (dt, amp, f, z) => amp * Math.exp(-z * dt) * Math.cos(2 * Math.PI * f * dt);

const DARK_BG = [5, 5, 6];
const LIGHT_BG = [255, 255, 255]; // the site's paper
const BULB_COLD = [58, 46, 40];
const BULB_HOT = [255, 226, 180];
const FIL_COLD = [90, 60, 50];
const FIL_HOT = [255, 140, 60];

export function createLightsOut({ rig, cordEl, bead, bulb, fil, bloom, overlay, beam, options = {} }) {
  const opts = { rest: 112, maxPull: 96, threshold: 34, beam: 0.8, sound: false, onChange: null, ...options };
  const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const bctx = beam.getContext("2d");

  let L = opts.rest; // current cord length
  let sway = 0; // degrees
  let heat = getTheme() === "dark" ? 0.12 : 1; // filament temperature
  let springFrom = null; // { t0, dL, dA }
  let transition = null; // { t0, to, at, applied }
  let cooling = null; // t0 of the ember cooling
  let raf = 0;
  let beamRaf = 0;
  let lastBeam = 0;
  let destroyed = false;
  let audio = null;

  // the lamp is hidden on phones (the header switch stands in for it)
  const lampShown = () => getComputedStyle(rig).display !== "none";

  // ---------- drawing helpers ----------
  const drawCord = () => {
    cordEl.style.setProperty("--lo-len", `${L.toFixed(1)}px`);
    cordEl.style.setProperty("--lo-sway", `${sway.toFixed(2)}deg`);
  };
  const drawBulb = (lightForBloom) => {
    bulb.setAttribute("fill", `rgb(${mix(BULB_COLD, BULB_HOT, heat)})`);
    fil.setAttribute("stroke", `rgb(${mix(FIL_COLD, FIL_HOT, Math.min(1, heat * 1.3))})`);
    bloom.setAttribute("opacity", (lightForBloom ?? heat * 0.5).toFixed(3));
  };
  const bulbPoint = () => {
    const r = bulb.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  // The veil's gradient is painted once per switch; each frame only changes its
  // opacity, which the compositor handles without repainting the screen.
  let veil = "";
  const paintOverlay = (amount, rgb, at) => {
    if (amount <= 0.001) {
      overlay.style.opacity = "0";
      return;
    }
    const c = rgb.join(",");
    // darker / denser towards the corners, so it closes in on the light
    const bg = `radial-gradient(130vmax 110vmax at ${Math.round(at.x)}px ${Math.round(at.y)}px, rgba(${c},0.8) 0, rgb(${c}) 55%)`;
    if (bg !== veil) {
      veil = bg;
      overlay.style.background = bg;
    }
    overlay.style.opacity = amount.toFixed(3);
  };

  // ---------- sound (optional, synthesised: no asset to load) ----------
  const click = () => {
    if (!opts.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const len = Math.floor(audio.sampleRate * 0.035);
      const buf = audio.createBuffer(1, len, audio.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
      const src = audio.createBufferSource();
      const hp = audio.createBiquadFilter();
      const g = audio.createGain();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      g.gain.value = 0.35;
      src.buffer = buf;
      src.connect(hp).connect(g).connect(audio.destination);
      src.start();
    } catch {
      /* audio is a nicety */
    }
  };

  // ---------- main loop (only runs while something is moving) ----------
  const tick = (now) => {
    raf = 0;
    if (destroyed) return;
    let busy = false;

    if (springFrom) {
      const dt = (now - springFrom.t0) / 1000;
      L = opts.rest + spring(dt, springFrom.dL, 3.1, 4.2);
      sway = spring(dt, springFrom.dA, 1.1, 1.6);
      if (dt > 2.4) {
        springFrom = null;
        L = opts.rest;
        sway = 0;
      } else busy = true;
      drawCord();
    }

    if (transition) {
      const t = (now - transition.t0) / 1000;
      const at = transition.at;
      if (transition.to === "dark") {
        if (t < 0.42) {
          const dark = curve(OFF, t);
          heat = 1 - dark;
          paintOverlay(dark, DARK_BG, at);
          drawBulb(heat * 0.35);
        } else {
          if (!transition.applied) {
            applyTheme("dark");
            transition.applied = true;
            cooling = now;
            startBeam();
            opts.onChange?.("dark");
          }
          paintOverlay(1 - io(clamp((t - 0.62) / 0.78)), DARK_BG, at);
          if (t > 1.45) {
            transition = null;
            paintOverlay(0, DARK_BG, at);
          }
        }
      } else {
        if (t < 0.46) {
          const lit = curve(ON, t);
          heat = Math.max(heat, lit);
          paintOverlay(lit, LIGHT_BG, at);
          drawBulb(lit * 0.35);
        } else {
          if (!transition.applied) {
            applyTheme("light");
            transition.applied = true;
            heat = 1;
            cooling = null;
            stopBeam();
            opts.onChange?.("light");
          }
          paintOverlay(1 - io(clamp((t - 0.46) / 0.64)), LIGHT_BG, at);
          drawBulb(0.35);
          if (t > 1.15) {
            transition = null;
            paintOverlay(0, LIGHT_BG, at);
          }
        }
      }
      if (transition) busy = true;
    }

    if (cooling && !transition) {
      const dt = (now - cooling) / 1000;
      heat = Math.max(0.12, 0.9 * Math.exp(-dt * 1.6));
      drawBulb();
      if (heat <= 0.121) cooling = null;
      else busy = true;
    }

    if (busy) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (!raf && !destroyed) raf = requestAnimationFrame(tick);
  };

  // ---------- the switch ----------
  // `at`: where the flicker closes in (the bulb, or the header switch on phones)
  const toggle = (at) => {
    if (transition) return;
    const to = getTheme() === "dark" ? "light" : "dark";
    if (reducedMq.matches) {
      applyTheme(to);
      heat = to === "dark" ? 0.12 : 1;
      drawBulb(to === "dark" ? heat * 0.5 : 0.35);
      to === "dark" ? startBeam() : stopBeam();
      opts.onChange?.(to);
      return;
    }
    transition = { t0: performance.now(), to, at: at || bulbPoint(), applied: false };
    wake();
  };

  const release = (fire) => {
    springFrom = { t0: performance.now(), dL: (L - opts.rest) * -0.55, dA: (Math.random() < 0.5 ? -1 : 1) * 8 };
    if (fire) {
      click();
      toggle();
    }
    wake();
  };

  // ---------- pointer / keyboard ----------
  let drag = null;
  const onDown = (e) => {
    if (e.button != null && e.button !== 0) return;
    bead.setPointerCapture?.(e.pointerId);
    drag = { y: e.clientY, moved: 0 };
    springFrom = null;
    sway = 0;
    e.preventDefault();
  };
  const onMove = (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.abs(dy));
    const d = Math.max(0, dy);
    L = opts.rest + (d < opts.maxPull ? d : opts.maxPull + (d - opts.maxPull) * 0.18);
    drawCord();
  };
  const onUp = () => {
    if (!drag) return;
    const pulled = L - opts.rest;
    const moved = drag.moved;
    drag = null;
    if (moved < 6) autoPull();
    else release(pulled > opts.threshold);
  };
  // a click / tap / Enter acts like a quick tug
  const autoPull = () => {
    if (transition) return;
    if (reducedMq.matches) {
      toggle();
      return;
    }
    const t0 = performance.now();
    const from = L;
    const to = opts.rest + opts.maxPull * 0.85;
    springFrom = null;
    const step = (now) => {
      const u = clamp((now - t0) / 220);
      L = from + (to - from) * io(u);
      drawCord();
      if (u < 1) requestAnimationFrame(step);
      else release(true);
    };
    requestAnimationFrame(step);
  };
  const onKey = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      autoPull();
    }
  };

  bead.addEventListener("pointerdown", onDown);
  bead.addEventListener("pointermove", onMove);
  bead.addEventListener("pointerup", onUp);
  bead.addEventListener("pointercancel", onUp);
  bead.addEventListener("keydown", onKey);

  // ---------- beam + dust (dark mode, lamp on screen) ----------
  let W = 0;
  let H = 0;
  let dpr = 1;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const dust = Array.from({ length: 80 }, () => ({ x: rnd(), y: rnd(), s: 0.4 + rnd() * 1.3, v: 0.2 + rnd() * 0.6, ph: rnd() * 6.28 }));
  let beamLevel = 0;
  let beamOn = 0; // when the beam started fading in
  const drawBeam = (now, level) => {
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, W, H);
    if (level <= 0 || opts.beam <= 0) return;
    const a = level * opts.beam;
    const { x: ox, y: oy } = bulbPoint();
    const spread = Math.min(W * 0.32, 340);
    const top = 34;
    const g = bctx.createLinearGradient(0, oy, 0, H);
    g.addColorStop(0, `rgba(255,196,130,${0.2 * a})`);
    g.addColorStop(0.6, `rgba(255,180,110,${0.065 * a})`);
    g.addColorStop(1, "rgba(255,170,100,0)");
    bctx.fillStyle = g;
    bctx.beginPath();
    bctx.moveTo(ox - top, oy);
    bctx.lineTo(ox + top, oy);
    bctx.lineTo(ox + spread, H);
    bctx.lineTo(ox - spread, H);
    bctx.closePath();
    bctx.fill();
    if (!reducedMq.matches) {
      const t = now / 1000;
      const span = Math.max(1, H - oy);
      for (const d of dust) {
        const yy = oy + ((d.y * span + t * d.v * 22) % span);
        const w = top + ((yy - oy) / span) * (spread - top);
        const xx = ox + (d.x - 0.5) * 2 * w * 0.9 + Math.sin(t * 0.6 + d.ph) * 10;
        bctx.fillStyle = `rgba(255,225,190,${(0.32 * a * (0.4 + 0.6 * Math.sin(t * 1.7 + d.ph) ** 2)).toFixed(3)})`;
        bctx.beginPath();
        bctx.arc(xx, yy, d.s, 0, 6.283);
        bctx.fill();
      }
    }
  };
  const beamLoop = (now) => {
    beamRaf = 0;
    if (destroyed || getTheme() !== "dark" || !lampShown()) return;
    beamLevel = clamp((now - beamOn) / 1200);
    // ~30fps is plenty for drifting dust
    if (now - lastBeam > 33) {
      lastBeam = now;
      drawBeam(now, beamLevel);
    }
    if (document.hidden) return;
    if (reducedMq.matches && beamLevel >= 1) return; // static beam, no dust loop
    beamRaf = requestAnimationFrame(beamLoop);
  };
  function startBeam(instant = false) {
    if (!lampShown()) return;
    beamOn = instant ? performance.now() - 2000 : performance.now() + 300;
    if (!beamRaf) beamRaf = requestAnimationFrame(beamLoop);
  }
  function stopBeam() {
    if (beamRaf) cancelAnimationFrame(beamRaf);
    beamRaf = 0;
    beamLevel = 0;
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, beam.width, beam.height);
  }
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    beam.width = Math.round(W * dpr);
    beam.height = Math.round(H * dpr);
    // crossing between the lamp (larger screens) and the switch (phones)
    if (getTheme() === "dark" && lampShown()) startBeam(true);
    else stopBeam();
  };
  const onVisibility = () => {
    if (!document.hidden && getTheme() === "dark" && lampShown() && !beamRaf) beamRaf = requestAnimationFrame(beamLoop);
  };

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  resize();
  drawCord();
  drawBulb(getTheme() === "dark" ? heat * 0.5 : 0.35);

  return {
    toggle: autoPull,
    /** Toggle from somewhere other than the lamp (the phone switch): the flicker closes in on `point` */
    toggleFrom(point) {
      click();
      toggle(point);
    },
    /** Call when the theme changed from outside (system setting) */
    sync() {
      const dark = getTheme() === "dark";
      heat = dark ? 0.12 : 1;
      drawBulb(dark ? heat * 0.5 : 0.35);
      dark ? startBeam(true) : stopBeam();
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      stopBeam();
      bead.removeEventListener("pointerdown", onDown);
      bead.removeEventListener("pointermove", onMove);
      bead.removeEventListener("pointerup", onUp);
      bead.removeEventListener("pointercancel", onUp);
      bead.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      audio?.close?.();
    },
  };
}
