/**
 * Content for the Work page ("Every project, an open tab").
 *
 * status: "live"   → a published site. Needs `href` (/projects/<id>, the case-study
 *                    page built from components/ProjectsArchive/projects.js) and a
 *                    full-page `screenshot`.
 *         "sealed" → not public yet. Shows a locked tab with tape.
 *
 * screenshot: a FULL-PAGE capture of the site (top to bottom), ideally 1640px wide (2× of an
 *             820px browser). Put it in /public/work/<id>/. `width`/`height` are its real pixel size.
 * favicon:    { bg: CSS background, text?: string, src?: "/work/<id>/favicon.png" }
 *
 * Adding a live project: add it here AND in components/ProjectsArchive/projects.js
 * (that one holds the case-study page's cover).
 */
export const WORK = {
  kicker: "Selected work",
  titleTop: "Every project,",
  titleLead: "an",
  titleScript: "open tab.",

  projects: [
    {
      id: "cbse-maths-world",
      status: "live",
      tab: "CBSE Maths World",
      favicon: { bg: "linear-gradient(135deg,#3b6bff,#1b2f8a)", text: "+" },
      host: "cbsemathsworld.com",
      name: "CBSE Maths World",
      tags: ["Web design", "Education", "Next.js"],
      description:
        "An online maths academy for Classes 8–11, rebuilt to feel as trustworthy as its results — calm, clear, and made for parents to say yes.",
      meta: [
        ["Client", "CBSE Maths World"],
        ["Scope", "UI/UX · Development · SEO"],
        ["Year", "2026"],
      ],
      href: "/projects/cbse-maths-world",
      screenshot: {
        src: "/work/cbse-maths-world/site.webp",
        width: 1640,
        height: 1870,
        alt: "The CBSE Maths World website, from the hero down to the free demo call to action",
      },
    },
    {
      id: "bridgeway-international",
      status: "live",
      tab: "Bridgeway International",
      favicon: { bg: "linear-gradient(180deg,#b3261e,#6d140f)" },
      host: "bridgewayinternational.com",
      name: "Bridgeway International",
      tags: ["Web design", "Study abroad", "Brand"],
      description:
        "A German study-abroad consultancy, positioned as Kerala's most trusted route to Germany — from APS to admission to life there.",
      meta: [
        ["Client", "Bridgeway International"],
        ["Scope", "Website · Content · SEO"],
        ["Year", "2026"],
      ],
      href: "/projects/bridgeway-international",
      screenshot: {
        src: "/work/bridgeway-international/site.webp",
        width: 1640,
        height: 1744,
        alt: "The Bridgeway International website: Kerala's Best German Consultancy hero and the four-step journey",
      },
    },
    {
      id: "graphic-design-nda",
      status: "sealed",
      tab: "Graphic design",
      host: "████████████.com",
      hostNote: "under NDA",
      name: "Sealed file",
      tags: ["Graphic design", "Under NDA"],
      description: "A print and packaging system for a brand we can't name — yet. The tab is open; the contents are locked.",
      meta: [
        ["Status", "Under NDA"],
        ["Reveal", "2026"],
      ],
      seal: "Under NDA",
      message: "This tab is open. The contents are locked.",
      note: "Graphic design · Reveal 2026",
      // site coral, a soft coral and the script blue
      glow: ["#FF4433", "#ff9a8f", "#211AE0"],
    },
    {
      id: "data-analytics",
      status: "sealed",
      tab: "Data analytics",
      host: "dashboard.████████.com",
      hostNote: "launching soon",
      name: "Sealed file",
      tags: ["Data analytics", "Launching soon"],
      description: "A live dashboard for a business that runs on numbers. Loading — launch is close.",
      meta: [
        ["Status", "Launching soon"],
        ["Reveal", "2026"],
      ],
      seal: "Launching soon",
      message: "Still loading. Launch is close.",
      note: "Data analytics · Reveal 2026",
      glow: ["#FF4433", "#3a3a3a", "#2a2a2a"],
    },
  ],

  newTab: {
    tab: "New Tab",
    host: "yourbrand.com",
    name: "Your brand.",
    tags: ["Next in line", "2027"],
    description: "Every tab here started as a conversation. The next one has your name in the address bar.",
    headingTop: "Your brand could be",
    headingLead: "the",
    headingScript: "next tab.",
    cta: { label: "Start a project", href: "/contact" },
    note: "alldystars · usually replies within a day",
  },
};
