"use client";

import { useSyncExternalStore } from "react";
import { THEME_COLOR, THEME_KEY } from "./themeConstants";

export { THEME_KEY };

/** Current theme from <html data-theme>, set before first paint by ThemeScript. */
export function getTheme() {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Keep the browser UI colour (phone address bar) in step with the theme. */
export function syncThemeColor(theme = getTheme()) {
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", THEME_COLOR[theme]));
}

/** Apply a theme to the whole site. The choice lasts for this visit (sessionStorage):
    the site opens in light mode again next time. `persist: false` doesn't record it. */
export function applyTheme(theme, { persist = true } = {}) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  syncThemeColor(theme);
  if (persist) {
    try {
      sessionStorage.setItem(THEME_KEY, theme);
    } catch {
      /* storage can be unavailable (privacy modes) — the switch still works */
    }
  }
}

export function hasStoredTheme() {
  try {
    return sessionStorage.getItem(THEME_KEY) != null;
  } catch {
    return false;
  }
}

function subscribe(onChange) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

/** React hook: re-renders whenever the site theme changes. */
export function useDocumentTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => "light");
}

/* The phone switch lives in the header; the engine lives in <LightsOut/>.
   The switch asks for a toggle with this event (detail: { x, y } of the switch). */
export const LIGHTS_EVENT = "alldystars:lights";
export function requestToggle(point) {
  window.dispatchEvent(new CustomEvent(LIGHTS_EVENT, { detail: point }));
}
