# alldystars-web: project record

Use this file to pick the project up again in a new session. It covers what the project is, how it's built and deployed, the rules to follow, and every change made so far.

**To resume work**, start a new session with:

> Read README.md, HANDOFF.md and CLAUDE.md, then continue.

| File | What it holds |
|---|---|
| **README.md** (this file) | Overview, how to deploy, and the full history of changes |
| **HANDOFF.md** | Deep technical detail: every page and component, the contact form, security, dark mode, gotchas |
| **CLAUDE.md** | Working rules for Claude Code (palette, fonts, header, pinned sections, testing) |
| `components/*/README.md` | Per-component detail for StringLoader, WorkTabs, GlassTools and LightsOut |

*Last updated: 2026-12-02.*

---

## 1. The project

**alldystars** is a design studio run by **Joyal K Scaria** (design) and **Albin K Scaria** (development). This repo is the studio's website.

- **Live site:** https://alldystars-web.vercel.app
- **GitHub:** `github.com/Albinkscaria/alldystars-web`, branch `master`
- **Vercel:** team `codemaka-s-projects`, project `alldystars-web`. Every push to `master` deploys to production automatically.
- **Local folder:** `C:\Users\Albin\Downloads\alldystars-web - Copy`

**Stack:**
- **Framework:** Next.js **16.4.6** with the App Router. It runs a bundled React 19, although `package.json` lists React 18.
- **Styling:** plain CSS, one stylesheet per page or component, each scoped under its own class prefix. There's no CSS framework and no TypeScript.
- **Animation:** GSAP 3.13 with ScrollTrigger.
- **Testing:** Playwright, a dev dependency, used for the visual checks.

**Disciplines** (used across the site's copy): brand, web, graphic, data, business.

---

## 2. Running, building, deploying

```bash
npm install
npm run dev     # http://localhost:3000 (usually already running)
npm run build   # must show "Compiled successfully" before any push
```

**Phones on the local network:** `next.config.js` allows dev requests from `192.168.1.69`.

### ⚠️ How to push: the GitHub history was wiped

On **2026-11-27**, at the owner's request, the GitHub repo was force-pushed to a single empty commit (`a7170da`), removing all old code and history from GitHub.

- **Local `master`** still has the full old history (24 commits). **Never push local `master` as it is**, or the old history goes back on GitHub.
- **Backups:** `C:\Users\Albin\Downloads\alldystars-web-backup-2026-11-27.bundle`, and the local tag `backup-before-wipe` (which points at `1da42cd`).
- **Push method:** build a fresh commit from the current working tree on top of `origin/master`, then push it with **no force**:

```bash
git fetch origin
export GIT_INDEX_FILE="$(pwd)/.git/tmp-push-index"
git read-tree origin/master && git add -A && TREE=$(git write-tree)
rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
git diff --stat origin/master $TREE          # check that only the expected files changed
SHA=$(git commit-tree $TREE -p origin/master -m "message")
git push origin $SHA:refs/heads/master
```

Local `master` keeps showing "ahead 24, behind N". That's expected; don't try to fix it.

**Checking a deploy:**

```bash
gh api repos/Albinkscaria/alldystars-web/commits/<sha>/status
```

Wait until this reports "Deployment has completed". Per-deploy Vercel URLs need a Vercel login; use the public production URL above to check the result. If a change seems missing, hard-refresh with Ctrl+Shift+R.

---

## 3. The site today

| Page | Route | Sections |
|---|---|---|
| Home | `/` | Dot-matrix hero → "Every card has two sides" manifesto cards → "Five disciplines" dot section (pinned) → **"The tools behind the work." glass tools bar** → metrics → design-process timeline → footer |
| Work | `/projects` | "Every project, an open tab" (`WorkTabs`): a pinned browser window on desktop, and a swipeable strip on phones. Live projects are **CBSE Maths World** and **Bridgeway International**. The second is shown as **Bridgeway International**, a stand-in name: the client's real name was removed from the text and painted out of both screenshots. |
| Case study | `/projects/<id>` | Full-screen cover with Close (×/Esc), then "coming soon". Only live ids exist; others 404. |
| Services | `/services` | Dot-matrix hero with a five-link index → "design canvas" (pinned, the camera flies between 5 artboards) → CTA → footer |
| About | `/about` | Hero → statement → vision quote → "names as windows" founders (pinned) → CTA → footer |
| Contact | `/contact` | "Write us a letter": a fill-in letter that folds into an envelope and drops into a slot |
| 404 | anything else | Custom not-found page |

**Site-wide:**
- **First-visit loader** (`StringLoader`): a string-art star writes the logo, which flies into the header. It's drawn in a Web Worker and plays once per tab.
- **Dark mode** (`LightsOut`): switched with a hanging lamp at 768 px and wider, or a wall switch in the header on phones. The site always opens in light mode.
- **Page flow** (`PageFlow`): scrolling past the end of a page pulls up the next one. The order is Home → Work → Services → About → Contact.
- **Fixed header:** 69 px tall, or 91 px at 600 px and below. The logo is in its original colours (blue script, red dot) at 84 px, or 68 px on phones.

### Folder map

```
app/
  layout.jsx, globals.css, fonts.js, template.jsx
  page.jsx + Home.css            home
  projects/ + [slug]/            Work page and case studies
  services/  about/  contact/    the other pages
  api/contact/route.js           Resend email route
components/
  Header/ Footer/ FloatingDock/  site chrome
  StringLoader/                  first-visit loader (Web Worker)
  HeroDotPrint/                  dot-matrix hero (home + services)
  ManifestoCards/                home business cards
  ServicesDots/                  home "Five disciplines"
  GlassTools/                    home "The tools behind the work."
  WorkTabs/                      Work page (content: projects.js)
  ProjectsArchive/               case-study covers (projects.js)
  ServicesCanvas/                services design canvas
  FoundersNames/                 about founders
  ContactLetter/                 contact letter form
  PageFlow/  LightsOut/          next-page flow, dark mode
public/
  brand/logo.png (625×375)       header logo
  images/tech/*.svg              tool logos
  work/<id>/cover.png, site.webp project images
  founders/, services/, fonts/
```

---

## 4. Rules to follow

The full list is in CLAUDE.md.

- **Palette:** black and white, plus coral `#FF4433` (`--coral-text`). The script blue `#211AE0` is used sparingly.
  - **Outside code:** reds become `#FF4433`, and blue-tinted greys become neutral greys.
  - **Old tokens:** `--coral` and `--indigo-*` are black or charcoal now; don't use them as accents.
- **Fonts:**
  - **Text:** Open Sauce Sans.
  - **Script words:** Aniyah, which is very wide, so a script line must **never wrap**. Size it in `em`, cap it with `vw`, and give its loops room so they never overlap other words.
  - **Section fonts:** from `app/fonts.js` (JetBrains Mono, Inter, Crimson, Anton, Pinyon Script).
- **Header height:** never hard-code it. Use `var(--header-h)`, or measure `.site-header`.
- **Pinned and scroll-scrubbed sections:** follow the pattern in `ServicesCanvas.jsx`:
  - `scrollBehavior: auto` while mounted;
  - a function `start` that includes the header height;
  - `invalidateOnRefresh`;
  - a refresh when the body's height changes;
  - directional snap;
  - no pinning under reduced motion.
- **Layout:**
  - Use `overflow-x: clip`, never `hidden`.
  - Never put a `transform` on page wrappers.
  - Scope CSS under the component's prefix.
- **Must work everywhere:**
  - every width from 320 px to 2560 px, including phones held sideways;
  - both light and dark themes;
  - reduced motion.
- **The home hero stays centred.** Don't redesign it into a split layout.
- **Security:**
  - A new outside service needs its domain added to the CSP in `next.config.js`.
  - Never render visitor input as raw HTML.
  - Run `npm audit` after dependency changes; it should report 0 vulnerabilities.
- **Commits:** commit and push **only when asked**.
- **Testing:** use real Playwright checks. Skip the loader with `sessionStorage['adly-preloaded']='1'`, and test dark mode with `sessionStorage['alldystars-theme']='dark'`.

---

## 5. Full history of changes

### Before the GitHub wipe (local `master` only)

| Date | Commit | Change |
|---|---|---|
| 2026-08-25 | `60e938f` | Initial commit: Home, Services, Projects and About as Next.js pages |
| 2026-08-26 | `3819e57` | Glassmorphism, warm background palette, home type scale |
| 2026-08-28 | `0860f9d` | Services bento wall, 404 page, footer social dock |
| 2026-08-28 | `2fd35e6` | Site switched to the black and white palette; tech stack cards redesigned |
| 2026-08-28 | `5965fda` | Removed the work teaser, industries, testimonials and CTA sections from home |
| 2026-09-21 | `d2ee250` | Typography overhaul, new hero content, site-wide glassmorphism |
| 2026-10-13 | `84a7c02` | Contact page, stuck-preloader fix, LAN dev access, About glass polish |
| 2026-10-13 | `db9fb67` | About hero and statement redesigned; smaller header, bigger logo |
| 2026-11-18 | `149750d` | Newspaper founders section, animated services, responsive fixes |
| 2026-11-18 | `7ee46d0` | "Names as windows" founders; "Write us a letter" contact page |
| 2026-11-18 | `946a101` | Tableau and Power BI tech cards; full-width footer wordmark |
| 2026-11-18 | `5454f82`, `f845e14`, `92fc917` | Netlify Forms tried for the contact form (later removed); smoother letter fold |
| 2026-11-18 | `12271c3` | Back to the `/api/contact` route for Vercel; 4 MB attachments |
| 2026-11-18 | `9eb7b6f` | Contact form sends through EmailJS |
| 2026-11-19 | `b75b3bb` | Dot-matrix hero replaces the background videos |
| 2026-11-19 | `7b17d77` | HANDOFF.md and CLAUDE.md added |
| 2026-11-20 | `9458f02`, `7c86b64` | Work page archive with the first two projects; manifesto cards |
| 2026-11-21 | `58e0cc5` | Slimmer header with pill nav on phones; glass hero labels; Services tweaks |
| 2026-11-22 | `835702e` | Page flow: scroll past the end of a page to reach the next |
| 2026-11-23 | `6270c83` | Lights out: site-wide dark mode (hanging lamp, phone wall switch) |
| 2026-11-24 | `1da42cd` | Security hardening (CSP and headers, contact route checks); whole cover on phones |

### The wipe

| Date | Commit | Change |
|---|---|---|
| 2026-11-27 | `a7170da` | GitHub reset to an empty repo. Reviewers had criticised the Services hero and script lines that overlapped and cut other words, and the owner asked for the code to come off GitHub. |

### After the wipe (on GitHub, live on Vercel)

| Date | Commit | Change |
|---|---|---|
| 2026-12-01 | `baab5d3` | **The whole current site in one fresh commit.** Besides everything above, it includes work done after `1da42cd` that had never been committed: the **StringLoader** (string-art first-visit loader, drawn in a Web Worker, replacing the old Preloader), **WorkTabs** as the new Work page with full-page screenshots in `public/work/<id>/site.webp`, and updates to HeroDotPrint, ManifestoCards, FoundersNames, the Header, the LightsOut theme and the Work page. |
| 2026-12-01 | `501af69` | **Header logo:** original colours (blue script, red dot) instead of grey, about twice the size: 84 px, or 68 px on phones. In dark mode it's shown with `invert(1) hue-rotate(180deg)`, and the loader bakes the same look so its landing matches. |
| 2026-12-02 | `2dd70ac` | **Home: glass tools bar**, "The tools behind *the work.*" (`components/GlassTools`). It replaced the nine dark floating tech cards. A frosted glass bar with a drop of coral ink that flows to the hovered, focused or tapped tool, with a description line underneath. Adapted from code the owner supplied: it uses the site's own logos instead of stand-in icons, the site palette and fonts, "the work." in Aniyah on its own line, dark mode in `theme.css`, a swipeable strip under 900 px, and no motion under reduced motion. Checked at 25 screen sizes from 320 px to 2560 px. |
| 2026-12-02 | `46adcd2` | **Glass tools swipe hint on phones.** When the strip is wider than the screen, it shows "‹ Swipe for all tools ›" with a small coral position indicator, soft fades on the edges that have more tools, and one nudge of the strip after the entrance. The words hide after the first swipe. Desktop is unchanged. |
| 2026-12-03 | `9b01e22` | **Footer social links:** Instagram now opens `instagram.com/alldystars_` (the old link was missing the underscore) and LinkedIn opens `linkedin.com/company/alldystars` (it was `#`). Both open in a new tab. Docs brought up to date (Work page description, push rules in CLAUDE.md). |
| 2026-12-03 | `ea5b2b6` | **Content changes:** the manifesto card's front line is now just "Creative studio" (place name removed); the "2700+ Designs Delivered" metric box is gone, leaving Projects, Clients and Years (three across, and on phones two plus one full-width); the second Web project now uses a stand-in name, **Bridgeway International**, everywhere: the Work page tab, client line, address bar, the case-study URL (now `/projects/bridgeway-international`), and the logo and review quote inside both screenshots. |
| 2026-12-03 | *(this push)* | **Names scrubbed from the site and from GitHub.** The remaining place-name mentions are gone (the loader's corner label now reads "Creative studio"; the About founders line, the Work page note and the Work page description no longer name the town). GitHub's six commits since the wipe were rewritten so that no file, path or commit message contains the place name or the client's real name, and the force-push replaced them. Their IDs changed; the IDs in this table are the new ones. The pre-scrub GitHub state is kept locally as the tag `backup-github-before-scrub`. |

**Other work in these sessions:**
- **2026-12-01:** a full read-through review of the codebase. Fixes were offered but not requested, so none were made.
- **2026-12-01:** the owner reported not seeing the logo change on Vercel. The deploy had succeeded; it was the browser cache.

---

## 6. Open items

- **Contact form:** it doesn't deliver on the live site until either the EmailJS variables or the Resend variables are set in Vercel and the site is redeployed. See HANDOFF.md.
- **Glass tools copy:** confirm the group names (Build, Design, Data) and each tool's one-line description, for example Flutter's "native-feeling apps on iOS and Android".
- **Work page:**
  - The two case studies still say "coming soon".
  - Two sealed placeholders remain (Graphic, Data).
- **Images and links:**
  - The Tableau and Power BI logos are simplified drawings.
  - There's no favicon.
- **Reduced motion:** decide whether scroll animations should stay on for PCs that report reduced motion.
- **Testing:**
  - Only Chromium has been tested; Safari, Firefox and real phones haven't.
  - The loader's canvas can't be captured in headless screenshots, because it's drawn in a worker.
