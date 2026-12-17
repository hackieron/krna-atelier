// How the visitor moves. The wheel (or trackpad) asks for a step for every
// stretch of scrolling, and the world walks them at one steady pace, so a
// steady scroll is a steady walk and stopping the scroll stops you a step
// or two on. Holding an arrow key, W/S, Page Up/Down or the space bar keeps
// walking. A swipe up or down on a touch screen steps, a sideways drag turns
// the head, and a tap reads what it lands on. The mouse turns the head a
// little towards it and lights up what is carved under it.
//
// Over a hologram, the wheel and a drag (mouse or finger) leaf through its
// screens instead.
export function bindControls(world, hud, canvas) {
  const ndc = (x, y) => [(x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1];
  const busy = () => hud.reading || !document.body.classList.contains("is-walking");
  let mouse = [0, 0];

  const STRIDE = 90; // pixels of scrolling per step
  let acc = 0;
  let last = 0;
  addEventListener(
    "wheel",
    (e) => {
      if (busy()) return;
      e.preventDefault();
      const now = performance.now();
      const dy = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? innerHeight : 1);
      const dx = e.deltaX * (e.deltaMode === 1 ? 30 : 1);
      const holo = e.pointerType !== "touch" ? world.holoAt(...mouse) : null;
      if (holo) {
        holo.scrollBy((Math.abs(dx) > Math.abs(dy) ? dx : dy) / 260);
        return;
      }
      // a pause, or a change of direction, starts the count afresh
      if (now - last > 350 || Math.sign(dy) !== Math.sign(acc)) acc = 0;
      last = now;
      acc += dy;
      while (Math.abs(acc) >= STRIDE) {
        world.step(Math.sign(acc));
        acc -= Math.sign(acc) * STRIDE;
      }
    },
    { passive: false },
  );

  addEventListener("keydown", (e) => {
    if (busy() || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.target.closest?.("a, input, textarea") && e.key === " ") return;
    const k = e.key;
    if (["ArrowUp", "w", "W", "PageDown", " "].includes(k)) world.step(1);
    else if (["ArrowDown", "s", "S", "PageUp"].includes(k)) world.step(-1);
    else if (k === "ArrowLeft" || k === "a" || k === "A") world.drag(-60);
    else if (k === "ArrowRight" || k === "d" || k === "D") world.drag(60);
    else if (k === "Home") world.go(0);
    else return;
    e.preventDefault();
  });
  addEventListener("keyup", (e) => {
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(e.key)) world.recentre();
  });

  // mouse: look and hover, at most once a frame
  let pending = null;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    if (!pending) {
      requestAnimationFrame(() => {
        const [x, y] = pending;
        pending = null;
        if (busy()) return;
        world.look(x, y);
        world.pointer(x, y);
      });
    }
    pending = ndc(e.clientX, e.clientY);
    mouse = pending;
  });

  // mouse: drag a hologram sideways to leaf through its screens
  let drag = null;
  let dragged = false;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || busy()) return;
    const holo = world.holoAt(...ndc(e.clientX, e.clientY));
    if (!holo) return;
    drag = { holo, x: e.clientX, last: e.clientX, time: performance.now(), v: 0 };
    dragged = false;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const now = performance.now();
    const dx = e.clientX - drag.last;
    drag.v = dx / Math.max(1, now - drag.time);
    drag.last = e.clientX;
    drag.time = now;
    if (Math.abs(e.clientX - drag.x) > 6) dragged = true;
    drag.holo.drag(-dx / 240);
  });
  const endDrag = () => {
    if (!drag) return;
    drag.holo.release(-drag.v * 4);
    drag = null;
    canvas.style.cursor = "";
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener("click", (e) => {
    if (busy()) return;
    // the end of a drag is not a click
    if (dragged) {
      dragged = false;
      return;
    }
    hud.read(world.click(...ndc(e.clientX, e.clientY)));
  });

  // touch: swipe to step, drag sideways to look, tap to read
  let t0 = null;
  canvas.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      const holo = busy() ? null : world.holoAt(...ndc(t.clientX, t.clientY));
      t0 = { x: t.clientX, y: t.clientY, lx: t.clientX, time: performance.now(), holo, v: 0 };
    },
    { passive: true },
  );
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (!t0 || busy()) return;
      const t = e.touches[0];
      const dx = t.clientX - t0.x;
      if (Math.abs(dx) > Math.abs(t.clientY - t0.y)) {
        // on a hologram a sideways drag leafs through it; elsewhere it turns the head
        if (t0.holo) t0.holo.drag(-(t.clientX - t0.lx) / 160);
        else world.drag(t.clientX - t0.lx);
      }
      const now = performance.now();
      t0.v = (t.clientX - t0.lx) / Math.max(1, now - t0.time);
      t0.time = now;
      t0.lx = t.clientX;
    },
    { passive: true },
  );
  canvas.addEventListener("touchend", (e) => {
    if (!t0 || busy()) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - t0.x;
    const dy = t.clientY - t0.y;
    if (t0.holo) t0.holo.release(-t0.v * 6);
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) world.step(dy < 0 ? 1 : -1);
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      hud.read(world.click(...ndc(t.clientX, t.clientY)));
    }
    t0 = null;
  });
}
