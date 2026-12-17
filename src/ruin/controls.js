// How the visitor moves, in either of the world's two modes.
//
// On the path, the wheel (or trackpad) asks for a step for every stretch of
// scrolling, and the world walks them at one steady pace, so a steady scroll
// is a steady walk and stopping the scroll stops you a step or two on.
// Holding an arrow key, W/S, Page Up/Down or the space bar keeps walking. A
// swipe up or down on a touch screen steps, a sideways drag turns the head,
// and a tap reads what it lands on. The mouse turns the head a little
// towards it.
//
// Roaming free, W A S D walk and sidestep, the arrow keys walk and turn, and
// Shift hurries. With a mouse it is played like a game: the ruin takes the
// pointer (pointer lock), the mouse turns the head, a crosshair marks the
// middle of the view, and a click reads what is under it. Opening the
// reading card or the map lets the pointer go, and closing them takes it
// back; Esc lets it go at any time (the keys at the side and the hint line
// say so whenever the ruin takes it), and a click on the ruin takes it again.
// On a touch screen (or in a browser that won't lock the pointer) a drag
// turns the head instead, and the HUD's step buttons walk while held. The
// wheel doesn't walk; it says how to.
//
// In both, M opens the map, what is carved lights up under the pointer, and
// over a hologram the wheel and a sideways drag leaf through its screens.
// The keys drawn down the left side light up while they are held.
const SENS = 0.0022; // radians a pixel, with the pointer locked

export function bindControls(world, hud, canvas, map) {
  const ndc = (x, y) => [(x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1];
  const walking = () => document.body.classList.contains("is-walking");
  const busy = () => hud.reading || map.isOpen || !walking();
  const aim = document.querySelector(".ruin-aim");
  const note = document.querySelector("[data-keys-note]");
  const escNote = document.querySelector("[data-keys-esc]");
  let toldEsc = -Infinity;
  const caps = new Map([...document.querySelectorAll("[data-key]")].map((k) => [k.dataset.key, k]));
  const capOf = (e) => caps.get(e.code?.startsWith("Shift") ? "Shift" : e.code) ?? caps.get(e.key);
  let mouse = [0, 0];

  // --- the pointer, locked for free roam -----------------------------------
  const canLock = "requestPointerLock" in Element.prototype && matchMedia("(pointer: fine)").matches;
  let failures = 0; // a lock refused twice from a click: fall back to dragging
  let resume = false;
  let asked = false;
  const locked = () => document.pointerLockElement === canvas;
  const fps = () => world.mode === "free" && canLock && failures < 2;

  function lock() {
    if (!fps() || locked()) return;
    try {
      canvas.requestPointerLock()?.catch?.(() => {});
    } catch {
      // refused outright: the pointerlockerror below counts it
    }
  }
  function unlock() {
    if (locked()) document.exitPointerLock();
  }
  // something opens over the walk: let the pointer go, and take it back after
  function pause() {
    resume ||= locked();
    world.release();
    for (const k of caps.values()) k.classList.remove("is-down");
    unlock();
    sync();
  }
  function carryOn() {
    if (resume && !busy()) lock();
    resume = false;
    sync();
  }
  function sync() {
    const on = locked();
    document.body.classList.toggle("is-locked", on);
    document.body.classList.toggle("wants-lock", !on && fps() && walking() && !hud.reading && !map.isOpen);
    if (!on) aim.classList.remove("is-on");
    note.textContent = world.mode === "path" ? "Scroll to walk" : fps() ? "Mouse to look" : "Drag to look";
    escNote.textContent = on || world.mode === "path" ? "for the mouse cursor" : "Click to look again";
  }
  document.addEventListener("pointerlockchange", () => {
    if (locked()) {
      failures = 0;
      // say how to get the cursor back, at most once a minute
      if (performance.now() - toldEsc > 60000) {
        toldEsc = performance.now();
        hud.say("Press Esc to use the mouse cursor");
      }
    } else world.release();
    asked = false;
    sync();
  });
  document.addEventListener("pointerlockerror", () => {
    if (asked && ++failures >= 2) hud.say("Drag to look");
    asked = false;
    sync();
  });
  addEventListener(
    "mousemove",
    (e) => {
      if (!locked()) return;
      const clamp = (d) => Math.max(-160, Math.min(160, d));
      world.turn(clamp(e.movementX), clamp(e.movementY), SENS);
    },
    { passive: true },
  );
  // what is under the crosshair, a few times a second
  setInterval(() => {
    if (!locked() || busy()) return;
    aim.classList.toggle("is-on", !!world.pointer(0, 0));
  }, 100);
  setInterval(sync, 400);
  document.querySelector(".ruin-card").addEventListener("close", carryOn);

  // --- the wheel -------------------------------------------------------------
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
      const holo = world.holoAt(...(locked() ? [0, 0] : mouse));
      if (holo) {
        holo.scrollBy((Math.abs(dx) > Math.abs(dy) ? dx : dy) / 260);
        return;
      }
      if (world.mode === "free") {
        hud.nudge();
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

  // --- keys ------------------------------------------------------------------
  // free roam: the keys that are held, by what they do. WASD go by where the
  // key sits (so they work on any layout), the arrows by name.
  const ROAM_KEYS = {
    KeyW: "fwd",
    ArrowUp: "fwd",
    KeyS: "back",
    ArrowDown: "back",
    KeyA: "left",
    KeyD: "right",
    ArrowLeft: "turnL",
    KeyQ: "turnL",
    ArrowRight: "turnR",
    KeyE: "turnR",
    ShiftLeft: "run",
    ShiftRight: "run",
  };
  const roamKey = (e) => ROAM_KEYS[e.code] ?? ROAM_KEYS[e.key];

  addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (walking() && !busy()) capOf(e)?.classList.add("is-down");
    // M opens and closes the map, whichever way the visitor walks
    if (e.code === "KeyM" && walking() && !hud.reading) {
      if (!e.repeat) map.toggle();
      e.preventDefault();
      return;
    }
    if (busy()) return;
    if (e.target.closest?.("a, input, textarea") && e.key === " ") return;
    const k = e.key;
    if (world.mode === "free") {
      const name = roamKey(e);
      if (name) world.press(name, true);
      else if (k === "Home") world.go(0);
      else return;
      e.preventDefault();
      return;
    }
    if (["ArrowUp", "w", "W", "PageDown", " "].includes(k)) world.step(1);
    else if (["ArrowDown", "s", "S", "PageUp"].includes(k)) world.step(-1);
    else if (k === "ArrowLeft" || k === "a" || k === "A") world.drag(-60);
    else if (k === "ArrowRight" || k === "d" || k === "D") world.drag(60);
    else if (k === "Home") world.go(0);
    else return;
    e.preventDefault();
  });
  addEventListener("keyup", (e) => {
    capOf(e)?.classList.remove("is-down");
    const name = roamKey(e);
    if (name) world.press(name, false);
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(e.key)) world.recentre();
  });
  // a key let go while the window was elsewhere never says so
  addEventListener("blur", () => {
    world.release();
    for (const k of caps.values()) k.classList.remove("is-down");
  });

  // --- the mouse, unlocked ------------------------------------------------------
  // look and hover, at most once a frame
  let pending = null;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || locked()) return;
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

  // drag a hologram sideways to leaf through its screens, or (roaming free
  // without the pointer locked) drag anywhere else to turn the head
  let drag = null;
  let dragged = false;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || busy() || locked()) return;
    if (fps()) return; // the click that follows takes the pointer
    const holo = world.holoAt(...ndc(e.clientX, e.clientY));
    if (!holo && world.mode !== "free") return;
    drag = { holo, x: e.clientX, y: e.clientY, last: e.clientX, lastY: e.clientY, time: performance.now(), v: 0 };
    dragged = false;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const now = performance.now();
    const dx = e.clientX - drag.last;
    const dy = e.clientY - drag.lastY;
    drag.v = dx / Math.max(1, now - drag.time);
    drag.last = e.clientX;
    drag.lastY = e.clientY;
    drag.time = now;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) dragged = true;
    if (drag.holo) drag.holo.drag(-dx / 240);
    else world.turn(dx, dy);
  });
  const endDrag = () => {
    if (!drag) return;
    drag.holo?.release(-drag.v * 4);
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
    // roaming free, the first click takes the pointer rather than reading
    if (fps() && !locked()) {
      asked = true;
      lock();
      return;
    }
    const hit = world.click(...(locked() ? [0, 0] : ndc(e.clientX, e.clientY)));
    if (hit) world.release();
    hud.read(hit);
    if (hud.reading) pause();
  });

  // --- touch: swipe to step, drag sideways to look, tap to read (roaming free,
  // a drag in any direction looks) ----------------------------------------------
  let t0 = null;
  canvas.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      const holo = busy() ? null : world.holoAt(...ndc(t.clientX, t.clientY));
      t0 = { x: t.clientX, y: t.clientY, lx: t.clientX, ly: t.clientY, time: performance.now(), holo, v: 0 };
    },
    { passive: true },
  );
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (!t0 || busy()) return;
      const t = e.touches[0];
      const dx = t.clientX - t0.x;
      const sideways = Math.abs(dx) > Math.abs(t.clientY - t0.y);
      // on a hologram a sideways drag leafs through it; elsewhere it turns the head
      if (sideways && t0.holo) t0.holo.drag(-(t.clientX - t0.lx) / 160);
      else if (world.mode === "free") world.turn((t.clientX - t0.lx) * 1.3, (t.clientY - t0.ly) * 1.3);
      else if (sideways) world.drag(t.clientX - t0.lx);
      const now = performance.now();
      t0.v = (t.clientX - t0.lx) / Math.max(1, now - t0.time);
      t0.time = now;
      t0.lx = t.clientX;
      t0.ly = t.clientY;
    },
    { passive: true },
  );
  canvas.addEventListener("touchend", (e) => {
    if (!t0 || busy()) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - t0.x;
    const dy = t.clientY - t0.y;
    if (t0.holo) t0.holo.release(-t0.v * 6);
    if (world.mode === "path" && Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) world.step(dy < 0 ? 1 : -1);
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      hud.read(world.click(...ndc(t.clientX, t.clientY)));
    }
    t0 = null;
  });

  return { lock, unlock, pause, carryOn, sync };
}
