import { THEME_COLOR, THEME_KEY } from "./themeConstants";

/**
 * Put this inside <head> in app/layout.jsx. It runs before the first paint, so the
 * page never flashes the wrong theme. The site always opens in light mode; dark only
 * comes on when the visitor pulls the lamp / flips the switch, and that choice lasts
 * for the visit (sessionStorage: pages and reloads in that tab), not the next visit.
 * (Next's guide: "How to prevent flash before hydration" › Themes.)
 */
const code = `(function(){try{var k=${JSON.stringify(THEME_KEY)};try{localStorage.removeItem(k);}catch(e){}var d=sessionStorage.getItem(k)==="dark";var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.style.colorScheme=d?"dark":"light";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",d?${JSON.stringify(THEME_COLOR.dark)}:${JSON.stringify(THEME_COLOR.light)});}catch(e){document.documentElement.dataset.theme="light";}})();`;

export default function ThemeScript() {
  return <script id="alldystars-theme" dangerouslySetInnerHTML={{ __html: code }} />;
}
