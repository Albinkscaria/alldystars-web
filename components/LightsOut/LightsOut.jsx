"use client";

import { useEffect, useId, useRef } from "react";
import { createLightsOut } from "./lightsEngine";
import { LIGHTS_EVENT, syncThemeColor, useDocumentTheme } from "./themeStore";
import "./lights-out.css";

/**
 * Site-wide "Lights out" theme switch: a pendant lamp with a pull cord.
 * Mounted once in app/layout.jsx (after <ThemeScript/> in <head>); it works on every page.
 *
 * Larger screens (768px and up): the lamp hangs from the bottom edge of the fixed
 * header, at the right. Phones: the lamp is hidden and <LightSwitch/> in the
 * header is the switch; it asks this component to toggle (LIGHTS_EVENT), so the
 * flicker, the saved choice and everything else stay in one place.
 *
 * @param {object}  props
 * @param {string}  [props.right]   distance of the lamp from the right edge (any CSS length);
 *                                  by default it's centred in the site's 5vw side margin
 * @param {number}  [props.drop]    px from the bottom of the header to the lamp shade
 * @param {number}  [props.beam]    0–1 strength of the warm beam in dark mode (0 = off)
 * @param {boolean} [props.sound]   a soft click on pull
 * @param {boolean} [props.hint]    the vertical "Pull for lights out" label
 */
export default function LightsOut({ right, drop = 40, beam = 0.8, sound = false, hint = true }) {
  const theme = useDocumentTheme();
  const dark = theme === "dark";
  const ids = useId().replace(/:/g, "");
  const refs = {
    rig: useRef(null),
    cord: useRef(null),
    bead: useRef(null),
    bulb: useRef(null),
    fil: useRef(null),
    bloom: useRef(null),
    overlay: useRef(null),
    beam: useRef(null),
  };
  const engineRef = useRef(null);

  useEffect(() => {
    const engine = createLightsOut({
      rig: refs.rig.current,
      cordEl: refs.cord.current,
      bead: refs.bead.current,
      bulb: refs.bulb.current,
      fil: refs.fil.current,
      bloom: refs.bloom.current,
      overlay: refs.overlay.current,
      beam: refs.beam.current,
      options: { beam, sound },
    });
    engineRef.current = engine;
    syncThemeColor();

    // the phone switch in the header
    const onRequest = (e) => engine.toggleFrom(e.detail);
    window.addEventListener(LIGHTS_EVENT, onRequest);

    // the site always opens in light mode (ThemeScript); the device's dark
    // setting isn't followed — dark is the visitor's choice, via the lamp/switch
    return () => {
      window.removeEventListener(LIGHTS_EVENT, onRequest);
      engine.destroy();
      engineRef.current = null;
    };
    // refs are stable; re-create only if options change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beam, sound]);

  const g = (n) => `lo-${n}-${ids}`;
  const label = dark ? "Lights on — switch to light mode" : "Lights out — switch to dark mode";

  return (
    <div className="lo" data-lo-theme={theme}>
      <canvas className="lo-beam" ref={refs.beam} aria-hidden="true" />
      <div className="lo-overlay" ref={refs.overlay} aria-hidden="true" />

      <div className="lo-rig" ref={refs.rig} style={{ ...(right ? { "--lo-right": right } : null), "--lo-drop": `${drop}px` }}>
        <svg className="lo-lamp" viewBox="-70 -6 140 96" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={g("cap")} x1="0" x2="1">
              <stop offset="0" stopColor="#7d828a" />
              <stop offset=".5" stopColor="#eef0f2" />
              <stop offset="1" stopColor="#6b7078" />
            </linearGradient>
            <linearGradient id={g("shade")} x1="0" x2="1">
              <stop offset="0" stopColor="#0c0c0e" />
              <stop offset=".35" stopColor="#3a3c41" />
              <stop offset=".55" stopColor="#1c1d20" />
              <stop offset="1" stopColor="#0a0a0b" />
            </linearGradient>
            <radialGradient id={g("bloom")}>
              <stop offset="0" stopColor="#ffe2b0" stopOpacity="1" />
              <stop offset=".25" stopColor="#ffb46a" stopOpacity=".55" />
              <stop offset="1" stopColor="#ff8a3a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle ref={refs.bloom} cx="0" cy="66" r="62" fill={`url(#${g("bloom")})`} />
          <ellipse ref={refs.bulb} cx="0" cy="64" rx="15" ry="11" fill="#ffe2b0" />
          <path ref={refs.fil} d="M-7 64 q3.5 -7 7 0 t7 0" fill="none" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="-8" y="-6" width="16" height="15" rx="3" fill={`url(#${g("cap")})`} />
          <path d="M-11 9 L11 9 L54 58 Q0 73 -54 58 Z" fill={`url(#${g("shade")})`} className="lo-shade" />
          <path d="M-54 58 Q0 73 54 58" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1.2" />
        </svg>

        <div className="lo-cord" ref={refs.cord}>
          <div className="lo-cord-in">
            <span className="lo-string" aria-hidden="true" />
            <button
              type="button"
              ref={refs.bead}
              className="lo-bead"
              aria-label={label}
              aria-pressed={dark}
              title={dark ? "Pull for lights on" : "Pull for lights out"}
              onClick={(e) => {
                // keyboard "clicks" (detail 0) are handled on keydown; pointers by drag/tap
                if (e.detail === 0) e.preventDefault();
              }}
            >
              <svg viewBox="-12 -24 24 40" aria-hidden="true" focusable="false">
                <defs>
                  <radialGradient id={g("bead")} cx="35%" cy="30%" r="70%">
                    <stop offset="0" stopColor="#ff9a8f" />
                    <stop offset=".45" stopColor="#ff4433" />
                    <stop offset="1" stopColor="#9c1d10" />
                  </radialGradient>
                </defs>
                <rect x="-4" y="-22" width="8" height="10" rx="2" fill={`url(#${g("cap")})`} />
                <ellipse cx="0" cy="0" rx="9" ry="12" fill={`url(#${g("bead")})`} />
                <ellipse cx="-3" cy="-4.5" rx="2.4" ry="3.4" fill="rgba(255,255,255,.55)" />
              </svg>
            </button>
          </div>
        </div>

        {hint && (
          <p className="lo-hint" aria-hidden="true">
            {dark ? "Pull for lights on" : "Pull for lights out"}
          </p>
        )}
      </div>
    </div>
  );
}
