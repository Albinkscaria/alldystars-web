# Lights out: site-wide dark mode

On screens 768px and wider, a pendant lamp with a pull cord hangs from the bottom edge of the
header, in the right-hand margin. Pull it (drag, click, Enter or Space) and the bulb flickers
out, darkness closes in from the corners, and the site turns dark. The filament cools to an
ember, and a warm beam with drifting dust falls from the lamp. Pull again and the lights flicker
back on like a tube light.

On phones (767px and narrower) there's no lamp. A small wall light switch sits in the header
instead. Tap it and the rocker flips, and the same flicker closes in on the switch. In the dark,
its little indicator glows amber.

```
components/LightsOut/
├── LightsOut.jsx       the lamp, cord, veil and beam ("use client"); mounted once in app/layout.jsx
├── LightSwitch.jsx     the phone switch; rendered inside components/Header/Header.jsx
├── lightsEngine.js     cord physics, flicker timeline, beam and dust (framework-free)
├── ThemeScript.jsx     the no-flash script in <head> (runs before first paint)
├── themeStore.js       applyTheme(), getTheme(), useDocumentTheme(), requestToggle()
├── themeConstants.js   storage key and browser theme colours
├── theme.css           light/dark tokens and the dark styles for every section
├── lights-out.css      lamp, cord, veil and switch styles (.lo-)
└── index.js
```

There are no new dependencies.

## How it's wired

- **`app/layout.jsx`:**
  - `<html data-theme="light" suppressHydrationWarning>` has `<ThemeScript/>` in `<head>`.
  - `theme.css` is imported.
  - `viewport.themeColor` holds the light browser colour.
  - `<LightsOut/>` sits next to `<PageFlow/>`, inside the mono font wrapper.
- **The phone switch:** `<LightSwitch/>` is in the header, between the logo and the nav. It sends
  `requestToggle({x, y})`, which fires a window event. `LightsOut` hears the event and runs the same
  engine, so the flicker, the saved choice and the beam all live in one place.
- **The hero:** the dot-print hero reads `useDocumentTheme()`. In dark mode its resting dots turn
  dim graphite (`#2b2d31`) instead of soft grey.

### Options (`<LightsOut/>` props)

| Prop | Default | |
| --- | --- | --- |
| `drop` | `40` | px from the bottom of the header to the lamp shade (before scaling) |
| `right` | centred in the 5vw side margin | distance from the right edge, any CSS length |
| `beam` | `0.8` | strength of the warm beam in dark mode; `0` turns it off |
| `sound` | `false` | a soft synthesised click on pull (no audio file) |
| `hint` | `true` | the vertical "Pull for lights out" label, shown only while the lamp is big enough to read it |

## Lamp size

The lamp is scaled (`--lo-s` in `lights-out.css`) so it hangs in the page's side margin rather than
over the content:

| Width | Scale |
| --- | --- |
| 2400px and wider | 1 |
| 1920–2399px | 0.85 |
| 1500–1919px | 0.7 |
| 1100–1499px | 0.6 |
| 768–1099px | 0.5 |

The bead keeps a large grab area at every scale.

## Dark styles

`theme.css` flips the site's own tokens (`--paper`, `--ink`, `--ink-soft`, `--muted`, `--line`), so
most sections follow automatically. It then adds dark styles for:

- the header;
- the footer;
- the hero;
- the manifesto cards;
- the metrics and process sections;
- the About page;
- the founders;
- the Services canvas;
- the archive;
- the case-study pages;
- the contact letter;
- the 404 page;
- the first-visit loader (components/StringLoader);
- the page-flow sheet.

Page backgrounds and text flip. Physical objects stay paper, so they look like objects on a dark desk:

- the contact letter and envelope;
- the manifesto card backs;
- the archive folders;
- the Services artboards.

For any new section, use the tokens and it will switch by itself:

```css
.my-section { background: var(--bg); color: var(--fg); border-color: var(--line); }
.my-section p { color: var(--muted); }
```

Or add dark overrides in `theme.css`:

```css
:root[data-theme="dark"] .my-section { background: #0b0b0c; color: #f2f2f3; }
```

The tokens are `--bg`, `--surface`, `--fg`, `--text`, `--muted`, `--faint`, `--line`, `--red`, plus the
site's own `--paper`, `--ink` and `--ink-soft`.

In JavaScript (for a canvas, for example), import `useDocumentTheme` from `@/components/LightsOut`.
`const theme = useDocumentTheme()` then returns `"light"` or `"dark"`.

## How it behaves

- **Opening the site:** it always opens in light mode. The device's dark-mode setting isn't followed,
  so dark mode only comes on when the visitor pulls the lamp or flips the switch.
- **After they switch:** the choice lasts for that visit. It's stored in `sessionStorage` under the key
  `alldystars-theme`, so it holds across pages and reloads in that tab, but a new tab or a new visit
  opens in light again. It's applied before the first paint, so there's no flash. The browser colour
  (the phone address bar) follows the theme. An old `localStorage` value from an earlier version is
  cleared.
- **Pull:** drag the bead down past about 34px and let go. A short drag springs back without switching.
  A click does a quick tug. With the keyboard, Tab to the bead, then press Enter or Space.
- **Phones:** tap the wall switch.
- **Screen readers:** the bead and the switch are real `<button>`s with `aria-pressed` and a label
  ("Lights out — switch to dark mode" / "Lights on — switch to light mode").
- **Reduced motion:** the theme switches instantly, with no flicker, sway or dust. The beam is static.
- **Resizing across 768px:** the lamp and the switch swap over. The beam only exists while the lamp is on screen.
- **Performance:** animation frames run only while something moves. The dust runs at about 30fps in
  dark mode, pauses when the tab is hidden, and draws to a canvas at no more than 1.5× resolution.
- **Print:** the lamp and the switch are hidden.
