"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PROJECTS } from "@/components/ProjectsArchive/projects";
import "./page-flow.css";

/**
 * Page flow: scroll past the end of a page and you pull the next page up.
 *
 *  1. pull   – at the very bottom, further scrolling (wheel, trackpad, touch,
 *              arrow / space keys) slides a sheet of the next page up from the
 *              bottom edge, following the gesture. Pause and it slides back.
 *  2. cover  – pulled far enough, the sheet glides up to fill the screen. The
 *              next page starts loading halfway up.
 *  3. nav    – sheet up; waiting for the new page to paint (often already has).
 *  4. reveal – the sheet fades away, leaving the new page at its top.
 *
 * The slide and the fade are Web Animations of transform / opacity, which the
 * browser runs on its compositor: smooth even while a page is busy loading.
 * Mounted once in app/layout.jsx so it survives the route change.
 */

const PAGES = ["/", "/projects", "/services", "/about", "/contact"];

function nextFor(pathname) {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  const i = PAGES.indexOf(path);
  if (i >= 0) return PAGES[(i + 1) % PAGES.length];
  const m = path.match(/^\/projects\/([^/]+)$/);
  if (m) {
    const live = PROJECTS.filter((p) => p.status === "live" && p.href);
    const j = live.findIndex((p) => p.id === m[1]);
    if (j < 0) return null;
    return live[j + 1]?.href ?? "/services"; // last case study flows on to Services
  }
  return null; // 404s and anything unknown: no flow
}

// ---- timing / feel ----
const PULL_PX = 380; // wheel distance (px) past the end that triggers the flow
const GESTURE_GAP = 220; // ms of silence that ends a wheel gesture (and trackpad momentum)
const DRAIN_AFTER = 650; // ms without input before the sheet slides back (slow wheel notches still add up)
const PULL_RISE = 0.24; // how far up the screen a full pull brings the sheet
const COVER_MS = 420;
const REVEAL_MS = 300;
const NAV_AT = 0.45; // share of the slide after which the next page starts loading (the sheet hides ~95% by then)

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function atPageEnd() {
  const doc = document.documentElement;
  return window.scrollY + window.innerHeight >= doc.scrollHeight - 4;
}

// a wheel / touch over a box that can itself scroll further down belongs to that box
function innerCanScroll(target) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      if (el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
    el = el.parentElement;
  }
  return false;
}

function isEditable(el) {
  if (!(el instanceof Element)) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName);
}

export default function PageFlow() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const next = useMemo(() => nextFor(pathname), [pathname]);
  const [atEnd, setAtEnd] = useState(false);

  const rootRef = useRef(null);
  const sheetRef = useRef(null);
  const nextRef = useRef(next);
  nextRef.current = next;
  const routerRef = useRef(router);
  routerRef.current = router;

  const S = useRef({
    phase: "idle", // idle | pull | cover | nav | reveal
    intent: 0,
    target: 0,
    lastInput: 0,
    lastWheel: 0,
    gestureFromEnd: false,
    touching: false,
    touchY: 0,
    touchFromEnd: false,
    arrived: false,
    covered: false,
    revealing: false,
    lastScroll: 0,
    timers: [],
    last: 0,
    raf: 0,
    href: null,
  });

  const setPhase = (phase) => {
    S.current.phase = phase;
    if (rootRef.current) rootRef.current.dataset.phase = phase;
  };

  // place the sheet: y = distance of its top edge from the top of the screen
  const place = (y, radius, opacity = 1) => {
    const el = sheetRef.current;
    if (!el) return;
    el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    el.style.borderRadius = `${radius.toFixed(1)}px ${radius.toFixed(1)}px 0 0`;
    el.style.opacity = opacity.toFixed(3);
    el.style.visibility = y < window.innerHeight - 0.5 ? "visible" : "hidden";
  };

  // ---------- the loop ----------
  const tick = useCallback((now) => {
    const s = S.current;
    s.raf = 0;
    const dt = s.last ? Math.min(100, now - s.last) : 16;
    s.last = now;
    const H = window.innerHeight;
    const R = Math.min(32, window.innerWidth * 0.06); // corner radius of the rising sheet
    let keep = true;

    if (s.phase === "idle" || s.phase === "pull") {
      // let go: the sheet slides back
      if (!s.touching && now - s.lastInput > DRAIN_AFTER) {
        s.target *= Math.pow(0.86, dt / 16);
        if (s.target < 0.003) s.target = 0;
      }
      s.intent += (s.target - s.intent) * clamp((dt / 16) * 0.32);
      if (s.target === 0 && s.intent < 0.002) s.intent = 0;

      place(H - s.intent * H * PULL_RISE, R);
      setPhase(s.intent > 0.002 ? "pull" : "idle");

      if (s.target >= 1) startCover();
      else keep = s.intent > 0 || s.target > 0;
    }

    // the slide, load and fade run as browser animations (see startCover)
    if (s.phase !== "idle" && s.phase !== "pull") keep = false;

    if (keep) s.raf = requestAnimationFrame(tick);
    else s.last = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wake = useCallback(() => {
    const s = S.current;
    if (!s.raf) s.raf = requestAnimationFrame(tick);
  }, [tick]);

  /* The slide up and the fade out are Web Animations of transform / opacity,
     which the browser runs on its compositor: they stay smooth even while the
     next page is busy loading. The page starts loading halfway up the slide,
     and the sheet fades as soon as the new page has painted underneath. */
  function startCover() {
    const s = S.current;
    const href = nextRef.current;
    const el = sheetRef.current;
    if (!href || !el) return;
    const H = window.innerHeight;
    const R = Math.min(32, window.innerWidth * 0.06);
    const fromY = H - s.intent * H * PULL_RISE;
    s.href = href;
    s.arrived = false;
    s.covered = false;
    s.revealing = false;
    setPhase("cover");
    el.style.visibility = "visible";
    el.style.opacity = "1";
    el.getAnimations().forEach((a) => a.cancel());
    const slide = el.animate(
      [
        { transform: `translate3d(0, ${fromY}px, 0)`, borderRadius: `${R}px ${R}px 0 0` },
        { transform: "translate3d(0, 0, 0)", borderRadius: "0px 0px 0 0" },
      ],
      { duration: COVER_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    s.timers.push(window.setTimeout(() => navigate(href), COVER_MS * NAV_AT));
    slide.finished
      .then(() => {
        if (S.current.href !== href) return;
        S.current.covered = true;
        S.current.coveredAt = performance.now();
        setPhase("nav");
        maybeReveal();
      })
      .catch(() => {});
    // never leave the sheet up: reveal anyway if the page is very slow to arrive
    s.timers.push(
      window.setTimeout(() => {
        S.current.arrived = true;
        S.current.covered = true;
        S.current.coveredAt = 0;
        maybeReveal();
      }, 6000)
    );
  }

  function navigate(href) {
    if (href === "/") {
      // arriving by flow: don't replay the first-visit preloader
      try {
        sessionStorage.setItem("adly-preloaded", "1");
      } catch {
        /* storage blocked: the preloader simply plays */
      }
    }
    routerRef.current.push(href);
  }

  // Reveal once the new page is in, the sheet is up, and the gesture that
  // started all this has stopped (a trackpad glide or finger fling would
  // otherwise carry on scrolling the new page). Then open it at its top.
  function maybeReveal() {
    const s = S.current;
    if (!s.arrived || !s.covered || s.revealing) return;
    const now = performance.now();
    const quiet = !s.touching && now - s.lastWheel > GESTURE_GAP && now - s.lastScroll > 120;
    if (!quiet && now - s.coveredAt < 2500) {
      s.timers.push(window.setTimeout(maybeReveal, 60));
      return;
    }
    s.revealing = true;
    // two frames: let the new page paint underneath first
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = sheetRef.current;
        if (!el) return;
        const html = document.documentElement;
        const prev = html.style.scrollBehavior;
        html.style.scrollBehavior = "auto";
        window.scrollTo(0, 0);
        html.style.scrollBehavior = prev;
        setPhase("reveal");
        const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: REVEAL_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" });
        fade.finished.then(finish).catch(() => {});
      })
    );
  }

  function finish() {
    const s = S.current;
    s.timers.forEach((t) => window.clearTimeout(t));
    s.timers = [];
    s.intent = 0;
    s.target = 0;
    s.href = null;
    s.revealing = false;
    const el = sheetRef.current;
    if (el) el.getAnimations().forEach((a) => a.cancel());
    place(window.innerHeight, Math.min(32, window.innerWidth * 0.06), 1);
    setPhase("idle");
  }

  const go = useCallback(() => {
    const s = S.current;
    const href = nextRef.current;
    if (!href || (s.phase !== "idle" && s.phase !== "pull")) return;
    if (reducedMotion()) {
      s.intent = s.target = 0;
      routerRef.current.push(href);
      return;
    }
    startCover();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wake]);

  const addIntent = useCallback(
    (amount) => {
      const s = S.current;
      if (s.phase !== "idle" && s.phase !== "pull") return;
      if (!nextRef.current) return;
      s.target = clamp(s.target + amount, 0, 1);
      s.lastInput = performance.now();
      if (s.target >= 1 && reducedMotion()) {
        go();
        return;
      }
      wake();
    },
    [go, wake]
  );

  // ---------- input ----------
  useEffect(() => {
    const s = S.current;

    const onScroll = () => {
      s.lastScroll = performance.now();
      const end = atPageEnd();
      setAtEnd(end);
      if (!end && (s.phase === "idle" || s.phase === "pull") && s.target > 0) {
        s.target = 0;
        wake();
      }
    };

    const onWheel = (e) => {
      const now = performance.now();
      if (s.phase !== "idle" && s.phase !== "pull") {
        s.lastWheel = now; // still part of the gesture that started the flow
        return;
      }
      if (e.ctrlKey || e.defaultPrevented) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      const dy = e.deltaY * unit;
      // a new gesture only counts if it starts at the end: momentum that carried
      // the page to the bottom never tips over into the next page by itself
      if (now - s.lastWheel > GESTURE_GAP) s.gestureFromEnd = atPageEnd();
      s.lastWheel = now;
      if (dy > 0) {
        if (!s.gestureFromEnd || !atPageEnd() || innerCanScroll(e.target)) return;
        addIntent(Math.min(dy, 140) / PULL_PX);
      } else if (dy < 0 && s.target > 0) {
        s.target = clamp(s.target + dy / 260);
        s.lastInput = now;
        wake();
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      s.touching = true;
      s.touchY = e.touches[0].clientY;
      s.touchFromEnd = atPageEnd() && !innerCanScroll(e.target);
    };
    const onTouchMove = (e) => {
      if (!s.touching || !s.touchFromEnd || e.touches.length !== 1) return;
      if (s.phase !== "idle" && s.phase !== "pull") return;
      if (!atPageEnd() || !nextRef.current) return;
      const pull = s.touchY - e.touches[0].clientY;
      s.target = clamp(pull / (window.innerHeight * 0.2));
      s.lastInput = performance.now();
      if (s.target >= 1) {
        go();
        return;
      }
      wake();
    };
    const onTouchEnd = () => {
      s.touching = false;
      s.lastInput = performance.now();
      wake();
    };

    const busy = () => s.phase === "cover" || s.phase === "nav" || s.phase === "reveal";
    const onKey = (e) => {
      if (busy()) {
        if (/^(ArrowDown|ArrowUp|PageDown|PageUp|Home|End| )$/.test(e.key)) e.preventDefault();
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey || isEditable(e.target)) return;
      if (!/^(ArrowDown|PageDown| )$/.test(e.key) || e.shiftKey) return;
      if (!atPageEnd()) return;
      addIntent(e.key === "ArrowDown" ? 0.3 : 0.45);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    // pages grow after load (images, pinned spacers): re-check the end
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onScroll) : null;
    ro?.observe(document.body);

    // while the sheet is up, it swallows wheel scrolling (non-passive only on
    // the overlay, so normal page scrolling never waits on it)
    const root = rootRef.current;
    const block = (e) => {
      if (busy()) {
        s.lastWheel = performance.now();
        e.preventDefault();
      }
    };
    root?.addEventListener("wheel", block, { passive: false });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("keydown", onKey);
      ro?.disconnect();
      root?.removeEventListener("wheel", block);
      if (s.raf) cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [addIntent, go, wake]);

  // ---------- route changes ----------
  useEffect(() => {
    const s = S.current;
    if ((s.phase === "cover" || s.phase === "nav") && s.href) {
      s.arrived = true;
      // start the new page at its top, instantly (the site scrolls smoothly)
      const html = document.documentElement;
      const prev = html.style.scrollBehavior;
      html.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      html.style.scrollBehavior = prev;
      maybeReveal();
    } else if (s.phase === "idle" || s.phase === "pull") {
      s.target = 0;
      wake();
    }
    setAtEnd(false);
    const id = requestAnimationFrame(() => setAtEnd(atPageEnd()));
    return () => cancelAnimationFrame(id);
  }, [pathname, wake]);

  // reached the end: warm the next page so the switch is instant
  useEffect(() => {
    if (atEnd && next) routerRef.current.prefetch?.(next);
  }, [atEnd, next]);

  return (
    <div className="pf" ref={rootRef} data-phase="idle" data-end={atEnd && next ? "true" : "false"}>
      <div className="pf-sheet" ref={sheetRef} aria-hidden="true">
        <span className="pf-sheet__grip" />
      </div>

      {next && (
        <button type="button" className="pf-hint" onClick={go} tabIndex={atEnd ? 0 : -1} aria-hidden={!atEnd} aria-label="Go to the next page">
          Keep scrolling <i aria-hidden="true">↓</i>
        </button>
      )}
    </div>
  );
}
