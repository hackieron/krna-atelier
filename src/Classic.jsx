// The classic page: the ruin again, in two dimensions. The 3D walk on the
// home page is a first-person game; this is the same ruin drawn as a 16-bit
// dungeon, to read like a page. It has the same seven chambers in the same
// order and colours (src/ruin/colours.js), the same content (src/data.js)
// and the same lost technology, and it needs no WebGL, so it is also where
// the ruin sends a browser that cannot walk it.
//
// The page is seven sections, one to a chamber:
//   I    Threshold  my name on the temple's lintel, the intro in a dialogue box
//   II   Tablets    who I am, and the figures as experience bars
//   III  Service    the jobs, each under a pressure plate
//   IV   Works      the projects: a scroll each, and a projector throwing every
//                   app screen, whole, on a carousel, with a gallery
//   V    Tools      the three layers as pillars, and the tools as an inventory
//   VI   Shrine     the assistants, five knights and a drone
//   VII  Sky        the contact, under the stars
//
// Down the side is the dungeon (src/classic/dungeon.js), a cross-section of
// the same seven storeys with the hero walking through it as you scroll, or
// as you play. Things in the dungeon and on the page are paired by
// `data-trigger`: the plate the hero steps on is the job it opens.
//
// It is rendered once to static HTML (scripts/vite-atelier.js), so it reads
// complete with scripts off. Every word is real text; the canvases are
// decoration and say so. Nothing is hidden with display or visibility: what
// waits to be revealed is covered, clipped or faded, and only when scripts
// run (html.js).
import { profile, stats, experience, projects, stackLayers, skillGroups, workflow, skillUsage } from "./data.js";
import { CHAMBERS, ROMAN, css } from "./ruin/colours.js";

// The first edition of the portfolio, kept in its own repository (krna-portfolio).
const ORIGINAL = "https://hackieron.github.io/krna-portfolio/";
const mail = `mailto:${profile.email}`;
const IDS = ["threshold", "tablets", "service", "works", "tools", "shrine", "sky"];

// the real colour logos in public/icons, by the names data.js uses
const ICONS = {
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

// each app's screens are drawn at their own size, never cropped
const SHOT_SIZE = { datemate: [720, 1560], inventory: [367, 795] };

const about = `I'm a full stack developer in the ${profile.location}. Most days I'm in Laravel and React, building the kind of systems people rely on at work: leave filing, payroll, access control, and the APIs and databases underneath them.`;
const close = {
  title: "Let's work together",
  lead: "I'm looking for full-time work as a full stack developer. Reach out about a role, a collaboration, or just to say hi. I reply within a couple of days.",
};

// Where a tool shows up, by short name: "NCMH, Pixel8, DateMate".
function usedAt(name) {
  const { jobs, projects: work } = skillUsage(name);
  const short = jobs.map((company) => experience.find((e) => e.company === company)?.short ?? company);
  return [...short, ...work.map((t) => (t === "Personal Inventory App" ? "Inventory app" : t))].join(", ");
}

function Icon({ asset, id, size = 24 }) {
  const file = ICONS[id];
  if (!file) return null;
  return <img className={`ic ic--${id}`} src={asset(`icons/${file}.svg`)} alt="" width={size} height={size} loading="lazy" />;
}

// a chamber's heading: its numeral and name, then what it holds
function Head({ i, id, children, lead }) {
  return (
    <header className="room__head">
      <p className="room__tag">
        <span className="room__num">{ROMAN[i]}</span> {CHAMBERS[i]}
      </p>
      <h2 className="room__title" id={`${id}-h`} data-type>
        {children}
      </h2>
      {lead && <p className="room__lead">{lead}</p>}
    </header>
  );
}

function Room({ i, children, className = "" }) {
  const id = IDS[i];
  return (
    <section className={`room room--${id} ${className}`.trim()} id={id} data-room={i} aria-labelledby={`${id}-h`} style={{ "--c": css(i) }}>
      <span className="room__torch room__torch--l" aria-hidden="true" />
      <span className="room__torch room__torch--r" aria-hidden="true" />
      <div className="room__inner">{children}</div>
    </section>
  );
}

function Hud() {
  return (
    <header className="hud">
      <a className="skip" href="#tablets">
        Skip to content
      </a>
      <a className="hud__brand" href="#threshold">
        <span className="hud__mark" aria-hidden="true">
          KR
        </span>
        <span className="hud__name">{profile.name}</span>
      </a>
      <nav className="hud__rail" aria-label="Chambers">
        <ol>
          {CHAMBERS.map((name, i) => (
            <li key={name}>
              <a href={`#${IDS[i]}`} data-rail={i} style={{ "--c": css(i) }}>
                <span className="hud__num">{ROMAN[i]}</span>
                <span className="hud__label">{name}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="hud__actions">
        <button className="btn btn--small btn--play" type="button" data-play aria-pressed="false">
          <span className="btn__icon" aria-hidden="true">
            ▶
          </span>
          <span data-play-label>Play</span>
        </button>
        <a className="hud__link" href="%BASE_URL%">
          3D ruin
        </a>
      </div>
    </header>
  );
}

function Dungeon() {
  return (
    <aside className="dungeon" data-dungeon aria-label="The dungeon">
      <canvas className="dungeon__view" aria-hidden="true" />
      <p className="dungeon__hint" aria-hidden="true">
        <span className="dungeon__hint-walk">Scroll to walk · P to play</span>
        <span className="dungeon__hint-play">← → walk · ↑ ↓ ladders · Space jump · E use · Esc stop</span>
      </p>
      <div className="pad" data-pad role="group" aria-label="Play controls" inert>
        <button type="button" className="pad__b" data-code="ArrowLeft" aria-label="Walk left">
          ◀
        </button>
        <button type="button" className="pad__b" data-code="ArrowUp" aria-label="Climb up">
          ▲
        </button>
        <button type="button" className="pad__b" data-code="ArrowDown" aria-label="Climb down">
          ▼
        </button>
        <button type="button" className="pad__b" data-code="ArrowRight" aria-label="Walk right">
          ▶
        </button>
        <button type="button" className="pad__b pad__b--wide" data-code="Space" aria-label="Jump">
          Jump
        </button>
        <button type="button" className="pad__b pad__b--wide" data-code="KeyE" aria-label="Use">
          E
        </button>
      </div>
    </aside>
  );
}

function Threshold() {
  return (
    <section className="room room--threshold" id="threshold" data-room={0} aria-labelledby="threshold-h" style={{ "--c": css(0) }}>
      <canvas className="threshold__scene" data-scene aria-hidden="true" />
      <div className="room__inner threshold">
        <p className="room__tag">
          <span className="room__num">{ROMAN[0]}</span> {CHAMBERS[0]}
        </p>
        <h1 className="lintel" id="threshold-h">
          <span className="lintel__name">{profile.name}</span>
          <span className="lintel__role">{profile.role}</span>
        </h1>
        <div className="dialog">
          <p className="dialog__who">
            {profile.location} · {profile.timezone}
          </p>
          <p className="dialog__text">
            {profile.intro} Based in the {profile.location}, open to full-time roles.
          </p>
          <span className="dialog__more" aria-hidden="true">
            ▼
          </span>
        </div>
        <div className="actions">
          <a className="btn btn--gold" href="#tablets">
            Enter the ruin <span aria-hidden="true">▼</span>
          </a>
          <button className="btn" type="button" data-play aria-pressed="false">
            <span aria-hidden="true">▶ </span>Play it like a game
          </button>
        </div>
        <p className="threshold__hint">Scroll and the hero walks the dungeon. Press P to take the keys.</p>
      </div>
    </section>
  );
}

function Tablets() {
  return (
    <Room i={1}>
      <Head i={1} id="tablets">
        Who I am
      </Head>
      <div className="tablets">
        <article className="tablet" data-trigger="tablet-0" data-scan>
          <h3 className="tablet__title">The developer</h3>
          <p>{about}</p>
          <p>{profile.intro}</p>
        </article>
        <article className="tablet" data-trigger="tablet-1" data-scan>
          <h3 className="tablet__title">The figures</h3>
          <ul className="xp">
            {stats.map((s, k) => (
              <li key={s.label} className="xp__row" style={{ "--n": k }}>
                <span className="xp__value">{s.value}</span>
                <span className="xp__label">{s.label}</span>
                <span className="xp__bar" aria-hidden="true">
                  <span />
                </span>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </Room>
  );
}

function Service() {
  return (
    <Room i={2}>
      <Head i={2} id="service" lead="Two jobs, newest first. Step on a plate and the stones give them up.">
        Where I&apos;ve worked
      </Head>
      <div className="jobs">
        {experience.map((job, k) => (
          <article className="job" key={job.company} data-trigger={`job-${k}`} data-scan>
            <span className="job__plate" aria-hidden="true" />
            <div className="job__body">
              <p className="job__dates">{job.dates}</p>
              <h3 className="job__role">{job.role}</h3>
              <p className="job__company">
                {job.company} <span className="job__short">[{job.short}]</span>
              </p>
              <ul className="job__points">
                {job.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <ul className="chips" aria-label="Tech">
                {job.tech.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </Room>
  );
}

function Project({ asset, p, k }) {
  const shots = p.chapters.flatMap((c) => c.shots.map(([file, caption]) => ({ file, caption, chapter: c.title })));
  const [w, h] = SHOT_SIZE[p.id] ?? [720, 1560];
  // each chapter's tab goes to its first screen
  const firsts = p.chapters.map((c, i) => ({ title: c.title, at: p.chapters.slice(0, i).reduce((a, x) => a + x.shots.length, 0) }));
  return (
    <article className="project" id={p.id} data-trigger={`project-${k}`} aria-labelledby={`${p.id}-h`}>
      <div className="scroll" data-scan>
        <p className="scroll__meta">
          <span className="badge">{p.kind}</span> <span className="badge badge--live">{p.status}</span>
        </p>
        <h3 className="scroll__title" id={`${p.id}-h`}>
          {p.title}
        </h3>
        <p className="scroll__tagline">{p.tagline}</p>
        <p>{p.description}</p>
        <ul className="loot">
          {p.highlights.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <ul className="chips chips--ink" aria-label="Tech">
          {p.tech.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <a className="btn btn--small" href={p.url} rel="noopener">
          The code on GitHub <span aria-hidden="true">↗</span>
        </a>
      </div>

      <div className="holo" data-holo data-title={p.title}>
        <div className="holo__tabs" aria-label={`${p.title} chapters`} role="group">
          {firsts.map((c) => (
            <button key={c.title} type="button" className="holo__tab" data-go={c.at}>
              {c.title}
            </button>
          ))}
        </div>
        <div className="holo__stage">
          <ol className="holo__track" data-track tabIndex={0} aria-label={`${p.title}: ${shots.length} screens`}>
            {shots.map((s, i) => (
              <li className="holo__shot" key={s.file} data-chapter={s.chapter}>
                <figure>
                  <img
                    src={asset(`src/assets/shots/${p.id}/${s.file}.webp`)}
                    alt={`${p.title}: ${s.caption}`}
                    width={w}
                    height={h}
                    loading={i < 3 ? "eager" : "lazy"}
                    decoding="async"
                  />
                  <figcaption>
                    <span className="holo__chapter">{s.chapter}</span> {s.caption}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ol>
        </div>
        <div className="holo__bar">
          <button type="button" className="pad__b" data-step="-1" aria-label="Previous screen">
            ◀
          </button>
          <p className="holo__cap" aria-live="polite">
            <span data-cap>
              {shots[0].chapter} · {shots[0].caption}
            </span>
            <span className="holo__count" data-count>
              01 / {String(shots.length).padStart(2, "0")}
            </span>
          </p>
          <button type="button" className="pad__b" data-step="1" aria-label="Next screen">
            ▶
          </button>
        </div>
        <button type="button" className="btn btn--cyan holo__open" data-open-gallery>
          Open the gallery: all {shots.length} screens
        </button>
        <canvas className="holo__base" data-sprite="projector" width="12" height="9" aria-hidden="true" />
      </div>
    </article>
  );
}

function Works({ asset }) {
  return (
    <Room i={3}>
      <Head i={3} id="works" lead="Two mobile apps I'm building end to end with Claude Code agents. Every screen, whole, as the phone shows it.">
        What I&apos;ve built
      </Head>
      <div className="projects">
        {projects.map((p, k) => (
          <Project key={p.id} asset={asset} p={p} k={k} />
        ))}
      </div>
    </Room>
  );
}

function Tools({ asset }) {
  return (
    <Room i={4}>
      <Head i={4} id="tools" lead="MySQL or PostgreSQL underneath, Laravel APIs in the middle, React and React Native on top.">
        The stack: database, API and interface
      </Head>
      <ol className="pillars" data-trigger-group>
        {stackLayers.map((layer, k) => (
          <li className="pillar" key={layer.word} data-trigger={`layer-${k}`} style={{ "--k": k }}>
            <div className="pillar__cap" aria-hidden="true" />
            <div className="pillar__shaft">
              <h3 className="pillar__word">{layer.word}</h3>
              <p className="pillar__detail">{layer.detail}</p>
              <ul className="pillar__tools">
                {layer.tools.map((t) => (
                  <li key={t.name}>
                    <Icon asset={asset} id={t.icon} size={20} />
                    {t.name}
                  </li>
                ))}
              </ul>
            </div>
            <div className="pillar__foot" aria-hidden="true" />
          </li>
        ))}
      </ol>
      <div className="slab" data-scan>
        <h3 className="slab__title">Inventory: technologies I work with</h3>
        <div className="slab__groups">
          {skillGroups.map((g) => (
            <div className="slab__group" key={g.id}>
              <h4>{g.title}</h4>
              <ul>
                {g.items.map((item) => {
                  const where = usedAt(item.name);
                  return (
                    <li className="slot" key={item.name}>
                      <span className="slot__icon">
                        <Icon asset={asset} id={item.icon} size={24} />
                      </span>
                      <span className="slot__name">{item.name}</span>
                      {where && <span className="slot__where">{where}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Room>
  );
}

function Shrine() {
  return (
    <Room i={5}>
      <Head i={5} id="shrine" lead={workflow.summary}>
        Meet my assistants, from plan to deploy
      </Head>
      <ol className="knights">
        {workflow.steps.map((a, k) => (
          <li className={`knight ${k === 5 ? "knight--drone" : ""}`.trim()} key={a.name} data-trigger={`knight-${k}`} style={{ "--a": a.accent }} tabIndex={0}>
            <div className="knight__stage" aria-hidden="true">
              {k < 5 ? (
                <>
                  <canvas className="knight__brazier" data-sprite="brazier" width="12" height="18" />
                  <canvas className="knight__sprite" data-sprite="knight" data-accent={a.accent} data-gear={a.gear} width="20" height="24" />
                </>
              ) : (
                <canvas className="knight__sprite knight__sprite--drone" data-sprite="drone" data-accent={a.accent} width="11" height="7" />
              )}
            </div>
            <div className="knight__plaque">
              <p className="knight__model">
                {a.model} · {a.name} <span className="knight__tag">{a.tag}</span>
              </p>
              <h3 className="knight__step">{a.title}</h3>
              <p className="knight__detail">{a.detail}</p>
              <ul className="knight__specs">
                {a.specs.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </Room>
  );
}

function Sky() {
  return (
    <section className="room room--sky" id="sky" data-room={6} aria-labelledby="sky-h" style={{ "--c": css(6) }}>
      <canvas className="sky__stars" data-sky aria-hidden="true" />
      <div className="room__inner">
        <header className="room__head">
          <p className="room__tag">
            <span className="room__num">{ROMAN[6]}</span> {CHAMBERS[6]}
          </p>
          <h2 className="room__title" id="sky-h" data-type>
            {close.title}
          </h2>
        </header>
        <div className="sign" data-trigger="stars">
          <canvas className="sign__drone" data-sprite="drone" data-accent="#dfe8ff" width="11" height="7" aria-hidden="true" />
          <div className="sign__panel">
            <p className="sign__lead">{close.lead}</p>
            <ul className="sign__links">
              <li>
                <a className="btn btn--gold" href={mail}>
                  <span className="sign__k">Email</span> {profile.email}
                </a>
              </li>
              <li>
                <a className="btn" href={profile.phoneHref}>
                  <span className="sign__k">Phone</span> {profile.phone}
                </a>
              </li>
              <li>
                <a className="btn" href={profile.github} rel="noopener">
                  <span className="sign__k">GitHub</span> hackieron
                </a>
              </li>
              <li>
                <a className="btn" href={profile.linkedin} rel="noopener">
                  <span className="sign__k">LinkedIn</span> krnalbania
                </a>
              </li>
            </ul>
          </div>
        </div>
        <footer className="foot">
          <p className="foot__who">
            {profile.name}, {profile.role.toLowerCase()} in the {profile.location}, <span data-clock>{profile.timezone}</span>.
          </p>
          <p className="foot__links">
            <a href="%BASE_URL%">Walk the ruin in 3D</a>
            <a href={ORIGINAL}>The original edition</a>
            <a href="#threshold">Back to the door ▲</a>
          </p>
          <p className="foot__legal">
            &copy; 2026 {profile.name}. Product names and logos are trademarks of their owners.
          </p>
        </footer>
      </div>
    </section>
  );
}

function Gallery() {
  return (
    <dialog className="gallery" data-gallery aria-labelledby="gallery-h">
      <div className="gallery__frame">
        <header className="gallery__head">
          <h2 className="gallery__title" id="gallery-h" data-g-title>
            Gallery
          </h2>
          <p className="gallery__count" data-g-count />
          <button type="button" className="pad__b gallery__close" data-g-close aria-label="Close the gallery">
            ✕
          </button>
        </header>
        <div className="gallery__main">
          <button type="button" className="pad__b" data-g-step="-1" aria-label="Previous screen">
            ◀
          </button>
          <figure className="gallery__figure">
            <img data-g-img alt="" />
            <figcaption data-g-cap aria-live="polite" />
          </figure>
          <button type="button" className="pad__b" data-g-step="1" aria-label="Next screen">
            ▶
          </button>
        </div>
        <ol className="gallery__thumbs" data-g-thumbs />
      </div>
    </dialog>
  );
}

export default function Classic({ asset }) {
  return (
    <>
      <Hud />
      <Dungeon />
      <main id="main" className="rooms">
        <Threshold />
        <Tablets />
        <Service />
        <Works asset={asset} />
        <Tools asset={asset} />
        <Shrine />
        <Sky />
      </main>
      <Gallery />
      <div className="toasts" data-toasts aria-hidden="true" />
    </>
  );
}
