// Section headings name the part of the work they show (the taste kit's
// rule), so the original portfolio's shorter headings gain a few words here:
// "I build all three" says which three, "Meet my assistants" from what to
// what.

// The atelier edition's words. Everything it says about me, my work and my
// projects comes from src/data.js, carried over unchanged from my original
// portfolio (hackieron/krna-portfolio), so a fact changed in one belongs in
// the other too. This file only adds the few lines the new layout needs
// (headings, the DateMate chapters, alt text) and picks which facts go
// where. Headings that exist on the original keep its wording.
import { profile, stats, experience, projects, workflow, stackLayers, skillGroups, skillUsage } from "@/data.js";

export { profile, stats, experience, workflow, stackLayers, skillGroups };

export const datemate = projects.find((p) => p.id === "datemate");
export const inventory = projects.find((p) => p.id === "inventory");

export const hero = {
  title: `${profile.name}, full stack developer`,
  lead: `${profile.intro} Based in the ${profile.location}, open to full-time roles.`,
};

export const about = {
  title: "Turning ideas into software people rely on",
  body: `I'm a full stack developer in the ${profile.location}. Most days I'm in Laravel and React, building the kind of systems people rely on at work: leave filing, payroll, access control, and the APIs and databases underneath them.`,
  link: "See where I've worked",
  alt: "The developer at a desk, typing, with a layout on one monitor and code on the other, in warm sepia",
};

export const work = {
  lead: "Two mobile apps I'm building end to end with Claude Code agents.",
};

// The DateMate story in four photographs, each of three of its screens on
// a linen table. The lines are the project's own highlights and captions.
const h = datemate.highlights;
export const chapters = [
  {
    id: "home",
    title: "Home, with the plans calendar",
    text: "The plans calendar, quick actions and upcoming plans on one screen, then spots nearby and past dates.",
    alt: "Three phones on a linen table showing DateMate's home: the plans calendar, quick actions and spots nearby",
  },
  {
    id: "explore",
    title: "Explore the map",
    text: h[0],
    alt: "Three phones showing a place with its price estimate, the Explore map of real places and saved spots",
  },
  {
    id: "plans",
    title: "Plans",
    text: h[2],
    alt: "Three phones laid in a diagonal showing a plan's schedule, its stops and its route on real streets",
  },
  {
    id: "ai",
    title: "AI planner",
    text: h[1],
    alt: "Three phones showing the AI planner's options, the AI at work and the plan it made",
  },
];

export const inventoryAlt =
  "Three phones on a walnut table showing an item's details, the photo-card collection and items to borrow";

export const experienceAlt =
  "Floating app screens, a sketch pad and a code tag, the kind of work these jobs were made of, in warm sepia";

export const tilesAlt =
  "Porcelain tiles on a linen table, each with a tool's logo: React, TypeScript, Laravel, PostgreSQL, Docker and more";

export const workflowAlt =
  "Six porcelain tiles climbing a staircase on a linen table, from a clipboard for Plan to a bronze tile with a rocket for Deploy";

export const stack = {
  title: "I build all three: database, API and interface",
  lead: "MySQL or PostgreSQL underneath, Laravel APIs in the middle, React and React Native on top.",
  alt: "A phone taken apart into three floating layers: its back, a bronze middle plate and the lit screen",
};

export const headings = {
  workflow: "Meet my assistants, from plan to deploy",
  experience: "Where I've worked as a web developer",
  skills: "Technologies I work with, from Laravel to React",
  groups: { frontend: "Frontend for the web", mobile: "Mobile apps", backend: "Backend and API", tools: "Developer tools" },
};

export const close = {
  title: "Let's work together",
  lead: "I'm looking for full-time work as a full stack developer. Reach out about a role, a collaboration, or just to say hi. I reply within a couple of days.",
  action: "Get in touch",
  alt: "A monitor of code, a tablet and a phone with a coffee beside them, in warm sepia",
};

// Where a tool shows up, by short name: "NCMH, Pixel8, DateMate".
export function usedAt(name) {
  const { jobs, projects: work } = skillUsage(name);
  const short = jobs.map((company) => experience.find((e) => e.company === company)?.short ?? company);
  return [...short, ...work.map((t) => (t === "Personal Inventory App" ? "Inventory app" : t))].join(", ");
}

// The kit's real colour icons in public/icons, by the names data.js
// uses. A tool without an icon file is shown by name alone.
export const icons = {
  react: "react",
  typescript: "typescript",
  javascript: "javascript",
  expo: "expo",
  reactquery: "react-query-icon",
  maplibre: "maplibre",
  php: "php",
  laravel: "laravel",
  mysql: "mysql",
  postgresql: "postgres",
  redis: "redis",
  git: "git-icon",
  docker: "docker",
  code: "visual-studio-code",
  postman: "postman",
  claude: "claude",
  neon: "neon",
  html5: "html-5",
  css: "css",
  vite: "vitejs",
};
// Marks that are black or a wordmark need the kit's ink or wide treatment.
export const iconClass = { expo: "ic-ink", php: "ic-wide", docker: "ic-land", vite: "ic-land", html5: "ic-tall" };
