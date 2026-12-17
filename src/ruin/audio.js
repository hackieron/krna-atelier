// The ruin's sound, all synthesised with the Web Audio API: nothing is
// downloaded. It stays silent until the visitor turns it on (browsers only
// let a page make sound after a click anyway).
//
// - the torch: a bed of filtered noise with random pops, the crackle of fire
// - footsteps: a short thud and scuff of grit, sent through a stone reverb
// - traps: a click, a low rumble and the grind of stone on stone
// - the wind outside, and a hum underground that tightens as you go deeper
// - a whoosh when a fire catches, a rustle when a scroll unrolls
// - a soft run of chimes as the stars gather
// - the lost technology: a laser scan's sweep, a hologram's shimmer, a
//   knight's servos waking, the drone's hum
//
// Every method is safe to call while the sound is off: it does nothing.
export function makeSound() {
  let ac = null;
  let master;
  let verb;
  let noise;
  let wind;
  let hum;
  let crackleTimer = 0;
  let on = false;

  function impulse(seconds, decay) {
    const len = Math.round(ac.sampleRate * seconds);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);
    verb = ac.createConvolver();
    verb.buffer = impulse(2.8, 3);
    const wet = ac.createGain();
    wet.gain.value = 0.35;
    verb.connect(wet).connect(master);

    const len = ac.sampleRate * 2;
    noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // a little brown in the white, for weight
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = (Math.random() * 2 - 1) * 0.6 + last * 6;
    }

    // the fire's bed
    const bed = loop(0.035, "bandpass", 900, 0.6);
    bed.out.connect(master);
    // wind outside: low-passed noise, slowly swelling
    wind = loop(0, "lowpass", 420, 0.7);
    wind.out.connect(master);
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = 0.09;
    depth.gain.value = 160;
    lfo.connect(depth).connect(wind.filter.frequency);
    lfo.start();
    // the hum underground: two low sines a hair apart
    hum = ac.createGain();
    hum.gain.value = 0;
    for (const f of [55, 55.7, 82.5]) {
      const o = ac.createOscillator();
      o.frequency.value = f;
      const g = ac.createGain();
      g.gain.value = f > 80 ? 0.25 : 0.5;
      o.connect(g).connect(hum);
      o.start();
    }
    hum.connect(master);
  }

  function loop(gain, type, freq, q) {
    const src = ac.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const out = ac.createGain();
    out.gain.value = gain;
    src.connect(filter).connect(out);
    src.start();
    return { filter, out };
  }

  function burst({ dur = 0.2, type = "lowpass", freq = 400, q = 1, gain = 0.5, to = null, attack = 0.005, wet = true, offset = 0 }) {
    if (!on) return;
    const t = ac.currentTime + offset;
    const src = ac.createBufferSource();
    src.buffer = noise;
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    filter.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g);
    g.connect(master);
    if (wet) g.connect(verb);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  function tone(freq, { dur = 1.5, gain = 0.15, type = "sine", offset = 0, to = null } = {}) {
    if (!on) return;
    const t = ac.currentTime + offset;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    g.connect(verb);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  const api = {
    get on() {
      return on;
    },
    async toggle(want = !on) {
      if (want && !ac) init();
      on = want;
      if (!ac) return on;
      if (on) await ac.resume();
      master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.15);
      return on;
    },
    // called every frame: crackle pops, and the mix of wind and hum by place
    update(dt, outside, depth, torch) {
      if (!on) return;
      crackleTimer -= dt;
      if (torch > 0.5 && crackleTimer <= 0) {
        crackleTimer = 0.04 + Math.random() * 0.25;
        burst({ dur: 0.012 + Math.random() * 0.03, type: "bandpass", freq: 1800 + Math.random() * 3000, q: 2, gain: 0.08 + Math.random() * 0.12, wet: false });
      }
      wind.out.gain.setTargetAtTime(0.02 + outside * 0.16, ac.currentTime, 0.5);
      hum.gain.setTargetAtTime((1 - outside) * (0.012 + depth * 0.03), ac.currentTime, 0.8);
    },
    step() {
      burst({ dur: 0.16, freq: 180, gain: 0.5, to: 90 });
      burst({ dur: 0.12, type: "highpass", freq: 2500, gain: 0.05, offset: 0.01 });
    },
    click() {
      burst({ dur: 0.05, type: "bandpass", freq: 2400, q: 6, gain: 0.5 });
      tone(180, { dur: 0.12, gain: 0.2, type: "square", to: 90 });
    },
    rumble(dur = 2) {
      burst({ dur, freq: 120, q: 0.7, gain: 0.9, attack: 0.25, to: 60 });
    },
    grind(dur = 2) {
      burst({ dur, type: "bandpass", freq: 260, q: 3, gain: 0.5, attack: 0.4, to: 180 });
      burst({ dur: dur * 0.9, type: "bandpass", freq: 900, q: 8, gain: 0.12, attack: 0.5, to: 600, offset: 0.1 });
    },
    whoosh(i = 0) {
      burst({ dur: 0.7, type: "bandpass", freq: 300, q: 1.2, gain: 0.45, attack: 0.08, to: 1400 });
      tone(220 * Math.pow(1.122, i * 2), { dur: 1.6, gain: 0.04, offset: 0.1 });
    },
    unroll() {
      burst({ dur: 0.9, type: "highpass", freq: 3000, q: 0.7, gain: 0.08, attack: 0.1 });
    },
    chime() {
      [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) =>
        tone(f, { dur: 3.2, gain: 0.06, offset: i * 0.32 }),
      );
    },
    scan() {
      tone(1800, { dur: 1.9, gain: 0.035, type: "sawtooth", to: 600 });
      tone(2400, { dur: 0.08, gain: 0.05, type: "square", offset: 0.0 });
      burst({ dur: 1.8, type: "bandpass", freq: 4000, q: 9, gain: 0.05, attack: 0.2, to: 1500 });
    },
    shimmer() {
      [880, 1318.5, 1760, 2637].forEach((f, i) => tone(f, { dur: 1.6, gain: 0.03, type: "triangle", offset: i * 0.06 }));
      burst({ dur: 1.2, type: "highpass", freq: 5000, q: 0.7, gain: 0.04, attack: 0.3 });
    },
    servo(i = 0) {
      tone(140 + i * 12, { dur: 0.55, gain: 0.06, type: "sawtooth", to: 320 + i * 20 });
      tone(90, { dur: 0.25, gain: 0.08, type: "square", offset: 0.5, to: 60 });
    },
    drone() {
      tone(330, { dur: 0.9, gain: 0.05, type: "sine", to: 660 });
      tone(495, { dur: 0.9, gain: 0.03, type: "sine", offset: 0.12, to: 990 });
    },
    ignite() {
      burst({ dur: 1.1, type: "bandpass", freq: 200, q: 0.8, gain: 0.6, attack: 0.05, to: 2200 });
    },
  };
  return api;
}
