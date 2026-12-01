"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { createDotPrint, PALETTES } from "./dotPrint";
import { drawStudioArtwork } from "./artwork";
import { useDocumentTheme } from "../LightsOut/themeStore";
import "./hero-dot-print.css";

/**
 * Landing hero: a dot-matrix print. A hidden artwork lives in the dots and the
 * cursor (or finger) prints it in colour. Replaces the background video.
 *
 * The section fills at least one screen and grows if its content needs more;
 * the copy starts below the site's fixed header (--hdp-top, set by the page).
 *
 * @param {object}   props
 * @param {string}   [props.eyebrow]
 * @param {string}   [props.titleTop]      first headline line
 * @param {string}   [props.titleScript]   the script line
 * @param {number}   [props.scriptWidth]   the script line's width in ems of its own font
 *                                         (shrinks it to fit narrow screens; Aniyah
 *                                         "visually stunning" ≈ 10.9 with its swashes;
 *                                         measured again once the font loads)
 * @param {string}   [props.titleBottom]   last headline line
 * @param {string}   [props.lede]
 * @param {{label:string, href:string}} [props.primary]
 * @param {{label:string, href:string}} [props.secondary]
 * @param {string[]|"foil"|"sunset"|"signal"} [props.palette]  colours the artwork prints in
 * @param {Function} [props.artwork]       (ctx, W, H) => void — draw the hidden picture
 * @param {string}   [props.hint]          small prompt at the bottom ("" to hide)
 * @param {boolean}  [props.autopilot]     on touch screens, drift over the artwork when idle
 * @param {React.ReactNode} [props.children] extra content under the buttons (e.g. an index)
 * @param {string}   [props.className]     extra classes (e.g. next/font variables)
 */
/** Ink extents of `text` in `el`'s font, in ems (canvas text metrics). */
function inkOf(el, text) {
  const cs = getComputedStyle(el);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`;
  const m = ctx.measureText(text);
  return {
    asc: m.actualBoundingBoxAscent / 100,
    desc: m.actualBoundingBoxDescent / 100,
    left: m.actualBoundingBoxLeft / 100,
    right: m.actualBoundingBoxRight / 100,
    width: m.width / 100,
    fontAsc: m.fontBoundingBoxAscent / 100,
    fontDesc: m.fontBoundingBoxDescent / 100,
  };
}

// resting dot colours: light theme, and the lights-out theme
const LIGHT_DOT = "#c6c6c6";
const DARK_DOT = "#2b2d31";

export default function HeroDotPrint({
  eyebrow = "BRAND · WEB · PRINT · MOTION",
  titleTop = "We turn ideas into",
  titleScript = "visually stunning",
  scriptWidth = 10.9,
  titleBottom = "designs.",
  lede = "A creative studio that turns ambitious ideas into brands, sites, and campaigns people actually remember.",
  primary = { label: "Start a project", href: "/contact" },
  secondary = { label: "View our work", href: "/projects" },
  palette = "foil",
  artwork = drawStudioArtwork,
  hint = "Move to print the picture",
  autopilot = true,
  children,
  className = "",
}) {
  const heroRef = useRef(null);
  const canvasRef = useRef(null);
  const artRef = useRef(artwork);
  artRef.current = artwork;
  const colours = Array.isArray(palette) ? palette : PALETTES[palette] || PALETTES.foil;
  const paletteKey = colours.join(",");
  // resting dots: soft grey on paper, dim graphite in the dark (lights-out theme)
  const base = useDocumentTheme() === "dark" ? DARK_DOT : LIGHT_DOT;
  const baseRef = useRef(base);
  baseRef.current = base;
  const engineRef = useRef(null);

  useEffect(() => {
    const engine = createDotPrint({
      host: heroRef.current,
      canvas: canvasRef.current,
      drawArtwork: (ctx, W, H) => artRef.current(ctx, W, H),
      palette: paletteKey.split(","),
      base: baseRef.current,
      autopilot,
    });
    engineRef.current = engine;

    // Aniyah's loops reach ~1.4em above the baseline and ~0.7em below it. Measure
    // the real script words and reserve exactly that room, so they never run
    // into (or under) the lines above and below. The CSS has safe defaults.
    const fitScript = () => {
      const hero = heroRef.current;
      const span = hero?.querySelector(".hdp-script span");
      const top = hero?.querySelector(".hdp-line");
      if (!span) return;
      const ink = inkOf(span, span.textContent);
      if (!ink.fontAsc) return;
      // with line-height: 1, the baseline sits this far below the line's top
      const base = (1 - (ink.fontAsc + ink.fontDesc)) / 2 + ink.fontAsc;
      const overhang = Math.max(0, ink.left, ink.right - ink.width);
      hero.style.setProperty("--hdp-asc", ink.asc.toFixed(3));
      hero.style.setProperty("--hdp-desc", Math.max(0, ink.desc).toFixed(3));
      hero.style.setProperty("--hdp-base", base.toFixed(3));
      hero.style.setProperty("--hdp-script-ink-w", (ink.width + overhang * 2 + 0.06).toFixed(3));
      if (top) hero.style.setProperty("--hdp-top-desc", Math.max(0, inkOf(top, top.textContent).desc).toFixed(3));
    };
    fitScript();
    // fonts change the copy's size → the hero's size → re-sample
    let alive = true;
    // Once the page is idle, draw the other theme's resting dots too, so the
    // first switch of the lights doesn't have to draw them mid-flicker.
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
    const cancelIdle = window.cancelIdleCallback || clearTimeout;
    let idleId = 0;
    const prepare = () => {
      idleId = idle(() => alive && engine.prepareBase(baseRef.current === DARK_DOT ? LIGHT_DOT : DARK_DOT), { timeout: 4000 });
    };
    document.fonts?.ready.then(() => {
      if (!alive) return;
      // the script words' room changes the hero's size; its ResizeObserver
      // re-samples the dots if (and only if) the size really changed
      fitScript();
      prepare();
    });
    prepare();
    if (process.env.NODE_ENV !== "production") window.__dotPrint = engine;
    return () => {
      alive = false;
      cancelIdle(idleId);
      engine.destroy();
      engineRef.current = null;
    };
  }, [paletteKey, autopilot]);

  // The theme only changes the resting dots' colour: recolour in place. Rebuilding
  // the engine re-samples the artwork and froze the page for a frame mid-switch.
  useEffect(() => {
    engineRef.current?.setBase(base);
  }, [base]);

  return (
    <section className={`hdp ${className}`} ref={heroRef} style={{ "--hdp-script-w": scriptWidth }} aria-labelledby="hdp-title">
      <canvas className="hdp-canvas" ref={canvasRef} aria-hidden="true" />
      <div className="hdp-copy">
        <p className="hdp-eyebrow">{eyebrow}</p>
        <h1 className="hdp-title" id="hdp-title">
          <span className="hdp-line">{titleTop}</span>
          <span className="hdp-script">
            <span>{titleScript}</span>
          </span>
          <span className="hdp-line">{titleBottom}</span>
        </h1>
        {lede && <p className="hdp-lede">{lede}</p>}
        {(primary || secondary) && (
          <div className="hdp-ctas">
            {primary && (
              <Link className="hdp-btn" href={primary.href}>
                {primary.label} <span aria-hidden="true">→</span>
              </Link>
            )}
            {secondary && (
              <Link className="hdp-link" href={secondary.href}>
                {secondary.label}
              </Link>
            )}
          </div>
        )}
        {children}
      </div>
      {hint && (
        <p className="hdp-hint" aria-hidden="true">
          <i />
          <span className="hdp-hint-fine">{hint}</span>
          <span className="hdp-hint-touch">Drag to print the picture</span>
        </p>
      )}
    </section>
  );
}
