"use client";

import { useEffect, useRef, useState } from "react";
import { requestToggle, useDocumentTheme } from "./themeStore";

/**
 * Phones' stand-in for the hanging lamp: a wall light switch in the header.
 * Tap it and the rocker flips, and the same flicker as the lamp closes in on
 * the switch (the engine in <LightsOut/> does the work). In the dark its little
 * indicator glows, like an illuminated switch you can find in a dark room.
 * Hidden from 768px up, where the lamp hangs instead.
 */
export default function LightSwitch() {
  const theme = useDocumentTheme();
  const dark = theme === "dark";
  const ref = useRef(null);
  // flip the rocker the moment it's tapped; the theme follows a beat later
  const [pending, setPending] = useState(null);
  const lightsOn = pending ?? !dark;

  useEffect(() => setPending(null), [theme]);
  useEffect(() => {
    if (pending == null) return undefined;
    const t = window.setTimeout(() => setPending(null), 1800); // never stick if nothing changed
    return () => window.clearTimeout(t);
  }, [pending]);

  const onClick = () => {
    const r = ref.current?.getBoundingClientRect();
    setPending(dark); // lights go on if it's dark now, off otherwise
    requestToggle(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined);
  };

  return (
    <button
      type="button"
      ref={ref}
      className="lo-switch"
      data-on={lightsOn ? "true" : "false"}
      aria-pressed={dark}
      aria-label={dark ? "Lights on — switch to light mode" : "Lights out — switch to dark mode"}
      title={dark ? "Lights on" : "Lights out"}
      onClick={onClick}
    >
      <span className="lo-switch__plate" aria-hidden="true">
        <span className="lo-switch__screw" />
        <span className="lo-switch__rocker">
          <span className="lo-switch__half lo-switch__half--top" />
          <span className="lo-switch__half lo-switch__half--bottom" />
        </span>
        <span className="lo-switch__led" />
        <span className="lo-switch__screw" />
      </span>
    </button>
  );
}
