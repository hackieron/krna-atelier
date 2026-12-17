// The ruin's page: everything around the 3D walk, rendered once to static
// HTML (scripts/vite-atelier.js) like the atelier page.
//
// - the canvas the ruin draws into, a vignette over it, and a fade for jumps
// - the HUD: my name, the classic page, the switch between the path and
//   free roam, the sound torch, the rail of chambers, the hint line, and step
//   buttons for touch and keyboard
// - down the left side, the keys (each lights up while it is held) and the
//   minimap under them; the full map (the atlas) opens over the walk, with
//   the chambers to go to, what has been found and a legend
// - the crosshair and the "click to look" prompt for free roam with a mouse
// - the intro screen with its load bar, the choice of how to walk (the path,
//   by scrolling, or free roam, with the keys) and the "Light the torch"
//   button
// - the reading card and the contact panel that opens under the stars
// - and the whole portfolio again as plain, semantic text. It is clipped out
//   of sight but never hidden, so a screen reader or a search engine reads
//   all of it; the reading card shows its articles when you click a tablet.
import { profile, stats, experience, projects, stackLayers, skillGroups, workflow } from "./data.js";

const CHAMBERS = ["Threshold", "Tablets", "Service", "Works", "Tools", "Shrine", "Sky"];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
// what each chamber holds, for the full map's list
const HOLDS = [
  "My name over the door",
  "Who I am, and the figures",
  "Where I have worked",
  "The projects and their apps",
  "The stack",
  "How I work",
  "Write to me",
];

// a keycap's arrow, pointing up and turned as needed
const Arrow = ({ turn = 0 }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" style={{ rotate: `${turn}deg` }}>
    <path d="M8 13V3.5M4 7l4-4 4 4" />
  </svg>
);

// the full map's legend, each with its mark as the map draws it
const LEGEND = [
  ["You, and what you can see", <path key="i" d="M14 8 3 13l3-5-3-5z" fill="#f6dc9e" stroke="#140d08" />],
  ["The path", <path key="i" d="M1 8h14" stroke="#d2a95c" strokeDasharray="0.1 3.4" strokeLinecap="round" strokeWidth="2" />],
  ["A trap, still set", <g key="i"><rect x="3" y="3" width="10" height="10" fill="#3a2e23" stroke="rgba(234,223,200,.5)" /><circle cx="8" cy="8" r="3" fill="none" stroke="rgba(234,223,200,.5)" /></g>],
  ["A trap that has gone off", <g key="i"><rect x="3" y="3" width="10" height="10" fill="rgba(255,180,58,.3)" stroke="#ffb43a" /><circle cx="8" cy="8" r="3" fill="none" stroke="#ffb43a" /></g>],
  ["Something to read", <path key="i" d="M8 3l5 5-5 5-5-5z" fill="#120d09" stroke="#d2a95c" />],
  ["Read already", <path key="i" d="M8 3l5 5-5 5-5-5z" fill="#d2a95c" stroke="#d2a95c" />],
  ["A brazier", <g key="i"><circle cx="8" cy="8" r="6" fill="rgba(255,138,60,.35)" /><circle cx="8" cy="8" r="2" fill="#ff8a3c" /></g>],
  ["A pillar", <circle key="i" cx="8" cy="8" r="4.5" fill="#5d4c3a" stroke="rgba(234,223,200,.6)" />],
  ["A knight, in its colour", <circle key="i" cx="8" cy="8" r="4.5" fill="#b48cff" stroke="#140d08" />],
  ["A hologram projector", <g key="i"><circle cx="8" cy="8" r="5" fill="#3a3f45" stroke="#22e8ff" strokeWidth="1.5" /><circle cx="8" cy="8" r="1.5" fill="#22e8ff" /></g>],
  ["The drone", <g key="i"><circle cx="8" cy="8" r="6" fill="rgba(34,232,255,.25)" /><circle cx="8" cy="8" r="2.2" fill="#f2f7ff" /></g>],
];

const TorchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="ruin-icon">
    <path d="M12 2.5c1.8 2 3 3.4 3 5.2a3 3 0 0 1-6 0c0-1 .5-1.8 1.2-2.6.2 1 .8 1.6 1.4 1.6-.6-1.4-.2-2.8.4-4.2Z" fill="currentColor" className="ruin-icon__flame" />
    <path d="M9 11h6l-1.5 3h-3zM11 14h2l-.3 7.5h-1.4z" fill="currentColor" />
  </svg>
);

export default function Ruin({ classic }) {
  const mail = `mailto:${profile.email}`;
  return (
    <>
      <canvas className="ruin-canvas" aria-hidden="true" />
      <div className="ruin-vignette" aria-hidden="true" />
      <div className="ruin-fade" aria-hidden="true" />

      <header className="ruin-hud ruin-hud--top">
        <a className="ruin-brand" href="#ruin-text">
          <span className="ruin-brand__mark" aria-hidden="true">KRA</span>
          <span className="ruin-brand__name">{profile.name}</span>
        </a>
        <div className="ruin-hud__actions">
          <a className="ruin-link" href={classic}>
            Classic<span className="ruin-link__more"> page</span>
          </a>
          <div className="ruin-mode" role="group" aria-label="How you walk">
            <button type="button" data-mode="path" aria-pressed="true">Path</button>
            <button type="button" data-mode="free" aria-pressed="false">Roam</button>
          </div>
          <button className="ruin-sound" type="button" aria-pressed="false" data-sound>
            <TorchIcon />
            <span className="ruin-sound__label">Sound off</span>
          </button>
        </div>
      </header>

      <nav className="ruin-rail" aria-label="Chambers">
        <ol>
          {CHAMBERS.map((name, i) => (
            <li key={name}>
              <button type="button" data-chamber={i}>
                <span className="ruin-rail__num" aria-hidden="true">{["I", "II", "III", "IV", "V", "VI", "VII"][i]}</span>
                <span className="ruin-rail__name">{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <p className="ruin-hint" aria-live="polite" data-hint />

      <div className="ruin-aim" aria-hidden="true" />
      <p className="ruin-lockhint" aria-hidden="true">
        <span className="ruin-lockhint__main">Click to look around</span>
        <span className="ruin-lockhint__sub">The mouse turns your head. Esc lets it go</span>
      </p>

      <aside className="ruin-side" aria-label="Keys and map">
        <div className="ruin-keys" aria-hidden="true">
          <div className="ruin-keys__set">
            <span className="ruin-key ruin-key--up" data-key="KeyW">W</span>
            <span className="ruin-key" data-key="KeyA">A</span>
            <span className="ruin-key" data-key="KeyS">S</span>
            <span className="ruin-key" data-key="KeyD">D</span>
          </div>
          <div className="ruin-keys__set">
            <span className="ruin-key ruin-key--up" data-key="ArrowUp"><Arrow /></span>
            <span className="ruin-key" data-key="ArrowLeft"><Arrow turn={-90} /></span>
            <span className="ruin-key" data-key="ArrowDown"><Arrow turn={180} /></span>
            <span className="ruin-key" data-key="ArrowRight"><Arrow turn={90} /></span>
          </div>
          <span className="ruin-key ruin-key--wide" data-key="Shift">Shift</span>
          <p className="ruin-keys__note" data-keys-note>Scroll to walk</p>
          <p className="ruin-keys__esc">
            <span className="ruin-key ruin-key--esc" data-key="Escape">Esc</span>
            <span data-keys-esc>for the mouse cursor</span>
          </p>
        </div>

        <section className="ruin-map" aria-label="Map">
          <div className="ruin-map__head">
            <p className="ruin-map__where">
              <span data-map-num>I</span> <span data-map-name>Threshold</span>
            </p>
            <button type="button" className="ruin-map__open" data-map-open aria-label="Open the full map">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" /></svg>
            </button>
          </div>
          <canvas className="ruin-map__canvas" aria-hidden="true" data-map-mini />
          <p className="ruin-map__foot">
            <span><kbd>M</kbd> full map</span>
            <span data-map-tally />
          </p>
        </section>
      </aside>

      <div className="ruin-steps">
        <button type="button" className="ruin-steps__map" data-map-open aria-label="Open the map">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4l4-1.5 4 1.5 4-1.5v9.5L10 13.5 6 12l-4 1.5zM6 2.5V12M10 4v9.5" /></svg>
        </button>
        <button type="button" data-step="1" aria-label="Step forward">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 10.5 8 5.5l5 5" /></svg>
        </button>
        <button type="button" data-step="-1" aria-label="Step back">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5 8 10.5l5-5" /></svg>
        </button>
      </div>

      <section className="ruin-intro" data-state="loading" aria-labelledby="ruin-title">
        <div className="ruin-intro__inner">
          <p className="ruin-intro__eyebrow">A portfolio you walk through</p>
          <h1 id="ruin-title" className="ruin-intro__title">{profile.name}</h1>
          <p className="ruin-intro__role">
            {profile.role} · {profile.location}
          </p>
          <p className="ruin-intro__lede">
            Take the torch and walk the ruin. The traps are harmless, and each one opens a part of my work. The way out
            is under the stars.
          </p>
          <div className="ruin-intro__bar" aria-hidden="true"><span /></div>
          <fieldset className="ruin-ways">
            <legend className="ruin-ways__legend">How would you like to walk?</legend>
            <div className="ruin-ways__list">
              <label className="ruin-way">
                <input type="radio" name="ruin-way" value="path" defaultChecked data-way />
                <span className="ruin-way__name">Follow the path</span>
                <span className="ruin-way__how" data-touch="Swipe up, or hold the arrow. The walk is laid out for you, stop by stop.">
                  Scroll, swipe or press <kbd>↑</kbd> <kbd>↓</kbd>. The walk is laid out for you, stop by stop.
                </span>
              </label>
              <label className="ruin-way">
                <input type="radio" name="ruin-way" value="free" data-way />
                <span className="ruin-way__name">Roam free</span>
                <span className="ruin-way__how" data-touch="Hold the arrow to walk, and drag to look. Wander wherever you like.">
                  <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys to walk and the mouse to look, as in
                  a game. <kbd>Esc</kbd> gives you the cursor back.
                </span>
              </label>
            </div>
          </fieldset>
          <div className="ruin-intro__actions">
            <button className="ruin-enter" type="button" disabled data-enter>
              <TorchIcon />
              <span data-enter-label>Carving the stones…</span>
            </button>
            <label className="ruin-check">
              <input type="checkbox" data-sound-intro /> Play sound
            </label>
          </div>
          <p className="ruin-intro__keys">
            Click or tap what is carved to read it, and press M for the map. You can switch ways at any time, top right.
          </p>
          <p className="ruin-intro__fallback">
            This walk needs WebGL 2, which this browser does not offer. The <a href={classic}>classic page</a> has all of it.
          </p>
          <a className="ruin-link ruin-intro__classic" href={classic}>Or read the classic page</a>
        </div>
      </section>

      <dialog className="ruin-card" aria-labelledby="ruin-card-title">
        <form method="dialog">
          <button className="ruin-card__close" type="submit" aria-label="Close">×</button>
        </form>
        <div className="ruin-card__body" data-card />
      </dialog>

      <dialog className="ruin-atlas" aria-labelledby="ruin-atlas-title">
        <div className="ruin-atlas__map">
          <canvas className="ruin-atlas__canvas" aria-hidden="true" data-atlas-canvas />
          <p className="ruin-atlas__tip" aria-hidden="true" data-atlas-tip />
        </div>
        <div className="ruin-atlas__side">
          <p className="ruin-atlas__eyebrow">The map</p>
          <h2 id="ruin-atlas-title" className="ruin-atlas__title">The ruin, chamber by chamber</h2>
          <ol className="ruin-atlas__rooms">
            {CHAMBERS.map((name, i) => (
              <li key={name}>
                <button type="button" data-atlas-room={i}>
                  <span className="ruin-atlas__num" aria-hidden="true">{ROMAN[i]}</span>
                  <span className="ruin-atlas__room">
                    <span className="ruin-atlas__name">{name}</span>
                    <span className="ruin-atlas__holds">{HOLDS[i]}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <dl className="ruin-atlas__tally">
            <div><dt>Traps sprung</dt><dd data-tally-traps>0</dd></div>
            <div><dt>Read</dt><dd data-tally-read>0</dd></div>
          </dl>
          <ul className="ruin-atlas__legend">
            {LEGEND.map(([label, icon]) => (
              <li key={label}>
                <svg viewBox="0 0 16 16" aria-hidden="true">{icon}</svg>
                {label}
              </li>
            ))}
          </ul>
          <p className="ruin-atlas__keys">
            Scroll to zoom and drag to move about. Click a chamber to go there, or a diamond to read it. <kbd>M</kbd> or{" "}
            <kbd>Esc</kbd> closes the map.
          </p>
        </div>
        <form method="dialog">
          <button className="ruin-atlas__close" type="submit" aria-label="Close the map">×</button>
        </form>
      </dialog>

      <aside className="ruin-contact" aria-label="Contact" inert>
        <p className="ruin-contact__eyebrow">Written in the stars</p>
        <h2 className="ruin-contact__title ruin-clip">Write to me</h2>
        <ul>
          <li><a href={mail}>{profile.email}</a></li>
          <li><a href={profile.phoneHref}>{profile.phone}</a></li>
          <li><a href={profile.github} target="_blank" rel="noreferrer">GitHub</a></li>
          <li><a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
        </ul>
        <div className="ruin-contact__again">
          <button type="button" data-again>Walk again</button>
          <a href={classic}>Classic page</a>
        </div>
      </aside>

      <main id="ruin-text" className="ruin-text">
        <article id="read-name">
          <h2>{profile.name}</h2>
          <p>
            {profile.role}, {profile.location} ({profile.timezone})
          </p>
        </article>
        <article id="read-intro">
          <h2>Who I am</h2>
          <p>{profile.intro}</p>
        </article>
        <article id="read-stats">
          <h2>By the numbers</h2>
          <ul>
            {stats.map((s) => (
              <li key={s.label}>
                <strong>{s.value}</strong> {s.label}
              </li>
            ))}
          </ul>
        </article>

        <section aria-labelledby="ruin-exp">
          <h2 id="ruin-exp">Experience</h2>
          {experience.map((job, i) => (
            <article id={`read-job-${i}`} key={job.company}>
              <h3>
                {job.role}, {job.company}
              </h3>
              <p className="ruin-meta">{job.dates}</p>
              <ul>
                {job.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <p className="ruin-tags">{job.tech.join(" · ")}</p>
            </article>
          ))}
        </section>

        <section aria-labelledby="ruin-projects">
          <h2 id="ruin-projects">Projects</h2>
          {projects.map((p) => (
            <article id={`read-project-${p.id}`} key={p.id}>
              <h3>{p.title}</h3>
              <p className="ruin-meta">
                {p.tagline} · {p.kind} · {p.status}
              </p>
              <p>{p.description}</p>
              <ul>
                {p.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <p className="ruin-tags">{p.tech.join(" · ")}</p>
              <p>
                <a href={p.url} target="_blank" rel="noreferrer">
                  The code on GitHub
                </a>
              </p>
            </article>
          ))}
        </section>

        <section aria-labelledby="ruin-stack">
          <h2 id="ruin-stack">The stack</h2>
          {stackLayers.map((layer, i) => (
            <article id={`read-stack-${i}`} key={layer.word}>
              <h3>{layer.word}</h3>
              <p>{layer.detail}</p>
              <p className="ruin-tags">{layer.tools.map((t) => t.name).join(" · ")}</p>
            </article>
          ))}
          <article id="read-skills">
            <h3>The tools of the trade</h3>
            {skillGroups.map((g) => (
              <p key={g.id}>
                <strong>{g.title}:</strong> {g.items.map((i) => i.name).join(", ")}
              </p>
            ))}
          </article>
        </section>

        <section aria-labelledby="ruin-workflow">
          <h2 id="ruin-workflow">How I work</h2>
          <article id="read-summary">
            <h3>How I work</h3>
            <p>{workflow.summary}</p>
          </article>
          {workflow.steps.map((a, i) => (
            <article id={`read-agent-${i}`} key={a.name}>
              <h3>
                {a.name}, {a.title}
              </h3>
              <p className="ruin-meta">{a.model}</p>
              <p>{a.detail}</p>
              <ul>
                {a.specs.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section aria-labelledby="ruin-contact">
          <h2 id="ruin-contact">Contact</h2>
          <ul>
            <li><a href={mail}>{profile.email}</a></li>
            <li><a href={profile.phoneHref}>{profile.phone}</a></li>
            <li><a href={profile.github}>GitHub</a></li>
            <li><a href={profile.linkedin}>LinkedIn</a></li>
          </ul>
        </section>
      </main>
      <noscript>
        <p className="ruin-noscript">
          The walk needs JavaScript. The <a href={classic}>classic page</a> has everything.
        </p>
      </noscript>
    </>
  );
}
