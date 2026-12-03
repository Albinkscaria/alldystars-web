# alldystars-web — handoff

Studio website for **alldystars**, a design studio run by Joyal K Scaria (design) and Albin K Scaria (development).

**Stack:** Next.js 16 (App Router), React 18, plain CSS (one stylesheet per page or component) and GSAP 3.13 for scroll animation. There's no CSS framework and no TypeScript.

**Hosting:** **Vercel**, deployed from the `master` branch of `github.com/Albinkscaria/alldystars-web`. Every push to `master` deploys.

> `README.md` is the project record: an overview, how to push after the GitHub wipe, and the full history of changes. This file holds the technical detail.

---

## Current state at a glance

| Page | Route | What's on it |
|---|---|---|
| Home | `/` | dot-matrix hero → "Every card has two sides" manifesto (two tilting business cards) → "Five disciplines" dot section (pinned) → "The tools behind the work." glass tools bar (`components/GlassTools`, 9 tools) → metrics → design-process timeline (scroll-scrubbed) → footer |
| Services | `/services` | Dot-matrix hero with a 5-link index → "design canvas" section (pinned, camera flies between 5 artboards) → CTA block → footer |
| About | `/about` | Hero → statement → vision quote → "names as windows" founders section (pinned) → CTA → footer |
| Contact | `/contact` | "Write us a letter" form (fill-in-the-blank letter that folds into an envelope and drops into a slot) → footer |
| Work | `/projects` | "Every project, an open tab" (`components/WorkTabs`): a browser window pinned with CSS sticky on desktop, whose tabs are the projects and whose full-page screenshots scroll inside it; a swipeable strip of cards on phones. Live projects: **CBSE Maths World** and **Bridgeway International** (both Web). Bridgeway is a stand-in name: the client's real name was removed from the text and painted out of both screenshots (`public/work/bridgeway-international/`). |
| Case study | `/projects/<id>` | One page per **live** project: full-screen cover with a **Close ×** button (also Esc), then "case study coming soon". Other ids 404. |
| 404 | any unknown route | Custom not-found page |

Everything is responsive and was checked in Chrome from 320 px phones to 2560 px monitors. It hasn't been checked in Safari or Firefox, or on real devices.

---

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build: run this before every push
```

**Phones on the LAN:** `next.config.js` allows dev requests from `192.168.1.69`. If the machine's IP changes, add the new one there.

---

## ⚠️ Open item: the contact form doesn't deliver on the live site yet

**Live site:** letters go through **EmailJS** from the browser, but only once these three variables are set in **Vercel → Settings → Environment Variables** and the site is **redeployed**. They're inlined at build time, so a redeploy is required.

```
NEXT_PUBLIC_EMAILJS_SERVICE_ID
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY
```

**EmailJS template:** it must use these variables. Set **Reply To** to `{{email}}`.

```
{{name}} {{company}} {{email}} {{services}} {{idea}} {{postscript}}
```

**Attachments:** while EmailJS is on, the "Clip a brief" option is hidden, because the free plan caps each send at 50 KB.

**Without those variables** the form posts to `app/api/contact/route.js`, which emails through **Resend**:
- **Variables:** it needs `RESEND_API_KEY` and `CONTACT_TO`, plus optional `CONTACT_FROM`.
- **No key, development:** the letter is printed in the terminal.
- **No key, production:** the route answers 503, and the letter folds back with "It didn't go through".

**Switching to Resend:** remove the EmailJS variables and add `RESEND_API_KEY` and `CONTACT_TO`. Attachments then work, up to 4 MB, because Vercel's request limit is 4.5 MB.

**Debugging live failures:** a failed send logs EmailJS's reason in the browser console.

---

## Where things live

```
app/
  layout.jsx            root layout: Open Sauce Sans (@fontsource) + globals.css; ThemeScript in <head>,
                        theme.css, and the site-wide PageFlow + LightsOut
  globals.css           design tokens, header (pill nav at every width), CTA block, footer
  fonts.js              next/font definitions shared by the sections (see Fonts)
  template.jsx          page fade-in wrapper (opacity only; see Gotchas)
  page.jsx + Home.css   home; also holds the metrics and process timeline (the tools list is `components/GlassTools/tools.js`)
  services/             page.jsx + Services.css
  about/                page.jsx (metadata + fonts) → AboutContent.jsx (client) + About.css
  contact/              page.jsx (EmailJS sender + cursor) + Contact.css
  projects/             Work page (page.jsx + Projects.css) → WorkTabs
  projects/[slug]/      case-study page for each live archive file (static, dynamicParams = false)
  api/contact/route.js  Resend email route (honeypot, rate limit, validation)
components/
  Header/, Footer/      shared chrome (Footer uses FloatingDock for the social icons)
  StringLoader/         first-visit loader on every page (layout): a string-art star writes the logo, which flies into the header; drawn in a Web Worker
  HeroDotPrint/         dot-matrix hero (home + services). artwork.js = the hidden picture
  ServicesDots/         home "Five disciplines": ~2,600 canvas dots morph between shapes
  ServicesCanvas/       services "design canvas"; artboards/*.js hold each artboard's markup
  FoundersNames/        about founders: names in Anton, portraits revealed through letters
  ContactLetter/        contact letter form + letterMotion.js (fold, envelope, slot)
  ManifestoCards/       home manifesto: front/back business cards; useCardTilt.js = mouse tilt
  WorkTabs/             Work page "Every project, an open tab"; projects.js = the content
  ProjectsArchive/      case-study covers (projects.js) + ArchiveCover; the old archive section
  PageFlow/             scroll past the end of a page → the next page
  LightsOut/            dark mode: hanging lamp (768px+), header wall switch (phones), theme.css
public/
  images/tech/*.svg     glass tools bar logos (Devicon v2.16.0 + hand-drawn Tableau/Power BI)
  founders/*.webp       founder portraits (1200×1560, upscaled from small originals)
  services/*.webp       images used inside the services artboards
  images/fonts/Aniyah.ttf, fonts/open-sauce-sans-400.woff
```

---

## Design system

**Colours:** black and white, with one accent. Tokens are in `globals.css`.
- **Ink, paper and greys:** `--ink #0A0A0A`, `--paper #FFF`, `--paper-dim #F0F0F0`, `--ink-soft #454545`, `--muted #7A7A7A`.
- **Accent:** `--coral-text #FF4433`. It's the only red. It's used for numbers, script words, small marks and section accents.
- **Script blue:** `--indigo-text #211AE0` is used for script words on About and in the hero print colours.
- **Old token names:** `--coral` and `--indigo-*` keep their old names but are **black or charcoal** now, so don't use them for colour accents.
- **Section colours:** each section scopes its own `--xx-*` variables (for example `--sc-red`, `--fn-red`, `--cl-red`), all set to the palette above.

**Fonts:**
- **Site-wide:** Open Sauce Sans for text, and **Aniyah** (self-hosted, `@font-face` in globals.css) for script words.
- **Section fonts** come from `app/fonts.js` as CSS variables, passed to each section through `className`:
  - **Crimson Text** — `--font-crimson`
  - **Inter** — `--font-inter`
  - **JetBrains Mono** — `--font-mono`
  - **Anton** — `--font-anton`, used for the founder names
  - **Pinyon Script** — `--font-script`, the handwriting in the contact letter
  - Anton is also the sample-cover poster type in the Work archive.

  Aniyah's swashes are too wide to sit inside the letter's lines, which is why the letter uses Pinyon Script.


**Header:** the site header is **fixed**. It is **69 px** tall, or **91 px** at 600 px and below, where the pills wrap under the logo. `Header.jsx` writes the measured height to `--header-h`. Every hero or pinned section clears it with `var(--header-h)` or by measuring `.site-header`.

---

## Security

What protects the site, and what to keep in mind when changing it.

- **Dependencies:** Next.js is on 16.4.6 or later. 16.3.1 had published critical flaws, including remote code execution through the image optimizer. Run `npm audit` before each release; it should report 0 vulnerabilities.
- **Security headers** (`next.config.js`) go on every response:
  - a Content Security Policy that allows scripts, styles, fonts and images only from this site, and network requests only to this site and EmailJS;
  - `frame-ancestors 'none'` and `X-Frame-Options: DENY` against clickjacking;
  - `nosniff`;
  - a strict referrer policy;
  - a Permissions-Policy that turns off the camera, microphone, location and payment;
  - `Cross-Origin-Opener-Policy`;
  - HSTS.

  `X-Powered-By` is turned off. The policy follows Next's "without nonces" guide, so pages stay static. **When adding a new outside service** (analytics, embeds, fonts from a CDN), add its domain to the matching directive or the browser will block it.
- **Contact API** (`app/api/contact/route.js`):
  - **Who and what:** accepts same-site requests only (checks `Origin`), checks content type and size before reading the body, and rate-limits per IP.
  - **Text fields:** length-capped, with control characters and invisible text-direction characters stripped. The email address is strictly validated.
  - **Services:** whitelisted against the fixed list.
  - **Attachments:** only PDF, PNG, JPEG, WebP, TXT, MD, DOCX, PPTX and Keynote. Each is checked against its real file bytes, and the filename is cleaned. The list must match `ACCEPT` in `ContactLetter.jsx`.
  - **The email itself:** everything in the HTML email is escaped.
- **Raw HTML** (`dangerouslySetInnerHTML`) is only used for hard-coded icons, artboards and the theme script, never for anything a visitor sends. Keep it that way.
- **Secrets:** none in the code or in the git history. `RESEND_API_KEY` lives only in Vercel's environment variables. `NEXT_PUBLIC_*` values are public by design.
- **Outside the code (do these in the dashboards):**
  - **EmailJS** (its IDs are public, so anyone can call it):
    - in Account → Security, restrict allowed domains to the site's domain;
    - set a rate limit;
    - consider reCAPTCHA;
    - keep the template on `{{double}}` braces so values are escaped, never `{{{triple}}}`.
  - **Resend:** use an API key with "Sending access" for the one domain only.
  - **GitHub:** turn on Dependabot alerts, and two-factor sign-in on GitHub and Vercel.

## Dark mode ("Lights out")

Everything is in `components/LightsOut/`. Its `README.md` has the full detail.

- **The switch:**
  - **768 px and wider:** a pendant lamp hangs from the bottom edge of the header, in the right-hand margin. It's scaled to fit the 5vw margin. Pull the cord, click it, or press Enter or Space on the bead.
  - **Phones (767 px and narrower):** a wall light switch sits in the header instead (`LightSwitch.jsx`). At 600 px and narrower it's at the right of the logo row; from 601 to 767 px it's just before the nav pills.
- **The transition:** the bulb (or the switch) flickers, darkness closes in from the corners, and in dark mode a warm beam with dust falls from the lamp. There's no beam on phones.
- **Opens in light:** the site always opens in light mode, whatever the device's setting, at the user's request. Dark mode is only switched on with the lamp or switch. The choice lasts for the visit: it's stored in `sessionStorage` (`alldystars-theme`), so it holds across pages and reloads in that tab, and a new visit opens light again. `ThemeScript` applies it in `<head>` before first paint, so there's no flash. `suppressHydrationWarning` is on `<html>`, following Next's "Preventing flash before hydration" guide.
- **Dark styles:** `theme.css` flips the site tokens (`--paper`, `--ink`, `--ink-soft`, `--muted`, `--line`) and adds dark styles for every section. Physical objects stay paper: the contact letter and envelope, the manifesto card backs, the archive folders and the Services artboards. The script blue (`--indigo-text`) becomes a lighter indigo (`#9c97ff`) so it reads on black.
- **New sections:** use the tokens (`var(--bg)`, `var(--fg)`, `var(--muted)`, `var(--line)`) or add a `:root[data-theme="dark"] .x { … }` rule to `theme.css`. Check them in both themes.
- **Reduced motion:** switches instantly, with no flicker or dust.

## Page flow (scroll past the end → next page)

`components/PageFlow/PageFlow.jsx` is mounted once in `app/layout.jsx`, so it survives route changes.

- **Order:** Home → Work → Services → About → Contact, then back to Home. A case study flows to the next live case study, and the last one flows on to Services. The order is the `PAGES` list in that file; unknown routes (404s) get no flow.
- **Gesture:** at the very bottom of a page, extra scrolling (wheel or trackpad, touch drag, ↓ / PageDown / Space) slides a light sheet (`#f4f4f4`, rounded top, small grip) up from the bottom edge, following the gesture. Pause for about 0.65 s and it slides back; pull about 380 px of wheel, or about 20% of the screen by touch, and it goes. Timings (`COVER_MS`, `REVEAL_MS`, `PULL_PX`) are at the top of the file.
- **No accidental jumps:** a wheel gesture only counts if it *starts* at the bottom, so trackpad momentum never tips into the next page. Scrolling inside a box that can still scroll is ignored.
- **The animation:** the sheet glides up to fill the screen (0.42 s), and the next page starts loading halfway up, while the sheet already hides about 95% of the screen. As soon as the new page has painted, and the scroll gesture that started it has stopped (so a trackpad glide or finger fling can't scroll the new page), the page jumps to its top and the sheet fades (0.3 s). No page name or other text is shown. The slide and the fade are Web Animations of transform and opacity, which the browser runs off the main thread, so they stay smooth while the page loads.
- **Reduced motion:** it navigates without the sheet.
- **Footer:** the footer has 84 px of bottom padding to hold the "Keep scrolling" cue.

## How the big interactive sections work

All four pinned sections follow the same pattern:
1. A pure `render(t)` or engine function draws everything from a single number.
2. A GSAP ScrollTrigger maps scroll position to that number.

That's why scrolling backwards, reloading mid-section and resizing all land on exactly the same frame.

- **Pinning below the header:** each section measures `.site-header` and pins below it, using `start: () => \`top ${headerH}px\``.
- **Smooth scroll:** each sets `document.documentElement.style.scrollBehavior = 'auto'` while mounted, because the site's `html { scroll-behavior: smooth }` makes snapping stutter. It restores the old value on unmount.
- **Directional snap:** snap stops are spaced widely, so a "nearest stop" snap would drag ordinary scrolls back.
- **Re-measuring:** a `ResizeObserver` on `document.body` calls `ScrollTrigger.refresh()` when the page height really changes, for example after fonts or images load.
- **Reduced motion:** with `prefers-reduced-motion`, nothing pins or scrubs, and the buttons switch states instantly.
- **Full text for assistive tech:** every section has a visually hidden block with the complete text for screen readers and search engines.

Specific behaviour:
- **HeroDotPrint:** Canvas 2D. `artwork.js` draws a greyscale picture: white means big, bright dots and black means none. Edit that function to change what the cursor reveals. It has a separate phone layout.
- **ServicesDots (home):** the shapes live in `shapes.js`. It moves one discipline per scroll step.
- **ServicesCanvas (services):** the timeline is in `canvasEngine.js`. `/services#brand|web|graphic|data|business` deep-links to an artboard; the home page's "Explore …" links use these.
- **FoundersNames (about):** `namesEngine.js` measures glyph stems on a canvas and stacks the layout on phones and portrait tablets. It doesn't pin on screens under 500 px tall.
- **ManifestoCards (home):** no GSAP. One IntersectionObserver plays a CSS entrance once; the cards tilt toward a mouse (`useCardTilt.js`). The card stage is sized in `cqi`, so it keeps its proportions at every width; phones stack the cards.
- **WorkTabs (Work page, "Every project, an open tab"):** full detail is in `components/WorkTabs/README.md`.
  - **Content:** `components/WorkTabs/projects.js`. Live projects need `href: /projects/<id>` and a full-page `screenshot` (1640 px wide, in `public/work/<id>/site.webp`).
  - **Desktop:** a browser window pinned with CSS sticky. Scroll moves through the tabs and the screenshot scrolls inside the window.
  - **Phones, tablets and reduced motion:** the projects sit side by side, as a tab row over a swipeable strip of cards (scroll snap), not a stacked list.
  - **Sticky depends on the page's overflow rule:** `html`/`body` use `overflow-x: clip`; `overflow-x: hidden` on both breaks sticky.
  - **Closing a project:** "Open case study" stores the id in `sessionStorage` (`pa-opened`), so the case study's Close goes *back* to the same spot.
- **ProjectsArchive:** no longer the Work page, but still used by the case studies. `components/ProjectsArchive/projects.js` holds each case study's `cover`, and `app/projects/[slug]/page.jsx` builds one page per `live` entry. A new project goes in **both** projects files.
  - **Adding a project from a screenshot:**
    1. Save the image to `public/work/<id>/cover.png`.
    2. Add a `live` entry to `projects.js` with `cover.src`, `alt` and an optional `position` (CSS object-position: which part shows when the cover crops it).
    3. **Restart `npm run dev`.** With `dynamicParams = false`, the project pages are only listed at startup, so a new project 404s until the restart.
    4. Keep one drawer of 5: replace a sealed placeholder rather than adding a 6th, or the red folder ends up alone in a second drawer.
  - **Covers:** real covers get a dark fade behind the title, on the case-study hero and in the zoom, so the title reads over a busy screenshot.
- **ContactLetter:**
  - `/contact?service=<slug>` pre-ticks a service; the Services page's "Start a … project" links use this.
  - On screens over 900 px, a sealed "fresh letter" envelope appears after delivery.
  - The services list must match `ALLOWED_SERVICES` in the API route.

---

## Gotchas learned the hard way

- **Fixed positioning:** don't give `.page-transition`, or any ancestor of the header or a pinned section, a `transform`. It turns `position: fixed` into positioning relative to that ancestor.
- **Sideways scrolling:** `.page-transition` uses `overflow-x: clip`, not `hidden`, because `hidden` breaks sticky and pinned sections. It stops decorative bleed (glows, tilted cards) from letting phones scroll sideways.
- **Script headlines:** script lines (Aniyah) must never wrap, or their swashes run through the next line. The heroes size these lines in `em` and cap them with `vw` so they fit the screen.
- **Reduced motion is common on PCs:** Windows' *Animation effects* setting (Settings → Accessibility → Visual effects), "Adjust for best performance", Remote Desktop and many office PCs report `prefers-reduced-motion`. The site then switches every scroll animation off. If someone says "animations don't work on my PC", check that first. Keeping scroll-driven animation on for them is an open decision (see Known gaps).
- **`inert` with React 19:** Next 16 runs React 19, where `inert` is a boolean. Pass `true`, not `""`, or it's treated as off.
- **Testing first visits:** the loader (`components/StringLoader`) stores `adly-preloaded` in `sessionStorage`, so it plays once per tab on whichever page is opened first. Incognito windows always see it. Test fresh visits with a clean browser context.
- **Line endings:** files are LF in git. The working tree has CRLF in places, so expect "LF will be replaced by CRLF" warnings. They're harmless.
- **Vercel limits:** request bodies over 4.5 MB fail, which is why the attachment cap is 4 MB. Netlify Forms was tried and removed, because the site runs on Vercel.

---

## Known gaps and ideas

- **Contact form:** needs EmailJS or Resend set up on Vercel; see the section above.
- **Work page content:** two real projects so far, each with a case-study page that still says "coming soon". Each needs a description and more images. Two sealed placeholders remain (Graphic, Data).
- **Reduced motion:** decide whether scroll-driven animations should stay on for visitors whose PC reports reduced motion (only self-playing effects would switch off).
- **Founder photos:** upscaled from 536 px originals. Original camera photos at 1200 px or wider would look sharper.
- **Tableau and Power BI logos:** simplified drawings. Replace `public/images/tech/tableau.svg` and `powerbi.svg` with the official assets if needed.
- **Favicon:** none, so `/favicon.ico` returns 404.
- **Social links:** the footer's Instagram (`instagram.com/alldystars_`) and LinkedIn (`linkedin.com/company/alldystars`) links are in `components/Footer/Footer.jsx`.
- **Browser and device coverage:** not tested in Safari or Firefox, or on real phones (especially touch scrolling on the pinned sections).

---

## Recent history (newest first)

| Commit | Change |
|---|---|
| `54555ed` | Glass tools: swipe hint on phones (pushed as fresh commits after the GitHub wipe; see README.md) |
| `646bbc2` | Home: glass tools bar replaces the tech cards |
| `30c84b8` | Header logo in its original colours, twice the size |
| `e7fa402` | Fresh commit of the whole site on top of the wiped repo (adds StringLoader, WorkTabs) |
| `9458f02` | Work page "archive" with the first two projects, case-study pages with Close, home manifesto cards, marquee strip removed |
| `7b17d77` | HANDOFF.md and CLAUDE.md |
| `b75b3bb` | Dot-matrix hero replaces the background videos (videos deleted) |
| `9eb7b6f` | Contact form sends through EmailJS |
| `12271c3` | Back to the `/api/contact` route for Vercel; 4 MB attachments |
| `92fc917` | Smoother letter fold and drop |
| `946a101` | Tableau and Power BI tech cards; full-width footer wordmark; centred footer links |
| `7ee46d0` | "Names as windows" founders section; "Write us a letter" contact page |
| `149750d` | Services design canvas, home dot section, process timeline, responsive pass |
