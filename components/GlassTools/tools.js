// The tools on the home page's glass bar. The marks are the site's own
// full-colour logos in /public/images/tech (Devicon, plus hand-drawn
// Tableau and Power BI: see HANDOFF.md).
//
// Keep the tools of each group next to each other: the labels above the bar
// are built from runs of neighbouring tools.
export const GROUPS = ["Build", "Design", "Data"];

export const TOOLS = [
  { id: "python", name: "Python", group: "Build", logo: "/images/tech/python.svg", line: "Automation, data pipelines and the APIs behind our builds" },
  { id: "php", name: "PHP", group: "Build", logo: "/images/tech/php.svg", line: "Custom back-ends and the server side of client sites" },
  { id: "wordpress", name: "WordPress", group: "Build", logo: "/images/tech/wordpress.svg", line: "Sites you can update yourself, without calling us" },
  { id: "flutter", name: "Flutter", group: "Build", logo: "/images/tech/flutter.svg", line: "One codebase, native-feeling apps on iOS and Android" },
  { id: "figma", name: "Figma", group: "Design", logo: "/images/tech/figma.svg", line: "Where every interface starts, reviewed with you before we build" },
  { id: "photoshop", name: "Photoshop", group: "Design", logo: "/images/tech/photoshop.svg", line: "Retouching, compositing and campaign imagery" },
  { id: "canva", name: "Canva", group: "Design", logo: "/images/tech/canva.svg", line: "Social assets your team can keep editing" },
  { id: "tableau", name: "Tableau", group: "Data", logo: "/images/tech/tableau.svg", line: "Dashboards that turn numbers into decisions" },
  { id: "powerbi", name: "Power BI", group: "Data", logo: "/images/tech/powerbi.svg", line: "Reporting wired straight to your live data" },
];
