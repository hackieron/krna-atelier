// How the visitor moves. One scroll gesture is one step: the wheel adds up
// until it passes a threshold, takes a step, then waits for the gesture (and
// a trackpad's momentum) to die down before it listens again, so a long
// flick is a step or two, never a sprint. The arrow keys, W and S, Page
// Up/Down and the space bar step too; a swipe up or down on a touch screen
// steps, a sideways drag turns the head, and a tap reads what it lands on.
// The mouse turns the head a little towards it and lights up what is
// carved under it.
export function bindControls(world, hud, canvas) {
  const ndc = (x, y) => [(x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1];
  const busy = () => hud.reading || !document.body.classList.contains("is-walking");

  let acc = 0;
  let quietUntil = 0;
  let lockedAt = 0;
  addEventListener(
    "wheel",
    (e) => {
      if (busy()) return;
      e.preventDefault();
      const now = performance.now();
      const dy = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? innerHeight : 1);
      if (lockedAt) {
        // wait for the gesture to end, or a second at most
        if (now < quietUntil && now - lockedAt < 1000) {
          quietUntil = now + 160;
          return;
        }
        lockedAt = 0;
        acc = 0;
      }
      acc += dy;
      if (Math.abs(acc) > 55) {
        world.step(Math.sign(acc));
        acc = 0;
        lockedAt = now;
        quietUntil = now + 160;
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
  });
  canvas.addEventListener("click", (e) => {
    if (busy()) return;
    hud.read(world.click(...ndc(e.clientX, e.clientY)));
  });

  // touch: swipe to step, drag sideways to look, tap to read
  let t0 = null;
  canvas.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      t0 = { x: t.clientX, y: t.clientY, lx: t.clientX, time: performance.now() };
    },
    { passive: true },
  );
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (!t0 || busy()) return;
      const t = e.touches[0];
      const dx = t.clientX - t0.x;
      if (Math.abs(dx) > Math.abs(t.clientY - t0.y)) world.drag(t.clientX - t0.lx);
      t0.lx = t.clientX;
    },
    { passive: true },
  );
  canvas.addEventListener("touchend", (e) => {
    if (!t0 || busy()) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - t0.x;
    const dy = t.clientY - t0.y;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) world.step(dy < 0 ? 1 : -1);
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && performance.now() - t0.time < 400) {
      hud.read(world.click(...ndc(t.clientX, t.clientY)));
    }
    t0 = null;
  });
}
