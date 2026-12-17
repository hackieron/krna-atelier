// The HUD over the ruin: the hint line, the rail of chambers, the step
// buttons, the reading card and the contact panel under the stars. It knows
// the page's markup (src/Ruin.jsx) and talks to the world only through the
// API createWorld() returns.
const $ = (s) => document.querySelector(s);

export function makeHud(world) {
  const hint = $("[data-hint]");
  const card = $(".ruin-card");
  const cardBody = $("[data-card]");
  const contact = $(".ruin-contact");
  const fade = $(".ruin-fade");
  const railButtons = [...document.querySelectorAll("[data-chamber]")];
  const fwd = $('[data-step="1"]');
  const back = $('[data-step="-1"]');
  let hintTimer = 0;

  function say(text) {
    clearTimeout(hintTimer);
    if (!text) {
      hint.classList.add("is-quiet");
      return;
    }
    hint.classList.add("is-quiet");
    hintTimer = setTimeout(() => {
      hint.textContent = text;
      hint.classList.remove("is-quiet");
      hintTimer = setTimeout(() => hint.classList.add("is-quiet"), 5200);
    }, 250);
  }

  function step(i, s) {
    const c = s.chamber;
    railButtons.forEach((b, k) => {
      if (k === c) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
      b.classList.toggle("is-passed", k < c);
    });
    back.disabled = i === 0;
    fwd.disabled = i === world.steps.length - 1;
    if (s.hint) say(s.hint);
    if (i < world.steps.length - 1) close(contact);
  }

  function close(el) {
    el.classList.remove("is-open");
    el.inert = true;
  }

  function stars() {
    setTimeout(() => {
      contact.inert = false;
      contact.classList.add("is-open");
    }, 2600);
  }

  function read(hit) {
    if (!hit) return;
    cardBody.replaceChildren();
    if (hit.id.startsWith("fresco:")) {
      const fig = document.createElement("figure");
      const img = document.createElement("img");
      img.src = hit.src;
      img.alt = hit.caption;
      const cap = document.createElement("figcaption");
      cap.textContent = `${hit.title}: ${hit.caption}`;
      fig.append(img, cap);
      const h = document.createElement("h2");
      h.id = "ruin-card-title";
      h.textContent = hit.title;
      cardBody.append(h, fig);
    } else {
      const src = document.getElementById(hit.id);
      if (!src) return;
      const copy = src.cloneNode(true);
      copy.removeAttribute("id");
      const h = copy.querySelector("h2, h3");
      if (h) h.id = "ruin-card-title";
      cardBody.append(copy);
    }
    card.showModal();
  }

  async function jump(i) {
    fade.classList.add("is-on");
    await new Promise((r) => setTimeout(r, 480));
    world.go(i);
    fade.classList.remove("is-on");
  }

  railButtons.forEach((b, k) => b.addEventListener("click", () => jump(world.chambers[k].first)));
  fwd.addEventListener("click", () => world.step(1));
  back.addEventListener("click", () => world.step(-1));
  $("[data-again]").addEventListener("click", () => {
    close(contact);
    jump(0);
  });
  // a click on the dark round the card closes it
  card.addEventListener("click", (e) => {
    if (e.target === card) card.close();
  });

  return {
    step,
    stars,
    read,
    say,
    get reading() {
      return card.open;
    },
  };
}
