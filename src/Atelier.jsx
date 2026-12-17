// The atelier edition of my portfolio: the same content as the original,
// set as a quiet, luxurious page. Espresso, ivory and bronze, Instrument
// Serif over Instrument Sans, hairlines instead of boxes, and my own app
// screens shown on a bronze-banded phone I rebuilt in Three.js
// (art/3d/phone, the img2threejs pipeline).
//
// It is rendered once to static HTML (scripts/vite-atelier.js) and built on
// the taste kit's system (public/kit): its grid, type scale, nav,
// moments and hover layer. The classes here are the kit's; the few the
// layout adds are in atelier.css. Nothing here animates by itself: the kit
// adds the hero's entrance, the hover states and the two moments (DateMate's
// photo chapters and the Inventory picture developing), and hero.js swaps
// the hero's still for the live 3D lineup.
import {
  profile,
  hero,
  about,
  stats,
  work,
  datemate,
  inventory,
  chapters,
  inventoryAlt,
  experience,
  experienceAlt,
  tilesAlt,
  workflowAlt,
  headings,
  stack,
  stackLayers,
  workflow,
  skillGroups,
  close,
  usedAt,
  icons,
  iconClass,
} from "./copy.js";

const Arrow = () => (
  <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path className="m-arrow__stem" d="M1 6h8" />
    <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
  </svg>
);

const Chev = () => (
  <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const mail = `mailto:${profile.email}`;

// The first edition of the portfolio, kept in its own repository (krna-portfolio).
const ORIGINAL = "https://hackieron.github.io/krna-portfolio/";

// A picture and its 720px phone copy (scripts/make-atelier-art.py makes
// both), so a phone never downloads the desktop file. The sizes are the
// widths each picture is really drawn at, measured at 390 to 1440: a frame
// crops its picture (object-fit: cover), so a tall frame draws it wider than
// the frame itself. A split picture is the column on a phone and a tablet,
// and nearly half the screen from 1024; the DateMate chapters draw at about
// 710px on a phone, the full 1600px file on a tablet and nearly the whole
// screen on a desktop; the closing picture draws at about 640px on a phone.
const SPLIT = "(max-width: 639px) 380px, (max-width: 1023px) calc(100vw - 40px), (max-width: 1279px) 48vw, 43vw";
const CHAPTER = "(max-width: 639px) 720px, (max-width: 1023px) 1600px, 95vw";
const CLOSE = "(max-width: 639px) 640px, (max-width: 1360px) calc(100vw - 96px), 1280px";
function pic(asset, name, width) {
  const full = asset(`src/assets/atelier/${name}.webp`);
  return { src: full, srcSet: `${asset(`src/assets/atelier/${name}-sm.webp`)} 720w, ${full} ${width}w` };
}

function Icon({ asset, id, size = 24 }) {
  const file = icons[id];
  if (!file) return null;
  return (
    <img
      className={`ic ic-${size} ${iconClass[id] ?? ""}`.trim()}
      src={asset(`icons/${file}.svg`)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
    />
  );
}

function Nav({ asset }) {
  return (
    <header className="nav">
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">
          Skip to content
        </a>
        <a className="nav__logo" href="#top">
          <span className="mark" data-mark="dots" aria-hidden="true" />
          {profile.name}
        </a>
        <nav className="nav__links" aria-label="Main">
          <div className="nav__item">
            <a className="nav__link" href="#about">
              About
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#work">
              Work <Chev />
            </a>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-3">
                  <p className="t-label">Projects</p>
                  <a href="#work">
                    {datemate.title}
                    <span>{datemate.tagline}</span>
                  </a>
                  <a href="#inventory">
                    Inventory app
                    <span>{inventory.tagline}</span>
                  </a>
                </div>
                <div className="menu-col span-3">
                  <p className="t-label">How I work</p>
                  <a href="#workflow">
                    Assistants
                    <span>Claude Code at every step</span>
                  </a>
                  <a href="#skills">
                    Technologies
                    <span>Frontend, mobile, backend, tools</span>
                  </a>
                </div>
                <a className="menu-card span-3 start-10" href="#work">
                  <div className="panel">
                    <img
                      className="frame__img"
                      src={asset("src/assets/atelier/menu-card.webp")}
                      alt="DateMate's welcome screen on a bronze-banded phone"
                      width="640"
                      height="400"
                      loading="lazy"
                    />
                  </div>
                  <span className="t-card">{datemate.title}</span>
                  <span className="t-small muted">{datemate.status}, 30 screens</span>
                </a>
              </div>
            </div>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#experience">
              Experience
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#stack">
              Stack
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#contact">
              Contact
            </a>
          </div>
        </nav>
        <div className="nav__actions">
          <a className="btn btn--primary" href="#contact">
            {close.action}
          </a>
        </div>
        <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}

function Hero({ asset }) {
  return (
    <section className="hero hero--product" data-enter aria-labelledby="hero-h">
      <div className="wrap">
        <div className="hero-text hero__in">
          <div className="hero__head">
            <div>
              <h1 id="hero-h">
                {profile.name}, <em>{profile.role.toLowerCase()}</em>
              </h1>
              <p className="hero__lead">{hero.lead}</p>
            </div>
            <div className="btn-row">
              <a className="btn btn--primary" href="#contact">
                {close.action}
              </a>
              <a className="btn btn--secondary" href="#work">
                View my projects
              </a>
            </div>
          </div>
          {/* hero.js lays the live 3D lineup over this still once it has drawn a frame. The
              still and the canvas are one picture of the product (the procedural phone), so the
              stage carries data-product for the taste checker */}
          <div className="hero__stage" data-atelier-stage data-product="phone">
            <img
              className="is-cutout"
              src={asset("src/assets/atelier/hero-poster.webp")}
              srcSet={`${asset("src/assets/atelier/hero-poster-sm.webp")} 720w, ${asset("src/assets/atelier/hero-poster.webp")} 2560w`}
              sizes="(max-width: 1023px) calc(100vw - 48px), 1280px"
              alt="Five bronze-banded phones in a shallow arc, showing the Inventory app and DateMate"
              width="2560"
              height="1132"
              fetchPriority="high"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function About({ asset }) {
  return (
    <section className="section" id="about" aria-labelledby="about-h">
      <div className="wrap grid">
        <div className="span-7 stack-6">
          <div className="section-head">
            <h2 id="about-h">{about.title}</h2>
            <p className="t-lead">{about.body}</p>
          </div>
          <dl className="stats">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="muted">{s.label}</dt>
                <dd className="t-stat">{s.value}</dd>
              </div>
            ))}
          </dl>
          <p>
            <a className="link" href="#experience">
              {about.link}
            </a>
          </p>
        </div>
        <div className="span-5 start-8">
          <div className="atelier-photo">
            <img {...pic(asset, "about", 960)} sizes={SPLIT} alt={about.alt} width="960" height="1120" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

function DateMate({ asset }) {
  return (
    <section className="section" id="work" data-moment="photo-chapters" aria-labelledby="work-h">
      <div className="wrap mo-ph">
        <div className="mo-ph__head">
          <h2 id="work-h">
            {datemate.title}, a {datemate.tagline.toLowerCase()}
          </h2>
          <p>
            {datemate.description} {work.lead}
          </p>
          <p>
            <a className="link" href={datemate.url}>
              Read DateMate's code on GitHub
            </a>
          </p>
        </div>
        <ol className="mo-ph__list">
          {chapters.map((c) => (
            <li className="mo-ph__ch" key={c.id}>
              <figure className="mo-ph__pic">
                <img {...pic(asset, `dm-${c.id}`, 1600)} sizes={CHAPTER} alt={c.alt} width="1600" height="900" loading="lazy" />
              </figure>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Inventory({ asset }) {
  return (
    <section className="section" id="inventory" aria-labelledby="inventory-h">
      <div className="wrap grid">
        <div className="span-7 stack-5">
          <div className="section-head">
            <h2 id="inventory-h">
              {inventory.title}. <span className="muted">{inventory.tagline}.</span>
            </h2>
            <p>{inventory.description}</p>
          </div>
          <ul className="rows">
            {inventory.highlights.map((line) => (
              <li key={line}>
                <span className="rows__name atelier-line">{line}</span>
              </li>
            ))}
          </ul>
          <p className="t-small">{inventory.tech.join(" · ")}</p>
          <p>
            <a className="link" href={inventory.url}>
              Read the code on GitHub
            </a>
          </p>
        </div>
        {/* picture-develops: the film look comes by itself on a service page */}
        <figure className="develop span-5 start-8" data-moment="picture-develops">
          <img {...pic(asset, "inventory", 1000)} sizes={SPLIT} alt={inventoryAlt} width="1000" height="1360" loading="lazy" />
        </figure>
      </div>
    </section>
  );
}

function Experience({ asset }) {
  return (
    <section className="section ground-inverse" id="experience" aria-labelledby="experience-h">
      <div className="wrap grid">
        <div className="span-7 stack-6">
          <div className="section-head">
            <h2 id="experience-h">{headings.experience}</h2>
          </div>
          {experience.map((job) => (
            <article className="stack-3 atelier-job" key={job.company}>
              <p className="t-small muted">{job.dates}</p>
              <h3>
                {job.role}, <span className="atelier-at">{job.company}</span>
              </h3>
              <ul className="atelier-points">
                {job.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <p className="t-small">{job.tech.join(" · ")}</p>
            </article>
          ))}
        </div>
        <div className="span-5 start-8">
          <div className="atelier-photo">
            <img {...pic(asset, "experience", 960)} sizes={SPLIT} alt={experienceAlt} width="960" height="1202" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Stack({ asset }) {
  return (
    <section className="section" id="stack" aria-labelledby="stack-h">
      <div className="wrap grid">
        <div className="span-7 stack-6">
          <div className="section-head">
            <h2 id="stack-h">{stack.title}</h2>
            <p className="t-lead">{stack.lead}</p>
          </div>
          <ul className="rows">
            {[...stackLayers].reverse().map((layer) => (
              <li key={layer.word}>
                <span className="rows__name">{layer.word}</span>
                <p className="muted">{layer.detail}</p>
                <span className="rows__value atelier-tools">
                  {layer.tools
                    .filter((t) => icons[t.icon])
                    .filter((t, i, all) => all.findIndex((o) => o.icon === t.icon) === i)
                    .slice(0, 4)
                    .map((t) => (
                      <span className="ic-tile ic-tile--32" key={t.name} title={t.name}>
                        <Icon asset={asset} id={t.icon} size={20} />
                      </span>
                    ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="span-5 start-8">
          <div className="atelier-photo atelier-photo--stack">
            <img {...pic(asset, "stack", 1000)} sizes={SPLIT} alt={stack.alt} width="1000" height="1360" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Workflow({ asset }) {
  return (
    <section className="section" id="workflow" aria-labelledby="workflow-h">
      <div className="wrap grid">
        <div className="span-7 stack-6">
          <div className="section-head">
            <h2 id="workflow-h">{headings.workflow}</h2>
            <p className="t-lead">{workflow.summary}</p>
          </div>
          <ol className="atelier-steps">
            {workflow.steps.map((step, i) => (
              <li key={step.title}>
                <h3>
                  <span className="atelier-step-num" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {step.title}
                </h3>
                <p className="t-small muted">
                  {step.name}, {step.model}
                </p>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="span-5 start-8">
          <div className="atelier-photo">
            <img {...pic(asset, "workflow", 1000)} sizes={SPLIT} alt={workflowAlt} width="1000" height="1360" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Skills({ asset }) {
  return (
    <section className="section" id="skills" aria-labelledby="skills-h">
      <div className="wrap grid">
        <div className="span-7">
          <div className="section-head">
            <h2 id="skills-h">{headings.skills}</h2>
          </div>
          <div className="atelier-groups">
            {skillGroups.map((group) => (
              <div key={group.id}>
                <h3 className="atelier-group">{headings.groups[group.id] ?? group.title}</h3>
                <ul className="atelier-tools-list">
                  {group.items.map((item) => {
                    const where = usedAt(item.name);
                    return (
                      <li key={item.name}>
                        <span className="atelier-tool">{item.name}</span>
                        {where && <span className="t-small muted">{where}</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="span-5 start-8">
          <div className="atelier-photo">
            <img {...pic(asset, "tiles", 1000)} sizes={SPLIT} alt={tilesAlt} width="1000" height="1360" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer({ asset }) {
  return (
    <footer className="footer closing footer--dark ground-inverse" id="contact" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--photo">
          <div className="section-head--split">
            <div>
              <h2 id="close-h">{close.title}</h2>
              <p className="t-lead">{close.lead}</p>
            </div>
            <a className="btn btn--primary" href={mail}>
              {close.action}
              <Arrow />
            </a>
          </div>
          <div className="close__media">
            <img
              {...pic(asset, "close", 1600)}
              sizes={CLOSE}
              alt={close.alt}
              width="1600"
              height="1102"
              loading="lazy"
              data-source="client"
              data-subject="the developer's devices"
            />
          </div>
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-4 stack-4">
              <a className="footer__mark" href="#top">
                <span className="mark" data-mark="dots" aria-hidden="true" />
                {profile.name}
              </a>
              <p className="footer__lede">
                {profile.role} in the {profile.location}, <span data-atelier-clock>{profile.timezone}</span>.
              </p>
            </div>
            <div className="span-2 footer__col">
              <h3>About</h3>
              <ul>
                <li>
                  <a href="#about">About me</a>
                </li>
                <li>
                  <a href="#experience">Experience</a>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Work</h3>
              <ul>
                <li>
                  <a href="#work">{datemate.title}</a>
                </li>
                <li>
                  <a href="#inventory">Inventory app</a>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Stack</h3>
              <ul>
                <li>
                  <a href="#stack">Three layers</a>
                </li>
                <li>
                  <a href="#workflow">Assistants</a>
                </li>
                <li>
                  <a href="#skills">Technologies</a>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Contact</h3>
              <ul>
                <li>
                  <a href={mail}>{profile.email}</a>
                </li>
                <li>
                  <a href={profile.phoneHref}>{profile.phone}</a>
                </li>
                <li>
                  <a href={profile.github}>GitHub</a>
                </li>
                <li>
                  <a href={profile.linkedin}>LinkedIn</a>
                </li>
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>&copy; 2026 {profile.name}</span>
            <a href="%BASE_URL%">Walk the ruin</a>
            <a href={ORIGINAL}>The original edition</a>
            <span className="credits">Product names and logos are trademarks of their owners</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function Atelier({ asset }) {
  return (
    <>
      {/* service · hero product (the live 3D lineup) · client palette: ivory, espresso, bronze ·
          instrument-serif · nav-mega · footer-dark · close-photo · rhythm dark-band · buttons block ·
          mark dots · moments photo-chapters (DateMate) and picture-develops (Inventory) */}
      <Nav asset={asset} />
      <main id="top">
        <Hero asset={asset} />
        <About asset={asset} />
        <DateMate asset={asset} />
        <Inventory asset={asset} />
        <Workflow asset={asset} />
        <Stack asset={asset} />
        <Experience asset={asset} />
        <Skills asset={asset} />
      </main>
      <Footer asset={asset} />
    </>
  );
}

