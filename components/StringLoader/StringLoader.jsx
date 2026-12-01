"use client";

import { useEffect, useState } from "react";
import { createStringLoader } from "./stringEngine";
import { LOADED_EVENT, SESSION_KEY } from "./stringLoaderConstants";
import "./string-loader.css";

/*
 * The loader starts as soon as this script has loaded, before React hydrates
 * the page: hydration is the longest task of a first visit (seconds on a slow
 * phone), and the star should already be stringing while it runs. The
 * component below only adopts the running loader and removes it at the end.
 */
const TARGET = "[data-site-logo]";
const boot = { engine: null, done: false, onDone: null, failsafe: 0 };

function finish() {
  if (boot.done) return;
  boot.done = true;
  window.clearTimeout(boot.failsafe);
  window.removeEventListener("keydown", onKey);
  const html = document.documentElement;
  for (const a of ["data-sl-active", "data-sl-running", "data-sl-ending", "data-sl-reveal", "data-sl-painted"]) html.removeAttribute(a);
  for (const v of ["--sl-cy", "--sl-r", "--sl-p"]) html.style.removeProperty(v);
  html.setAttribute("data-sl-done", "");
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    /* storage blocked: it plays again on the next page, nothing breaks */
  }
  window.dispatchEvent(new CustomEvent(LOADED_EVENT));
  boot.engine?.destroy();
  boot.engine = null;
  boot.onDone?.();
}

function onKey(e) {
  if (e.key === "Escape") boot.engine?.skip();
}

function start() {
  if (boot.engine || boot.done) return;
  const html = document.documentElement;
  // the head script decides: "skip" (seen this session) or "active"
  if (html.hasAttribute("data-sl-skip")) return finish();
  if (!html.hasAttribute("data-sl-active")) return;
  const root = document.querySelector(".sl");
  const canvas = root?.querySelector(".sl__canvas");
  if (!canvas) return;

  html.setAttribute("data-sl-running", "");
  // whatever happens, the page is shown within 12s
  boot.failsafe = window.setTimeout(finish, 12000);
  window.addEventListener("keydown", onKey);
  try {
    boot.engine = createStringLoader({
      root,
      canvas,
      ui: {
        pct: root.querySelector(".sl__progress b"),
        count: root.querySelector(".sl__count"),
      },
      getTarget: () => document.querySelector(TARGET),
      reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      onFinish: finish,
    });
  } catch (err) {
    // never trap the visitor behind a broken loader
    console.error("StringLoader:", err);
    finish();
  }
}

if (typeof window !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}

/**
 * String-art loader: a four-point star is strung thread by thread while the
 * page loads, the threads write the alldystars logo, and the logo flies into
 * the header's logo (the element marked `data-site-logo`).
 *
 * Plays once per tab session, on whichever page the visitor lands on.
 */
export default function StringLoader({
  tagline = "Design Beyond Aesthetics",
  studioLabel = "alldystars · studio",
  placeLabel = "Creative studio",
  className = "",
}) {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    boot.onDone = () => setGone(true);
    start(); // in case the script ran before the markup existed
    if (boot.done) setGone(true);
    return () => {
      boot.onDone = null;
    };
  }, []);

  if (gone) return null;

  return (
    <div className={`sl ${className}`} role="status" aria-live="polite">
      <span className="sl__sr">Loading alldystars</span>
      <div className="sl__paper" aria-hidden="true" />
      <canvas className="sl__canvas" aria-hidden="true" />

      <div className="sl__ui" aria-hidden="true">
        <p className="sl__label sl__label--studio">{studioLabel}</p>
        <p className="sl__label sl__label--place">{placeLabel}</p>
        {/* updated by the loader, possibly before hydration */}
        <p className="sl__count" suppressHydrationWarning>
          Stringing · thread 00 / 36
        </p>

        <p className="sl__tag">
          {[...tagline].map((ch, i) => (
            <span key={i} style={{ "--i": i }}>
              {ch === " " ? " " : ch}
            </span>
          ))}
        </p>
        <p className="sl__progress">
          <span>Loading</span>
          <i className="sl__bar" />
          <b suppressHydrationWarning>00%</b>
        </p>
      </div>

      <button type="button" className="sl__skip" onClick={() => boot.engine?.skip()}>
        Skip intro
      </button>

      <noscript>
        <style>{`.sl{display:none!important}`}</style>
      </noscript>
    </div>
  );
}
