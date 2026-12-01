import { SESSION_KEY } from "./stringLoaderConstants";

// Goes in <head>. It runs before first paint and decides whether the loader
// shows on this visit, so returning pages never flash it.
// Add ?intro to any address to play it again in the same tab.
export default function StringLoaderScript() {
  const key = JSON.stringify(SESSION_KEY);
  const code = `(function(){var d=document.documentElement;try{if(/[?&]intro(=|&|$)/.test(location.search))sessionStorage.removeItem(${key});if(sessionStorage.getItem(${key}))d.setAttribute("data-sl-skip","");else d.setAttribute("data-sl-active","");}catch(e){d.setAttribute("data-sl-active","");}})();`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
