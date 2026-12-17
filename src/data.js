export const profile = {
  name: "Kier Russel Albania",
  role: "Full stack developer",
  location: "Philippines",
  timezone: "GMT+8",
  intro:
    "I build web and mobile apps with Laravel, React, React Native and TypeScript, from the database schema to the last button state.",
  email: "albaniakier@gmail.com",
  phone: "+63 926 271 1181",
  phoneHref: "tel:+639262711181",
  github: "https://github.com/hackieron",
  linkedin: "https://www.linkedin.com/in/krnalbania/",
};

// Skill groups for the "Technologies" panel. `icon` is a key in
// src/components/Icons.jsx.
export const skillGroups = [
  {
    id: "frontend",
    title: "Frontend",
    items: [
      { name: "React", icon: "react" },
      { name: "TypeScript", icon: "typescript" },
      { name: "JavaScript", icon: "javascript" },
    ],
  },
  {
    id: "mobile",
    title: "Mobile",
    items: [
      { name: "React Native", icon: "react" },
      { name: "Expo", icon: "expo" },
      { name: "TanStack Query", icon: "reactquery" },
      { name: "MapLibre", icon: "maplibre" },
    ],
  },
  {
    id: "backend",
    title: "Backend",
    items: [
      { name: "PHP", icon: "php" },
      { name: "Laravel", icon: "laravel" },
      { name: "MySQL", icon: "mysql" },
      { name: "PostgreSQL", icon: "postgresql" },
      { name: "Redis", icon: "redis" },
    ],
  },
  {
    id: "tools",
    title: "Tools",
    items: [
      { name: "Git", icon: "git" },
      { name: "Docker", icon: "docker" },
      { name: "VS Code", icon: "code" },
      { name: "Postman", icon: "postman" },
      { name: "Claude Code", icon: "claude" },
    ],
  },
];

// How I work: the development process, every step of it done alongside
// Claude Code agents. Each step is one of my assistants, a robot shown like
// a product in the Workflow spotlight (src/components/Workflow.jsx): a
// name, a model number, a store tag, an accent colour, the gear it holds
// (src/components/AgentBot.jsx) and three specs.
export const workflow = {
  summary:
    "I work with Claude Code agents through the whole development process, from planning to deployment, documentation included. They speed up the work; I set the direction, review every change and own what ships.",
  steps: [
    {
      title: "Plan",
      detail: "Agents read the codebase and draft a phased plan, data model included, before any code.",
      name: "Scout",
      model: "KR-01",
      tag: "Bestseller",
      accent: "#7c3aed",
      gear: "clipboard",
      specs: ["Reads the whole codebase", "Phased plans", "Data model first"],
    },
    {
      title: "Design",
      detail: "UI rules live in a design skill, so every new screen matches the rest.",
      name: "Pixel",
      model: "KR-02",
      tag: "Staff pick",
      accent: "#ec4899",
      gear: "brush",
      specs: ["Design-skill rules", "Every screen matches", "Reusable UI"],
    },
    {
      title: "Build",
      detail: "Features across the Laravel API and the Expo app, following each repo's CLAUDE.md.",
      name: "Forge",
      model: "KR-03",
      tag: "Most hired",
      accent: "#ff7a3d",
      gear: "wrench",
      specs: ["Laravel API", "Expo app", "Follows CLAUDE.md"],
    },
    {
      title: "Test",
      detail: "Test suites, type checks and lint on every change, with a report of what really passed.",
      name: "Probe",
      model: "KR-04",
      tag: "Top rated",
      accent: "#14b8a6",
      gear: "magnifier",
      specs: ["Test suites", "Type checks + lint", "Honest pass report"],
    },
    {
      title: "Document",
      detail: "CLAUDE.md, architecture, API and progress notes kept current as the code moves.",
      name: "Scribe",
      model: "KR-05",
      tag: "Fan favourite",
      accent: "#3b82f6",
      gear: "book",
      specs: ["CLAUDE.md", "Architecture + API docs", "Progress notes"],
    },
    {
      title: "Deploy",
      detail: "Docker setups, hosting guides and server config, worked through step by step.",
      name: "Rocket",
      model: "KR-06",
      tag: "New arrival",
      accent: "#ffb21f",
      gear: "jetpack",
      specs: ["Docker setups", "Hosting guides", "Server config"],
    },
  ],
};

// The three layers the full-screen "stack" scene flies through, bottom to
// top. Each detail is taken from the work history below. `tools` pop out of
// the bottom of the stage like confetti as each word arrives; `icon` is a
// key in src/components/Icons.jsx.
export const stackLayers = [
  {
    word: "Database",
    detail: "MySQL and PostgreSQL schemas, queries and relationships",
    tools: [
      { name: "MySQL", icon: "mysql" },
      { name: "PostgreSQL", icon: "postgresql" },
      { name: "Neon", icon: "neon" },
      { name: "Laragon", icon: "laragon" },
      { name: "Redis", icon: "redis" },
    ],
  },
  {
    word: "API",
    detail: "RESTful endpoints in Laravel and PHP",
    tools: [
      { name: "Laravel", icon: "laravel" },
      { name: "PHP", icon: "php" },
      { name: "REST API", icon: "rest" },
      { name: "Sanctum", icon: "sanctum" },
      { name: "Reverb", icon: "reverb" },
      { name: "Docker", icon: "docker" },
      { name: "Postman", icon: "postman" },
      { name: "Render", icon: "render" },
    ],
  },
  {
    word: "Interface",
    detail: "React on the web, React Native on mobile",
    tools: [
      { name: "React", icon: "react" },
      { name: "React Native", icon: "react" },
      { name: "HTML", icon: "html5" },
      { name: "CSS", icon: "css" },
      { name: "JavaScript", icon: "javascript" },
      { name: "TypeScript", icon: "typescript" },
      { name: "Expo", icon: "expo" },
      { name: "Vite", icon: "vite" },
    ],
  },
];

export const stats = [
  { value: "2+", label: "years building for the web" },
  { value: "1", label: "hospital HRIS in production" },
  { value: "4", label: "side projects shipped or shipping" },
];

// Work history, newest first. `short` is the company's short name: the
// Work panel uses it as the branch name in its git log ("ncmh") and as the
// big lettering on the staff ID badge.
export const experience = [
  {
    role: "Mid-level web developer",
    company: "National Center for Mental Health",
    short: "NCMH",
    dates: "Aug 2024 – present",
    points: [
      "Developed and maintained a full-stack HRIS using Laravel.",
      "Built leave filing and approval, payroll processing and user management modules with role-based access control.",
      "Developed RESTful APIs and integrated responsive frontend components.",
      "Designed and optimized MySQL databases, queries and relationships.",
      "Worked with stakeholders to ship features, resolve issues and improve the system.",
      "Managed source code with Git, including branching and conflict resolution.",
    ],
    tech: ["Laravel", "PHP", "React", "MySQL", "Docker", "REST API", "Git"],
  },
  {
    role: "Backend web developer",
    company: "Pixel8 Web Solutions & Consultancy",
    short: "Pixel8",
    dates: "Mar 2024 – Jun 2024",
    points: [
      "Developed and maintained RESTful backend APIs in PHP for web application features and business processes.",
      "Wrote and ran PHPUnit test cases to validate API behaviour against business requirements.",
      "Implemented API endpoints from client functional specifications and acceptance scenarios.",
      "Debugged, optimized and maintained backend services to improve performance.",
    ],
    tech: ["PHP CodeIgniter", "Codeception", "Postman / Insomnia", "MySQL", "REST API", "Git"],
  },
];

// The featured projects. Descriptions are adapted from each repo's
// CLAUDE.md (and the AGENTS.md and docs it points to). `chapters` group the
// app screenshots in src/assets/shots/<id>/ (made by scripts/make-shots.py):
// each shot is [file name without .webp, caption].
export const projects = [
  {
    id: "inventory",
    title: "Personal Inventory App",
    tagline: "Track it, map it, lend it",
    kind: "Mobile app",
    status: "In development",
    url: "https://github.com/hackieron/inventory-app",
    description:
      "A mobile personal-inventory app. You record the things you own with photos, categories and locations, keep a change history for every item, and lend eligible items to your contacts through a request-and-approval borrowing flow.",
    highlights: [
      "Items as photo cards, a list or pins on a map, with photos kept private behind an authenticated route",
      "Contacts with friend requests; accepting one links both people in a single transaction",
      "Borrow what your contacts lend: request it with a return date, and the owner approves or rejects",
      "Every edit is saved as a readable change history",
    ],
    tech: ["React Native", "Expo", "TypeScript", "Laravel", "Sanctum", "MapLibre", "REST API", "Claude Code"],
    chapters: [
      {
        title: "Items",
        shots: [
          ["01-my-items", "Your collection as photo cards"],
          ["02-items-map", "The same items, pinned on a map"],
        ],
      },
      {
        title: "Details",
        shots: [
          ["03-item-details", "Item details, with a switch to lend it"],
          ["04-edit-item", "Editing an item and its photo"],
        ],
      },
      {
        title: "Borrowing",
        shots: [
          ["05-discover", "Discover what your contacts lend"],
          ["06-my-requests", "Your borrow requests and their answers"],
        ],
      },
    ],
  },
  {
    id: "datemate",
    title: "DateMate",
    tagline: "Date and outing planner",
    kind: "Mobile app",
    status: "In development",
    url: "https://github.com/hackieron/DateMate",
    description:
      "A date and outing planner for the Philippines. Plan solo, with your partner or with your circles (groups of up to 10), browse real spots on a map and co-plan with AI. The result is a shared, scheduled, mapped itinerary with a checklist.",
    highlights: [
      "About 67k real places from OpenStreetMap in PostGIS, with ₱ price estimates from baselines and people's reports",
      "An AI planner that picks and orders stops from scored real places: Gemini, then Groq, then a rule-based fallback",
      "Plans sync live over WebSockets, with routes on real streets and one-tap fixes for tight timing or a blown budget",
      "Free to run end to end: OpenFreeMap tiles, self-hosted routing, free AI tiers and no-card hosting",
    ],
    tech: [
      "React Native",
      "Expo",
      "TypeScript",
      "Laravel",
      "PostgreSQL + PostGIS",
      "Redis",
      "Reverb WebSockets",
      "MapLibre",
      "Gemini + Groq",
      "Claude Code",
    ],
    chapters: [
      {
        title: "Welcome",
        shots: [
          ["01-welcome", "Welcome"],
          ["02-sign-in", "Sign in"],
          ["03-sign-up", "Create an account"],
        ],
      },
      {
        title: "Home",
        shots: [
          ["04-home", "Home, with the plans calendar"],
          ["05-home-quick-actions", "Quick actions and upcoming plans"],
          ["06-home-nearby-and-past", "Spots nearby and past dates"],
        ],
      },
      {
        title: "Explore",
        shots: [
          ["07-explore-map", "Real places on the Explore map"],
          ["08-place-details", "A place, with its price estimate"],
          ["09-saved-spots", "Saved spots"],
        ],
      },
      {
        title: "People",
        shots: [
          ["10-people-map", "Partner and circles as a mind map"],
          ["11-partner", "Linked with a partner"],
          ["12-circle", "A circle and its plans"],
          ["13-circle-shared-interests", "Shared interests as squishy bubbles"],
          ["14-circle-invite", "Invite people to a circle"],
        ],
      },
      {
        title: "Plans",
        shots: [
          ["22-new-plan", "Start a new date plan"],
          ["23-new-plan-more", "Who's going, budget and getting around"],
          ["18-plan-schedule", "The schedule, with a budget check"],
          ["19-plan-stops", "Stops, times and travel"],
          ["20-plan-route", "The route on real streets"],
          ["21-plan-checklist", "A shared checklist"],
        ],
      },
      {
        title: "AI planner",
        shots: [
          ["15-plan-empty", "Ask the AI to plan it"],
          ["16-ai-planner", "Pick who's going"],
          ["17-ai-planner-options", "Area, vibe, setting and stops"],
          ["26-ai-planning", "The AI at work"],
          ["27-ai-result", "The plan it made"],
          ["28-ai-result-stops", "Its stops"],
          ["29-ai-result-route", "Its route"],
          ["30-ai-result-checklist", "Its checklist"],
        ],
      },
      {
        title: "Themes",
        shots: [
          ["24-settings", "Settings"],
          ["25-themes", "Pick a theme"],
        ],
      },
    ],
  },
];

// Where a skill shows up in the work history and projects above, for the
// readout under the skill keys. A tech entry matches when it contains the
// skill's name as a whole word ("PHP" matches "PHP CodeIgniter").
export function skillUsage(name) {
  const word = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  const uses = (tech) => tech.some((t) => word.test(t));
  return {
    jobs: experience.filter((job) => uses(job.tech)).map((job) => job.company),
    projects: projects.filter((project) => uses(project.tech)).map((project) => project.title),
  };
}
