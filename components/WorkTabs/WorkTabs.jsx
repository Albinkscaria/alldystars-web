"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { WORK } from "./projects";
import "./work-tabs.css";

/**
 * Work page: "Every project, an open tab".
 *
 * Desktop (1024px+, motion allowed): a pinned browser window. Scrolling moves
 * through the tabs; within a live tab the full-page screenshot scrolls inside
 * the window while the project story changes on the left.
 *
 * Phones, tablets and reduced motion: the projects sit side by side, not
 * stacked — a row of tabs over a swipeable strip of browser cards (scroll
 * snap); each card carries its project info, and the tabs and the swipe stay
 * in sync.
 *
 * The section renders the page's <h1>. The fixed header is cleared with
 * var(--header-h).
 */

const pad = (n) => String(n).padStart(2, "0");
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ENHANCED = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
const typeSpeed = (item) => (item.status === "sealed" ? 0.016 : 0.028); // seconds per character
const loadDelay = (item) => 0.2 + item.host.length * typeSpeed(item);

// the case-study page's Close goes back (to this exact spot) when it was opened from here
const markOpened = (id) => {
  try {
    sessionStorage.setItem("pa-opened", id);
  } catch {
    /* storage blocked: Close simply links to /projects */
  }
};

/* ---------- small pieces ---------- */
function Lock({ size = 12, stroke = "#fff", width = 4 }) {
  return (
    <svg width={size * 0.85} height={size} viewBox="0 0 26 30" fill="none" stroke={stroke} strokeWidth={width} aria-hidden="true" focusable="false">
      <rect x="2" y="12" width="22" height="16" rx="3" />
      <path d="M7 12V8a6 6 0 0 1 12 0v4" />
    </svg>
  );
}
function Favicon({ item }) {
  if (item.status === "sealed")
    return (
      <span className="wt-fav" style={{ background: "#555555" }}>
        <Lock size={11} />
      </span>
    );
  if (item.status === "new") return <span className="wt-fav wt-fav--star" />;
  const f = item.favicon || {};
  return (
    <span className="wt-fav" style={{ background: f.bg || "#0a0a0a" }}>
      {f.src ? <img src={f.src} alt="" width="16" height="16" /> : f.text}
    </span>
  );
}

function PageLive({ item, imgRef, priority }) {
  const s = item.screenshot;
  return (
    <div className="wt-shot" ref={imgRef}>
      <Image
        src={s.src}
        alt={s.alt || `${item.name} website`}
        width={s.width}
        height={s.height}
        sizes="(min-width: 1024px) 840px, 100vw"
        priority={priority}
        style={{ width: "100%", height: "auto", display: "block" }}
      />
    </div>
  );
}
function PageSealed({ item }) {
  const [a, b, c] = item.glow || ["#FF4433", "#ff9a8f", "#211AE0"];
  return (
    <div className="wt-sealed">
      <div
        className="wt-sealed__blur"
        style={{
          background: `radial-gradient(40% 50% at 30% 40%, ${a}, transparent), radial-gradient(35% 45% at 75% 60%, ${b}, transparent), radial-gradient(30% 40% at 55% 25%, ${c}, transparent), #1b1b1b`,
        }}
      />
      <div className="wt-sealed__glass" />
      <span className="wt-sealed__lock">
        <Lock size={30} width={2.2} />
      </span>
      <p className="wt-sealed__tape" aria-hidden="true">
        <i>✦</i>
        {item.seal}
        <i>✦</i>
        {item.seal}
        <i>✦</i>
      </p>
      <div className="wt-sealed__msg">
        <p>{item.message}</p>
        <span>{item.note}</span>
      </div>
    </div>
  );
}
function PageNew({ item, fieldRef }) {
  return (
    <div className="wt-new">
      <div className="wt-new__in">
        <span className="wt-new__star" aria-hidden="true" />
        <p className="wt-new__h">
          {item.headingTop}
          <br />
          {item.headingLead} <em className={inkClass(item.headingScript)}>{item.headingScript}</em>
        </p>
        <div className="wt-new__field">
          {/* typed by the effect below; React never writes inside it */}
          <span ref={fieldRef} className="wt-new__typed" data-empty="true" />
          <Link href={item.cta.href} className="wt-new__go">
            {item.cta.label} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <p className="wt-new__note">{item.note}</p>
      </div>
    </div>
  );
}

function Info({ item, index, total, state, id }) {
  const isNew = item.status === "new";
  return (
    <article className="wt-info" data-state={state} hidden={state === "idle"} aria-labelledby={id}>
      <div className="wt-row" style={{ "--k": 0 }}>
        <p className="wt-idx">
          {isNew ? "+" : pad(index + 1)}
          <small>{isNew ? "New tab" : `/ ${pad(total)}`}</small>
        </p>
      </div>
      <div className="wt-row" style={{ "--k": 1 }}>
        <h3 className="wt-name" id={id}>
          {item.name}
        </h3>
      </div>
      <div className="wt-row" style={{ "--k": 2 }}>
        <ul className="wt-tags">
          {item.tags.map((t, i) => (
            <li key={t} className={i === 0 ? "is-key" : undefined}>
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="wt-row" style={{ "--k": 3 }}>
        <p className="wt-desc">{item.description}</p>
      </div>
      {item.meta && (
        <div className="wt-row" style={{ "--k": 4 }}>
          <dl className="wt-meta">
            {item.meta.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div className="wt-row" style={{ "--k": 5 }}>
        <CardCta item={item} />
      </div>
    </article>
  );
}

function CardCta({ item }) {
  if (item.status === "live")
    return (
      <Link href={item.href} className="wt-cta" onClick={() => markOpened(item.id)}>
        Open case study <span aria-hidden="true">→</span>
      </Link>
    );
  if (item.status === "sealed") return <span className="wt-cta wt-cta--ghost">Locked</span>;
  return (
    <Link href={item.cta.href} className="wt-cta wt-cta--red">
      {item.cta.label} <span aria-hidden="true">→</span>
    </Link>
  );
}

/* ---------- phones / tablets / reduced motion: side by side ---------- */
function Swipe({ items, count, work, uid }) {
  const trackRef = useRef(null);
  const tabsRef = useRef(null);
  const [cur, setCur] = useState(0);
  const N = items.length;

  // cards snap to the left edge (the next one peeks in on the right); room
  // after the last card lets every card reach that spot and become active
  const startOf = (track, s) => s.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft || "0");
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    let raf = 0;
    const fit = () => {
      const last = track.lastElementChild;
      if (!last || !track.clientWidth) return;
      const g = parseFloat(getComputedStyle(track).paddingLeft || "0");
      track.style.paddingRight = `${Math.max(g, track.clientWidth - last.offsetWidth - g)}px`;
    };
    const measure = () => {
      raf = 0;
      let best = 0;
      let bd = Infinity;
      [...track.children].forEach((s, i) => {
        const d = Math.abs(startOf(track, s) - track.scrollLeft);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      setCur(best);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const onResize = () => {
      fit();
      onScroll();
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    fit();
    measure();
    return () => {
      track.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep the active tab in view in its own row (never scrolls the page)
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.children[cur];
    if (!row || !tab) return;
    const left = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [cur]);

  const go = (i) => {
    const track = trackRef.current;
    const s = track?.children[Math.max(0, Math.min(N - 1, i))];
    if (!s) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: startOf(track, s), behavior: reduced ? "auto" : "smooth" });
  };
  const onKey = (e) => {
    if (e.key === "ArrowRight") go(cur + 1);
    else if (e.key === "ArrowLeft") go(cur - 1);
    else return;
    e.preventDefault();
  };

  return (
    <div className="wt-swipe">
      <p className="wt-kicker">
        {work.kicker} · {pad(count)} projects
      </p>
      <h1 className="wt-title wt-title--list" id={`wt-h-${uid}`}>
        {work.titleTop} {work.titleLead} <em className={inkClass(work.titleScript)}>{work.titleScript}</em>
      </h1>

      {/* the browser's tab row */}
      <div className="wt-chips" ref={tabsRef} role="tablist" aria-label="Projects">
        {items.map((item, i) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="wt-chip"
            aria-selected={i === cur}
            aria-controls={`wt-slide-${uid}-${i}`}
            tabIndex={i === cur ? 0 : -1}
            onClick={() => go(i)}
            onKeyDown={onKey}
          >
            <Favicon item={item} />
            <span>{item.tab}</span>
          </button>
        ))}
      </div>

      <ol className="wt-track" ref={trackRef} aria-label="Projects, side by side" onKeyDown={onKey}>
        {items.map((item, i) => (
          <li key={item.id} id={`wt-slide-${uid}-${i}`} className={`wt-slide wt-card--${item.status}`} data-active={i === cur ? "true" : "false"} aria-current={i === cur ? "true" : undefined}>
            <div className="wt-mini">
              <div className="wt-mini__bar">
                <span className="wt-lights" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="wt-mini__url">
                  {item.status === "sealed" && <Lock size={10} stroke="#6b6b6b" width={3} />} {item.host}
                </span>
              </div>
              <div className="wt-mini__view">
                {item.status === "live" && (
                  <div className="wt-mini__shot">
                    <Image
                      src={item.screenshot.src}
                      alt={item.screenshot.alt || `${item.name} website`}
                      width={item.screenshot.width}
                      height={item.screenshot.height}
                      sizes="(min-width: 768px) 440px, 86vw"
                      style={{ width: "100%", height: "auto", display: "block" }}
                    />
                  </div>
                )}
                {item.status === "sealed" && <PageSealed item={item} />}
                {item.status === "new" && (
                  <div className="wt-mini__new">
                    <span className="wt-new__star" aria-hidden="true" />
                    <p>
                      {item.headingTop}
                      <br />
                      {item.headingLead} <em className={inkClass(item.headingScript)}>{item.headingScript}</em>
                    </p>
                  </div>
                )}
              </div>
            </div>
            <div className="wt-card__info">
              <p className="wt-idx wt-idx--sm">
                {item.status === "new" ? "+" : pad(i + 1)}
                <small>{item.status === "new" ? "New tab" : `/ ${pad(count)}`}</small>
              </p>
              <h3 className="wt-name">{item.name}</h3>
              <ul className="wt-tags">
                {item.tags.map((t, k) => (
                  <li key={t} className={k === 0 ? "is-key" : undefined}>
                    {t}
                  </li>
                ))}
              </ul>
              <p className="wt-desc">{item.description}</p>
              <CardCta item={item} />
            </div>
          </li>
        ))}
      </ol>

      <div className="wt-swipe__foot">
        <button type="button" className="wt-arrow" onClick={() => go(cur - 1)} disabled={cur === 0} aria-label="Previous project">
          ←
        </button>
        <span className="wt-rail wt-rail--dots" aria-hidden="true">
          {items.map((item, i) => (
            <i key={item.id} style={{ "--f": i === cur ? 1 : 0 }} />
          ))}
        </span>
        <span className="wt-swipe__count" aria-live="polite">
          {pad(cur + 1)} / {pad(N)}
        </span>
        <button type="button" className="wt-arrow" onClick={() => go(cur + 1)} disabled={cur === N - 1} aria-label="Next project">
          →
        </button>
      </div>
    </div>
  );
}

/* ---------- the section ---------- */
/* Script words (Aniyah) get room for their loops, so they never run into the
   line above or get cut by a mask; words with g, j, p, q, y or f get room below too. */
const inkClass = (word = "") => (/[gjpqyf]/.test(word) ? "wt-ink wt-ink--desc" : "wt-ink");

export default function WorkTabs({ work = WORK, className = "" }) {
  const items = useMemo(() => [...work.projects, { ...work.newTab, id: "new-tab", status: "new" }], [work]);
  const N = items.length;
  const count = work.projects.length;
  const uid = useId().replace(/:/g, "");

  const [active, setActive] = useState(0);
  const [prev, setPrev] = useState(null);
  const [enhanced, setEnhanced] = useState(false);
  const activeRef = useRef(0);
  const sectionRef = useRef(null);
  const viewRef = useRef(null);
  const winRef = useRef(null);
  const hostRef = useRef(null);
  const noteRef = useRef(null);
  const fieldRef = useRef(null);
  const railRef = useRef(null);
  const shotRefs = useRef([]);

  // which layout is showing (only one carries the page's <h1> to assistive tech)
  useEffect(() => {
    const mq = window.matchMedia(ENHANCED);
    const set = () => setEnhanced(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const select = useCallback((i) => {
    if (i === activeRef.current) return;
    setPrev(activeRef.current);
    activeRef.current = i;
    setActive(i);
  }, []);

  // previous page / info stay mounted just long enough to animate out
  useEffect(() => {
    if (prev == null) return undefined;
    const t = window.setTimeout(() => setPrev(null), 700);
    return () => window.clearTimeout(t);
  }, [prev, active]);

  // ---- scroll → active tab, and the live site scrolling inside the window ----
  useEffect(() => {
    const section = sectionRef.current;
    const mq = window.matchMedia(ENHANCED);
    let raf = 0;
    const frame = () => {
      raf = 0;
      if (!mq.matches || !section) return;
      const r = section.getBoundingClientRect();
      const span = section.offsetHeight - window.innerHeight;
      const p = clamp(-r.top / Math.max(1, span)) * N;
      const idx = Math.min(N - 1, Math.floor(p));
      const local = clamp(p - idx);
      select(idx);
      // scroll the active screenshot through the browser viewport
      const shot = shotRefs.current[idx];
      if (shot && viewRef.current) {
        const dist = Math.max(0, shot.offsetHeight - viewRef.current.clientHeight);
        shot.style.setProperty("--wt-y", `${(-io(clamp((local - 0.12) / 0.8)) * dist).toFixed(1)}px`);
      }
      // progress rail
      const rail = railRef.current;
      if (rail) [...rail.children].forEach((el, i) => el.style.setProperty("--f", i < idx ? 1 : i > idx ? 0 : local.toFixed(3)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    mq.addEventListener("change", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      mq.removeEventListener("change", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [N, select]);

  // ---- typing the address (and the "yourbrand.com" field on the new tab) ----
  useEffect(() => {
    const item = items[active];
    const host = hostRef.current;
    const note = noteRef.current;
    if (!host) return undefined;
    const field = fieldRef.current;
    if (!window.matchMedia(ENHANCED).matches) {
      host.textContent = item.host;
      if (note) note.textContent = item.hostNote ? ` · ${item.hostNote}` : "";
      if (field) {
        field.textContent = items[N - 1].host;
        field.dataset.empty = "false";
      }
      return undefined;
    }
    if (field && item.status !== "new") {
      field.textContent = "";
      field.dataset.empty = "true";
    }
    const spd = typeSpeed(item) * 1000;
    const t0 = performance.now() + 180;
    let raf = 0;
    const step = (now) => {
      const n = Math.max(0, Math.min(item.host.length, Math.floor((now - t0) / spd)));
      host.textContent = item.host.slice(0, n);
      if (note) note.textContent = n >= item.host.length && item.hostNote ? ` · ${item.hostNote}` : "";
      // the new tab's search field types "yourbrand.com" after the page loads
      if (field && item.status === "new") {
        const f0 = t0 + (loadDelay(item) + 0.7) * 1000;
        const m = Math.max(0, Math.min(item.host.length, Math.floor((now - f0) / 55)));
        field.textContent = item.host.slice(0, m);
        field.dataset.empty = m === 0 ? "true" : "false";
        if (m < item.host.length) raf = requestAnimationFrame(step);
        return;
      }
      if (n < item.host.length) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active, items, N, enhanced]);

  // ---- gentle 3D tilt towards the cursor ----
  useEffect(() => {
    const win = winRef.current;
    const section = sectionRef.current;
    if (!win || !section || !enhanced || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return undefined;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    const tick = () => {
      raf = 0;
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      win.style.setProperty("--wt-rx", `${(-y * 1.5).toFixed(3)}deg`);
      win.style.setProperty("--wt-ry", `${(x * 2).toFixed(3)}deg`);
      if (Math.abs(tx - x) > 0.002 || Math.abs(ty - y) > 0.002) raf = requestAnimationFrame(tick);
    };
    const onMove = (e) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    section.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      section.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [enhanced]);

  // ---- clicking a tab scrolls the page to that tab (scroll and tabs stay in sync) ----
  const goTo = useCallback(
    (i) => {
      const section = sectionRef.current;
      if (!section || !window.matchMedia(ENHANCED).matches) {
        select(i);
        return;
      }
      const top = section.getBoundingClientRect().top + window.scrollY;
      const span = section.offsetHeight - window.innerHeight;
      window.scrollTo({ top: top + (span / N) * (i + 0.02), behavior: "smooth" });
    },
    [N, select]
  );
  const onTabKey = (e, i) => {
    let j = null;
    if (e.key === "ArrowRight") j = (i + 1) % N;
    if (e.key === "ArrowLeft") j = (i - 1 + N) % N;
    if (e.key === "Home") j = 0;
    if (e.key === "End") j = N - 1;
    if (j == null) return;
    e.preventDefault();
    goTo(j);
    document.getElementById(`wt-tab-${uid}-${j}`)?.focus({ preventScroll: true });
  };

  const state = (i) => (i === active ? "in" : i === prev ? "out" : "idle");
  const cur = items[active];

  return (
    <section className={`wt ${className}`} aria-labelledby={`wt-h-${uid}`} style={{ "--n": N }}>
      {/* ================= desktop: pinned browser ================= */}
      <div className="wt-desk" ref={sectionRef} aria-hidden={!enhanced} inert={!enhanced}>
        <div className="wt-stage">
          <div className="wt-left">
            <p className="wt-kicker">
              {work.kicker} · {pad(count)} projects
            </p>
            <h1 className="wt-title" id={enhanced ? `wt-h-${uid}` : undefined}>
              <span className="wt-line">
                <span>{work.titleTop}</span>
              </span>
              <span className="wt-line">
                <span>
                  {work.titleLead} <em className={inkClass(work.titleScript)}>{work.titleScript}</em>
                </span>
              </span>
            </h1>
            <div className="wt-infos">
              {items.map((item, i) => (
                <Info key={item.id} item={item} index={i} total={count} state={state(i)} id={`wt-n-${uid}-${i}`} />
              ))}
            </div>
          </div>

          <div className="wt-right">
            <div className="wt-win" ref={winRef} style={{ "--wt-load": `${loadDelay(cur)}s` }}>
              <div className="wt-strip">
                <span className="wt-lights" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <div className="wt-tabs" role="tablist" aria-label="Projects">
                  {items.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      id={`wt-tab-${uid}-${i}`}
                      aria-selected={i === active}
                      aria-controls={`wt-panel-${uid}`}
                      tabIndex={i === active ? 0 : -1}
                      className={`wt-tab${item.status === "new" ? " wt-tab--new" : ""}`}
                      data-open={item.status !== "new" || active === i ? "true" : "false"}
                      onClick={() => goTo(i)}
                      onKeyDown={(e) => onTabKey(e, i)}
                    >
                      <span className="wt-tab__bg" aria-hidden="true" />
                      <Favicon item={item} />
                      <span className="wt-tab__t">{item.tab}</span>
                      <span className="wt-tab__x" aria-hidden="true">
                        ×
                      </span>
                    </button>
                  ))}
                  <button type="button" className="wt-plus" aria-label={`Open: ${work.newTab.tab}`} onClick={() => goTo(N - 1)} tabIndex={-1}>
                    +
                  </button>
                </div>
              </div>
              <div className="wt-bar">
                <span className="wt-nav" aria-hidden="true">
                  ← → ↻
                </span>
                <p className="wt-url" aria-live="polite">
                  <span className="wt-lock" aria-hidden="true" />
                  {/* typed by the effect above; React never writes inside these */}
                  <span className="wt-host" ref={hostRef} />
                  <span className="wt-path" ref={noteRef} />
                  <span className="wt-caret" aria-hidden="true" />
                </p>
                <span className="wt-me" aria-hidden="true" />
                <span key={active} className="wt-prog" aria-hidden="true" />
              </div>
              <div className="wt-view" ref={viewRef} role="tabpanel" id={`wt-panel-${uid}`} aria-labelledby={`wt-tab-${uid}-${active}`}>
                {items.map((item, i) => (
                  <div key={item.id} className={`wt-page wt-page--${item.status}`} data-state={state(i)} aria-hidden={i !== active}>
                    {item.status === "live" && <PageLive item={item} priority={i === 0} imgRef={(el) => (shotRefs.current[i] = el)} />}
                    {item.status === "sealed" && <PageSealed item={item} />}
                    {item.status === "new" && <PageNew item={item} fieldRef={fieldRef} />}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="wt-foot" aria-hidden="true">
            <span>
              Tab {pad(active + 1)} / {pad(N)}
            </span>
            <span className="wt-rail" ref={railRef}>
              {items.map((item) => (
                <i key={item.id} />
              ))}
            </span>
            <span>Scroll or click a tab</span>
          </div>
        </div>
      </div>

      {/* ================= phones, tablets and reduced motion: side by side ================= */}
      <div aria-hidden={enhanced} inert={enhanced} className="wt-swipe-wrap">
        <Swipe items={items} count={count} work={work} uid={enhanced ? `${uid}-m` : uid} />
      </div>
    </section>
  );
}
