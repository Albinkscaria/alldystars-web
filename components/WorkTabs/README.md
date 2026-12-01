# Work: "Every project, an open tab"

This is the Work page (`/projects`) as a browser window. Every project is a tab. Scrolling, or clicking
a tab, types the address, runs the loading bar, and scrolls the live site inside the window, while the
project story changes on the left. Sealed projects are locked tabs with tape. The last tab is a
"New Tab" that invites the visitor's brand.

```
components/WorkTabs/
├── WorkTabs.jsx     the section ("use client"): pinned browser (desktop) + side-by-side cards (phones)
├── projects.js      ← the content
├── work-tabs.css    styles, scoped to .wt-
└── index.js
public/work/<id>/site.webp   full-page screenshots (1640px wide)
```

The page itself is `app/projects/page.jsx`:

```jsx
<WorkTabs className={mono.variable} />
```

The section renders the page's `<h1>` and clears the fixed header with `var(--header-h)`. Its dark-mode
styles are in `components/LightsOut/theme.css`. Each project's "Open case study" link goes to
`/projects/<id>`. That case-study page and its cover come from `components/ProjectsArchive/projects.js`.

## Adding a project

1. **Here (`projects.js`):** add a `live` entry with:
   - `href: "/projects/<id>"`;
   - a full-page `screenshot` (see below);
   - `host`, `tab`, `favicon`, `tags`, `description` and `meta`.
2. **In `components/ProjectsArchive/projects.js`:** add the same `id` with its `cover` (`src`, `position`,
   `width`, `height`), so the case-study page exists.
3. Restart `npm run dev`. With `dynamicParams = false`, a new case-study page returns 404 until you do.

**Sealed project:** set `status: "sealed"`, and add:
- `host` (use █ blocks to redact it);
- `hostNote`;
- `seal` (the tape text);
- `message`;
- `note`;
- `glow` (three colours for the blurred hint; use the site palette).

To reveal it later, change it to `"live"` and add `href` and `screenshot`.

**The New Tab** (the last tab) is set up in `WORK.newTab`.

### Full-page screenshots

1. Open the site in Chrome at **820px wide** (DevTools → device toolbar → Responsive → 820).
2. Go to DevTools → ⋮ → **Capture full size screenshot** at 2× device pixel ratio. That gives an image 1640px wide.
3. Convert it to `.webp` (quality around 85) and save it as `/public/work/<id>/site.webp`.
4. Set `width` and `height` in `projects.js` to the image's real pixel size.

## Behaviour

**Desktop (1024px and wider, motion allowed)**
- **Pinning:** the section pins with CSS `position: sticky`, for about 0.9 screens of scroll per tab.
  Scrolling moves through the tabs. Within a live tab, the screenshot scrolls from top to bottom.
- **Tabs:** clicking a tab (or the **+**) smoothly scrolls the page to that tab. The arrow keys, Home and End
  move between tabs.
- **Each switch:**
  - the address types itself and a coral loading bar runs;
  - the page fades up and the left column changes line by line;
  - sealed tabs land their tape;
  - the New Tab types "yourbrand.com" and pulses "Start a project".
- **Tilt:** the browser leans gently towards the cursor (mouse or trackpad only).

**Phones, tablets and reduced motion: side by side, not stacked**
- **Layout:** a row of tabs sits over a swipeable strip of browser cards (CSS scroll snap). Each card carries its
  project info, and the next card peeks in on the right. Tablets show two cards at a time.
- **Moving between cards:** swipe the strip, tap a tab, or use the ← → buttons. The tabs, dots and counter follow.
- **The live site:** in the active card it scrolls slowly up and down; this is off under reduced motion.

**Open case study** leaves a note, so the case page's **Close** returns to the same spot on this page.

## Things to keep

- **The page's overflow rule.** `html`/`body` use `overflow-x: clip` (in `app/globals.css`).
  `overflow-x: hidden` on both silently breaks `position: sticky`, and with it the pinned browser.
- **The title's size cap.** The script line ("an open tab.") is about 7.7× the font size wide with its
  swash, so the desktop title size is capped by its column (`100cqi / 8.1`) and is never cropped.
- **Room for the script's loops.** Aniyah's loops reach about 1.4em above the baseline and 0.6em below.
  Script words carry `.wt-ink` (and `.wt-ink--desc` when they have g, j, p, q, y or f), which makes
  them inline blocks tall enough to hold their loops, so they never run into the line above.
- **The typed text.** The address bar and the New Tab's search field are filled only by code. React never
  renders text inside them, because the two writing to the same element can crash on navigation.
