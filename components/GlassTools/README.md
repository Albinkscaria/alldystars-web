# Glass tools bar

The home page's "The tools behind *the work.*" section (it replaced the nine dark tech cards). The tools sit in one frosted glass bar with a drop of coral ink sealed inside it. The ink flows like liquid to whichever tool is hovered, focused or tapped, and small droplets catch up and merge back in. The tool brightens, its group label turns coral, and the line underneath describes it.

There are no dependencies: plain React, CSS and a small spring engine for the ink.

```
components/GlassTools/
├── GlassTools.jsx     the section (client component)
├── inkEngine.js       the liquid ink: a drop + 4 droplets on springs
├── tools.js           the tools, their groups, logos and one-line descriptions
├── glass-tools.css    scoped under .gt-
└── index.js
```

Mounted in `app/page.jsx` as `<GlassTools className={mono.variable} />`. The class passes JetBrains Mono through for the labels.

## Content

- **Editing the tools:** add, remove or reorder them in `tools.js`. Keep the tools of each group next to each other, because the group labels above the bar are built from runs of neighbouring tools.
- **Logos:** they are the site's own files in `public/images/tech/*.svg`.
- **Props:**
  - `featured` (default `"figma"`): the tool the ink rests on.
  - `eyebrow`, `titleTop` and `titleScript`: the heading text.
  - `tools`: the list of tools.

## Site rules it follows

- **Palette:** the theme tokens (`--paper`, `--ink`, `--muted`, `--ink-soft`, `--line`), with coral `#FF4433` for the accent and the ink.
- **Dark mode:** the glass and light values are in `components/LightsOut/theme.css` (`:root[data-theme="dark"] .gt`).
- **Script line:** "the work." is set in Aniyah on its own line, with room for its loops above and below. It never wraps, because its size is capped by the screen width.
- **Overflow:** the section uses `overflow-x: clip`.

## Behaviour

- **Entrance:** runs once, when the section scrolls into view.
  - The headline rises word by word.
  - The glass "condenses" as the dot paper behind it blurs.
  - The logos arrive from left to right, and the ink swells in behind the featured tool.
- **Pointer and keyboard:**
  - Hovering previews a tool, and leaving the bar returns to the selected one.
  - Clicking, tapping or keyboard focus selects a tool.
  - The tools are a proper tab list: Arrow keys, Home and End move between them.
- **Under 900 px:** the bar becomes a swipeable strip, and the selected tool scrolls to the centre. The group labels are hidden.
- **Swipe cue:** this shows only while the strip is wider than the screen, which the component checks itself; desktop never sees it.
  - **Label:** "‹ Swipe for all tools ›" sits under the bar, with a small coral indicator that follows the strip's position.
  - **Fades:** soft fades appear on the sides that have more tools.
  - **Nudge:** the strip nudges once after the entrance.
  - **After a swipe:** the words fade out and the indicator stays.
  - **Flags:** the section carries `data-scrolls`, `data-more-left`, `data-more-right` and `data-swiped`.
- **Reduced motion:** there is no entrance, no sheen and no animation loop. The ink jumps instead of flowing.
- **Performance:** the ink is five SVG circles under one goo filter, and its loop runs only while the section is on screen.
