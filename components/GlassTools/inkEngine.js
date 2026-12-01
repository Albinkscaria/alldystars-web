// The red ink inside the glass: one drop on a spring, with four droplets
// that each chase the one ahead of them. A goo filter merges them, so when the
// drop moves it stretches into a liquid trail and the droplets catch up.
//
// With reduced motion there is no loop at all: the ink is drawn once where it
// belongs and jumps when the tool changes.

const STIFF = [70, 38, 24, 15, 9]; // drop, then each droplet
const RADII = [62, 46, 30, 20, 13]; // at a 150px-tall bar
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createInk({ circles, highlight, reduced }) {
  const blobs = RADII.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  let target = { x: 0, y: 0 };
  let scale = 1; // bar height / 150
  let grow = reduced ? 1 : 0; // the drop swells in on entrance
  let growing = false;
  const spec = { x: 0, goal: 0, ptr: null };
  let raf = 0;
  let last = 0;
  let t = 0;
  let running = false;
  let placed = false;

  const step = (dt) => {
    // integrate in small sub-steps so long frames stay stable
    const n = Math.ceil(dt / (1 / 120));
    const h = dt / n;
    for (let s = 0; s < n; s++) {
      let px = target.x;
      let py = target.y;
      blobs.forEach((b, i) => {
        const K = STIFF[i];
        const C = i === 0 ? 13 : 7 + i;
        b.vx += (-K * (b.x - px) - C * b.vx) * h;
        b.vy += (-K * (b.y - py) - C * b.vy) * h;
        b.x += b.vx * h;
        b.y += b.vy * h;
        px = b.x;
        py = b.y;
      });
    }
  };

  const jumpAll = () => blobs.forEach((b) => Object.assign(b, { x: target.x, y: target.y, vx: 0, vy: 0 }));

  const draw = () => {
    const pulse = reduced ? 1 : 1 + Math.sin(t * 1.8) * 0.04;
    blobs.forEach((b, i) => {
      const c = circles[i];
      if (!c) return;
      c.setAttribute("cx", b.x.toFixed(1));
      c.setAttribute("cy", b.y.toFixed(1));
      c.setAttribute("r", (RADII[i] * scale * grow * (i === 0 ? pulse : 1)).toFixed(1));
    });
    if (highlight) {
      const goal = spec.ptr ?? spec.goal;
      spec.x += (goal - spec.x) * (reduced ? 1 : 0.14);
      highlight.style.transform = `translate3d(${spec.x.toFixed(1)}px,0,0)`;
    }
  };

  const frame = (now) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    t += dt;
    if (growing && grow < 1) grow = Math.min(1, grow + dt / 0.7);
    step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  };

  return {
    /** Move the drop to a point in track coordinates. */
    moveTo(x, y, jump = false) {
      target = { x, y };
      spec.goal = x;
      if (!placed || jump || reduced) {
        jumpAll();
        spec.x = x;
        placed = true;
        draw();
      }
    },
    setScale(s) {
      scale = clamp(s, 0.6, 1.4);
      if (reduced) draw();
    },
    /** Pointer x in track coordinates, or null when the pointer leaves. */
    pointer(x) {
      spec.ptr = x;
      if (reduced) draw();
    },
    reveal() {
      growing = true;
      if (reduced) draw();
    },
    start() {
      if (running || reduced) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
