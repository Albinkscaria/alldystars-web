"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { TOOLS } from "./tools";
import { createInk } from "./inkEngine";
import "./glass-tools.css";

/**
 * "The tools behind the work." A frosted glass bar of tools with a drop of red
 * ink sealed inside it. The ink flows to whichever tool is hovered, focused or
 * tapped, and the line underneath describes that tool. See README.md.
 */
export default function GlassTools({
  tools = TOOLS,
  featured = "figma",
  eyebrow = "Technology, perfectly executed",
  titleTop = "The tools behind",
  titleScript = "the work.",
  className = "",
}) {
  // React 19's ids contain characters (« » :) that don't belong in url(#…)
  const uid = "gt" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const featuredIndex = Math.max(0, tools.findIndex((t) => t.id === featured));

  const [selected, setSelected] = useState(featuredIndex);
  const [preview, setPreview] = useState(null);
  const shown = preview ?? selected;

  const sectionRef = useRef(null);
  const scrollerRef = useRef(null);
  const trackRef = useRef(null);
  const specRef = useRef(null);
  const circleRefs = useRef([]);
  const tabRefs = useRef([]);
  const inkRef = useRef(null);
  const shownRef = useRef(shown);
  const firstScrollRef = useRef(true);
  const hintRef = useRef(null);

  // Groups as runs of neighbouring tools, for the labels above the bar.
  const groups = useMemo(() => {
    const runs = [];
    tools.forEach((t) => {
      const last = runs[runs.length - 1];
      if (last && last.name === t.group) last.span++;
      else runs.push({ name: t.group, span: 1 });
    });
    return runs;
  }, [tools]);

  const centerOf = useCallback((i) => {
    const el = tabRefs.current[i];
    const track = trackRef.current;
    if (!el || !track) return null;
    return { x: el.offsetLeft + el.offsetWidth / 2, y: track.clientHeight / 2 };
  }, []);

  // Engine lifecycle: create once, run only while the section is on screen.
  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ink = createInk({ circles: circleRefs.current, highlight: specRef.current, reduced });
    inkRef.current = ink;

    const place = (jump) => {
      const c = centerOf(shownRef.current);
      if (!c) return;
      ink.setScale(track.clientHeight / 150);
      ink.moveTo(c.x, c.y, jump);
    };
    place(true);

    const ro = new ResizeObserver(() => place(true));
    ro.observe(track);

    let revealTimer = 0;
    let settleTimer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          ink.start();
          if (!section.hasAttribute("data-inview")) {
            section.setAttribute("data-inview", "");
            revealTimer = window.setTimeout(() => ink.reveal(), reduced ? 0 : 900);
            settleTimer = window.setTimeout(() => section.setAttribute("data-settled", ""), reduced ? 0 : 2400);
          }
        } else {
          ink.stop();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(section);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(settleTimer);
      io.disconnect();
      ro.disconnect();
      ink.destroy();
      inkRef.current = null;
    };
  }, [centerOf]);

  // Follow the shown tool.
  useEffect(() => {
    shownRef.current = shown;
    const c = centerOf(shown);
    if (c) inkRef.current?.moveTo(c.x, c.y);
  }, [shown, centerOf]);

  // On narrow screens the bar is a swipeable strip: keep the selected tool in
  // view (instantly on the first run, so the strip opens on the featured tool).
  useEffect(() => {
    const first = firstScrollRef.current;
    firstScrollRef.current = false;
    const scroller = scrollerRef.current;
    const el = tabRefs.current[selected];
    if (!scroller || !el || scroller.scrollWidth <= scroller.clientWidth + 1) return;
    const left = el.offsetLeft + el.offsetWidth / 2 - scroller.clientWidth / 2;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({ left, behavior: first || reduced ? "auto" : "smooth" });
  }, [selected]);

  // Swipe cue (only when the strip is wider than the screen, i.e. phones):
  // flags on the section drive the edge fades and the "swipe" hint, and the
  // hint's thumb follows the strip. Written straight to the DOM, no re-render.
  // The hint hides once the visitor has swiped (or tapped a tool).
  useEffect(() => {
    const section = sectionRef.current;
    const scroller = scrollerRef.current;
    const hint = hintRef.current;
    if (!section || !scroller) return;
    let touched = false;
    let startLeft = null;
    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const scrolls = max > 1;
      const x = scroller.scrollLeft;
      section.toggleAttribute("data-scrolls", scrolls);
      section.toggleAttribute("data-more-left", scrolls && x > 2);
      section.toggleAttribute("data-more-right", scrolls && x < max - 2);
      if (hint && scrolls) {
        hint.style.setProperty("--gt-thumb", (scroller.clientWidth / scroller.scrollWidth).toFixed(3));
        hint.style.setProperty("--gt-p", (x / max).toFixed(3));
      }
    };
    const onScroll = () => {
      update();
      if (!touched) return;
      if (startLeft === null) startLeft = scroller.scrollLeft;
      if (Math.abs(scroller.scrollLeft - startLeft) > 24) section.setAttribute("data-swiped", "");
    };
    const onTouch = () => {
      touched = true;
      startLeft = scroller.scrollLeft;
    };
    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("pointerdown", onTouch, { passive: true });
    scroller.addEventListener("touchstart", onTouch, { passive: true });
    scroller.addEventListener("wheel", onTouch, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(scroller);
    return () => {
      ro.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("pointerdown", onTouch);
      scroller.removeEventListener("touchstart", onTouch);
      scroller.removeEventListener("wheel", onTouch);
    };
  }, []);

  const onPointerMove = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = trackRef.current.getBoundingClientRect();
    inkRef.current?.pointer(e.clientX - r.left);
  };
  const onPointerLeave = () => {
    inkRef.current?.pointer(null);
    setPreview(null);
  };

  const focusTab = (i) => {
    const n = tools.length;
    const next = (i + n) % n;
    tabRefs.current[next]?.focus();
    setSelected(next);
  };
  const onKeyDown = (e, i) => {
    const keys = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tools.length - 1 };
    if (e.key in keys) {
      e.preventDefault();
      focusTab(keys[e.key]);
    }
  };

  const shownTool = tools[shown];
  const panelId = `${uid}-panel`;
  const topWords = titleTop.split(" ");

  return (
    <section ref={sectionRef} className={`gt ${className}`.trim()} aria-labelledby={`${uid}-title`}>
      <header className="gt-head">
        <p className="gt-eyebrow">{eyebrow}</p>
        <h2 id={`${uid}-title`} className="gt-title">
          <span className="gt-title-top">
            {topWords.map((w, i) => (
              <span key={i} className="gt-word" style={{ "--i": i }}>
                {w}
                {i < topWords.length - 1 ? " " : ""}
              </span>
            ))}
          </span>{" "}
          {/* the script line: its own block, sized to never wrap (Aniyah is very wide) */}
          <em className="gt-script">
            <span className="gt-word" style={{ "--i": topWords.length }}>
              {titleScript}
            </span>
          </em>
        </h2>
      </header>

      <div className="gt-groups" aria-hidden="true" style={{ "--n": tools.length }}>
        {groups.map((g) => (
          <span key={g.name} className={g.name === shownTool.group ? "is-on" : undefined} style={{ gridColumn: `span ${g.span}` }}>
            {g.name}
          </span>
        ))}
      </div>

      <div className="gt-shell" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
        <div ref={scrollerRef} className="gt-scroller">
          <div ref={trackRef} className="gt-track" role="tablist" aria-label="Tools we use" style={{ "--n": tools.length }}>
            <svg className="gt-ink" aria-hidden="true" focusable="false">
              <defs>
                <filter id={`${uid}-goo`} x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur in="SourceGraphic" stdDeviation="11" result="b" />
                  <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
                </filter>
                <radialGradient id={`${uid}-ink`} cx=".4" cy=".35" r=".7">
                  <stop offset="0" stopColor="var(--gt-ink-light)" />
                  <stop offset="1" stopColor="var(--gt-ink)" />
                </radialGradient>
              </defs>
              <g filter={`url(#${uid}-goo)`} fill={`url(#${uid}-ink)`}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <circle
                    key={i}
                    ref={(el) => {
                      circleRefs.current[i] = el;
                    }}
                    r="0"
                  />
                ))}
              </g>
            </svg>
            <span className="gt-frost" aria-hidden="true" />
            <span ref={specRef} className="gt-spec" aria-hidden="true" />

            {tools.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${t.id}`}
                aria-selected={i === selected}
                aria-controls={panelId}
                tabIndex={i === selected ? 0 : -1}
                className="gt-tool"
                data-shown={i === shown ? "" : undefined}
                style={{ "--i": i }}
                onMouseEnter={() => setPreview(i)}
                onFocus={() => setSelected(i)}
                onClick={() => {
                  setSelected(i);
                  setPreview(null);
                }}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                <span className="gt-cell" aria-hidden="true" />
                <img className="gt-icon" src={t.logo} alt="" width={36} height={36} draggable={false} />
                <span className="gt-name">{t.name}</span>
              </button>
            ))}
          </div>
        </div>
        <span className="gt-sheen" aria-hidden="true" />
      </div>

      {/* phones: shows that the strip swipes (hidden when the bar fits) */}
      <div ref={hintRef} className="gt-swipe" aria-hidden="true">
        <span className="gt-swipe-arrow">‹</span>
        <span className="gt-swipe-text">Swipe for all tools</span>
        <span className="gt-swipe-arrow">›</span>
        <span className="gt-swipe-bar">
          <span className="gt-swipe-thumb" />
        </span>
      </div>

      <div id={panelId} className="gt-desc" role="tabpanel" aria-labelledby={`${uid}-tab-${tools[selected].id}`}>
        <p key={shownTool.id} className="gt-line">
          <b>{shownTool.name}</b>
          <span className="gt-dash" aria-hidden="true">
            {" "}
            —{" "}
          </span>
          {shownTool.line}
        </p>
      </div>
    </section>
  );
}
