@AGENTS.md

# alldystars-web — working notes for Claude

Studio site for alldystars, built with Next.js 16 App Router, React 18, plain CSS and GSAP 3.13. It's hosted on **Vercel** and deploys from `master`. Read `HANDOFF.md` for the full picture: pages, components and open items.

## Commands
- **`npm run dev`:** runs at http://localhost:3000. The user usually has it running already, so check before starting another.
- **`npm run build`:** run it after every change. It must show "Compiled successfully" with no errors before you report work as done.
- **Pushing:** commit and push only when the user asks. They deploy by pushing to `master`; Vercel builds from GitHub.
  - **Never push local `master` as it is.** GitHub's history was wiped on 2026-11-27. Build a fresh commit on top of `origin/master` and push it without force; the exact steps are in README.md, section 2.
- **Project record:** README.md has the overview and the full history of changes. Add a row to its history table after each push.

## Rules for this codebase
- **Site palette:** black and white plus the coral accent `#FF4433` (`--coral-text`). The script blue `#211AE0` (`--indigo-text`) is used sparingly.
  - When the user supplies outside code, map its colours to this palette. Their reds (for example `#E5483D`) become `#FF4433`, and blue-tinted greys become neutral greys.
  - `--coral` and `--indigo-*` are black or charcoal now; don't use them as accents.
- **Fonts:**
  - **Body text:** Open Sauce Sans.
  - **Script words:** Aniyah, which is very wide, so script lines must never wrap; size them in `em` and cap them with `vw`.
  - **Section fonts:** come from `app/fonts.js` as CSS variables, passed through a section's `className`.
- **Fixed header:** 69 px tall, or 91 px at 600 px and below, where the nav pills sit under the logo (there is no hamburger menu). `Header.jsx` publishes the real height as `--header-h` on `<html>`. CSS clears it with `var(--header-h)`, and pinned sections measure `.site-header`. Never hard-code the height.
- **Pinned and scroll-scrubbed sections** (GSAP ScrollTrigger) must:
  - set `scrollBehavior = 'auto'` on `<html>` while mounted, and restore it on unmount;
  - use a function `start` that includes the header height;
  - use `invalidateOnRefresh`;
  - refresh when `document.body`'s height changes;
  - use directional snap;
  - skip pinning under `prefers-reduced-motion`.

  Copy the pattern in `components/ServicesCanvas/ServicesCanvas.jsx`.
- **No transforms on page wrappers:** never put a `transform` on `.page-transition` or another ancestor of fixed or pinned elements.
- **Sideways overflow:** use `overflow-x: clip` (not `hidden`) for sideways bleed, so sticky and pinned sections keep working.
- **Scoped CSS:** each component scopes its CSS under one prefix (`.sc-`, `.sd-`, `.fn-`, `.cl-`, `.hdp-`, `.mc-`, `.pa-`, `.gt-`). Keep new styles scoped the same way.
- **Responsive:** every visual change must work from 320 px phones to 2560 px screens, including phones held sideways. Check for sideways overflow and overlapping text.
- **React 19 under Next 16:** `inert` and other boolean DOM props take `true`/`false`, not `""`.
- **Outside code:** when the user supplies components, read them fully first. Adapt them to the site:
  - **Routes:** the Work page is `/projects`, not `/work`.
  - **Content:** use the site's own copy and its five disciplines (brand, web, graphic, data, business).
  - **Fonts:** Open Sauce Sans and Aniyah, with the section fonts from `app/fonts.js`.
  - **Layout:** clear the fixed header.
  - **Links:** never leave a link pointing at a page that doesn't exist.
- **Reduced motion:** every animated section turns off under `prefers-reduced-motion`, and many Windows PCs report it (Animation effects off). Ask before changing that policy.
- **Read before using Next APIs:** check `node_modules/next/dist/docs/` before using any Next.js API (see AGENTS.md).

## Security
- **Headers:** `next.config.js` sets a Content Security Policy and security headers on every response. A new outside service (script, font, analytics, embed, API called from the browser) must have its domain added to the right CSP directive.
- **Raw HTML:** never render visitor input with `dangerouslySetInnerHTML`. Escape anything that goes into email HTML.
- **Contact attachments:** `ACCEPT` in `ContactLetter.jsx` and `FILE_TYPES` in `app/api/contact/route.js` must match. The route checks each file's real bytes.
- **Dependencies:** run `npm audit` after dependency changes; it should report 0 vulnerabilities. See the Security section in HANDOFF.md.

## Dark mode
- **Both themes:** the site has a light and a dark theme. It's switched by the hanging lamp (768 px and wider) or the header wall switch (phones); see `components/LightsOut/README.md`. Every new or changed section must look right in both themes.
- **How to style for it:** use the tokens (`--bg`, `--fg`, `--muted`, `--line`, or the site's `--paper`/`--ink`, which flip) or add a `:root[data-theme="dark"]` rule to `components/LightsOut/theme.css`. Physical objects (the letter, the cards, the folders, the artboards) stay paper.
- **Opens in light:** the site always opens in light mode (the user asked for this); the device setting isn't followed. The choice is kept in `sessionStorage` for the visit only.
- **Testing:** set `sessionStorage.setItem('alldystars-theme','dark')` in `addInitScript` to test dark mode.

## Page flow
- `components/PageFlow` (mounted in `app/layout.jsx`) carries the reader to the next page when they scroll past the end. The page order is its `PAGES` list; see HANDOFF.md. A new top-level page needs adding there.
- Keep the footer's bottom padding, which holds the "Keep scrolling" cue.

## Work page content
- **Where:** the Work page is `components/WorkTabs` ("Every project, an open tab"; see its README). Its content is `components/WorkTabs/projects.js`. Each case study's cover is in `components/ProjectsArchive/projects.js`. A new project goes in **both** files with the same `id`.
- **Live projects:** each needs `href: "/projects/<id>"`; `app/projects/[slug]/page.jsx` builds the case-study page from the ProjectsArchive entry. On the Work page, a live project also needs a full-page `screenshot`: 1640 px wide, saved as `public/work/<id>/site.webp`, with its real `width`/`height`.
- **Phones:** the Work page keeps projects side by side (a swipeable strip), not stacked; the user asked for this.
- **Sticky:** `html`/`body` use `overflow-x: clip`. Don't change them back to `hidden`, which breaks `position: sticky` (the Work page's pinned browser).
- **Covers:** when the user sends a project screenshot, save it as `public/work/<id>/cover.png`. Set `cover.position` to keep the headline in view, and set `cover.width` and `cover.height` to the image's pixel size: portrait screens (phones, upright tablets) show the whole screenshot at those proportions on the case-study page, and the archive's zoom lands on it.
- **Restart dev after editing `projects.js`:** with `dynamicParams = false`, new project pages 404 until `npm run dev` restarts.
- **Details to confirm:** take the name, category, discipline line and year from the screenshot, and ask the user to confirm them.

## Contact form
- **Live sender:** EmailJS from the browser when the `NEXT_PUBLIC_EMAILJS_*` variables are set. Otherwise it uses `app/api/contact/route.js` (Resend), which prints letters to the terminal in development.
- **Keep lists in sync:** the `SERVICES` list in `ContactLetter.jsx` must match `ALLOWED_SERVICES` in the route.
- **Attachment cap:** 4 MB, because of Vercel's 4.5 MB request limit.

## Verifying work
- **Use real Playwright checks, not assumptions.** Playwright is a dev dependency. Write scripts in the session's scratchpad (not the repo), run them with `NODE_PATH=<repo>/node_modules`, and look at the screenshots.
- **Skip the loader in tests:** add `sessionStorage.setItem('adly-preloaded','1')` via `addInitScript`. To test what a first-time or incognito visitor sees, use a fresh context without it.
- **The first-visit loader** (`components/StringLoader`, mounted in `app/layout.jsx`) draws in a Web Worker so it never drops frames. Read its README before changing it. `window.__stringLoaderStats` reports its frame timings per phase.
- **Report honestly:** say exactly what was and wasn't tested (the browsers, sizes and live site).

## Editing notes
- **Line endings:** files are LF in git, but some are CRLF in the working tree. Scripted edits must preserve each file's line endings.
- **Git Bash paths:** Git Bash rewrites arguments that start with `/`, such as `/services`, into Windows paths. Avoid passing bare URL paths as command-line arguments.
- **Design direction:** the home hero stays centred (eyebrow, headline with a script line, paragraph, two buttons). Don't redesign it into a split layout.
