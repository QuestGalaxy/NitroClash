import { length, laps } from "./sim.js";
// Adaptive rhythm and vehicle pass-bys share one muted bus.
// Notes are scheduled on simulation beats so pausing never builds a queue.
export function soundtrack(ctx, buffer) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 580;
  const rush = ctx.createBufferSource(),
    air = ctx.createGain();
  rush.buffer = buffer;
  rush.loop = true;
  air.gain.value = 0;
  rush.connect(filter).connect(air).connect(bus);
  rush.start();
  // Early reflections from the tunnel walls. A single tap, no feedback loop.
  const echo = ctx.createDelay(0.25),
    wet = ctx.createGain(),
    wall = ctx.createBiquadFilter();
  echo.delayTime.value = 0.119;
  wall.frequency.value = 2100;
  wet.gain.value = 0;
  air.connect(echo).connect(wall).connect(wet).connect(bus);
  const spool = ctx.createOscillator(),
    whine = ctx.createGain();
  whine.gain.value = 0;
  spool.connect(whine).connect(bus);
  spool.start();
  let previousBoost = false,
    lastPass = -1;
  // Transients are rate limited even if several rounds cross in the same tick.
  const heard = new WeakSet();
  let beat = -1,
    gear = 1;
  const pan = ctx.createStereoPanner?.();
  const rival = ctx.createOscillator(),
    volume = ctx.createGain();
  rival.type = "triangle";
  volume.gain.value = 0;
  rival.connect(volume);
  if (pan) volume.connect(pan).connect(bus);
  else volume.connect(bus);
  rival.start();
  function voice(hz, end, duration, level, type) {
    const o = ctx.createOscillator(),
      v = ctx.createGain(),
      t = ctx.currentTime;
    o.type = type;
    o.frequency.value = hz;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(level, t + 0.006);
    v.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(v).connect(bus);
    o.start();
    o.stop(t + duration);
  }
  return (g, c, muted) => {
    const t = ctx.currentTime;
    const enabled = g && c && !muted && !c.dead && g.t >= 0;
    bus.gain.setTargetAtTime(enabled ? 0.65 : 0, t, 0.035);
    if (!enabled) {
      previousBoost = false;
      beat = -1;
      return;
    }
    const d = c.d % length;
    if (g.t < lastPass) lastPass = -1;
    for (const round of g.ordnance) {
      if (!round.bullet || round.id === c.id || heard.has(round)) continue;
      const dx = round.x - c.x,
        dz = round.z - c.z;
      if (dx * dx + dz * dz > 25) continue;
      heard.add(round);
      if (g.t - lastPass > 0.2) {
        voice(1890, 330, 0.105, 0.023, "sine");
        lastPass = g.t;
      }
    }
    wet.gain.setTargetAtTime(g.race && d > 148 && d < 205 ? 0.58 : 0, t, 0.055);
    spool.frequency.setTargetAtTime(
      375 + Math.abs(c.v) * 7 + c.stage * 176,
      t,
      0.09,
    );
    whine.gain.setTargetAtTime(c.boost ? 0.013 + 0.003 * c.stage : 0, t, 0.04);
    if (previousBoost && !c.boost) voice(830, 110, 0.28, 0.032, "triangle");
    previousBoost = c.boost;
    air.gain.setTargetAtTime(
      0.12 * (Math.abs(c.v) / 70) ** 2 + 0.016 * c.stage,
      t,
      0.14,
    );
    let nearest = 34,
      other,
      side = 0;
    for (const r of g.cars) {
      if (r === c || r.dead || r.finished) continue;
      const x = r.x - c.x,
        z = r.z - c.z,
        d = Math.hypot(x, z);
      if (d < nearest) {
        nearest = d;
        other = r;
        side = (z * Math.cos(c.h) - x * Math.sin(c.h)) / Math.max(1, d);
      }
    }
    if (pan) pan.pan.setTargetAtTime(side, t, 0.07);
    volume.gain.setTargetAtTime(
      other ? 0.074 * (1 - nearest / 34) ** 2 : 0,
      t,
      0.06,
    );
    if (other)
      rival.frequency.setTargetAtTime(69 + Math.abs(other.v) * 1.42, t, 0.045);
    if (gear !== c.gear) {
      voice(145, 39, 0.09, 0.048, "triangle");
      gear = c.gear;
    }
    const finale = g.race ? c.d >= (laps - 1) * length : g.t > 125;
    const i = Math.floor(g.t * (g.race ? 4.4 : 4));
    if (i === beat) return;
    beat = i;
    if (i % 2 === 0) voice(144, 39, 0.21, 0.082, "sine");
    const root = [55, 55, 65.406, 49][(i >> 3) % 4];
    if (finale) {
      if (i % 2 === 1)
        voice(
          root * [4, 6, 8, 9][(i >> 1) % 4],
          root * 3,
          0.155,
          0.026,
          "triangle",
        );
      if (i % 8 === 7) voice(175, 48, 0.15, 0.078, "sine");
    }
    if (i % 4 === 0 || i % 8 === 3 || c.boost)
      voice(root * (i % 2 ? 2 : 1), root, 0.21, 0.029, "triangle");
    if (c.boost || c.drift || c.hp < c.maxHp * 0.28)
      voice(440 * (i % 2 ? 1 : 1.5), 110, 0.046, 0.011, "square");
  };
}

// Three short voices share the pre-generated noise sample: striker, gas and tail.
export function weaponReport(ctx, buffer, blast) {
  for (const [delay, pitch, frequency, level, duration] of blast
    ? [
        [0, 1.5, 2400, 0.36, 0.16],
        [0.012, 0.35, 440, 0.5, 0.75],
        [0.08, 0.7, 1200, 0.19, 0.65],
      ]
    : [
        [0, 2.2, 5900, 0.32, 0.043],
        [0.005, 0.81, 1100, 0.31, 0.093],
        [0.031, 3, 3800, 0.12, 0.037],
      ]) {
    const n = ctx.createBufferSource(),
      amp = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    n.buffer = buffer;
    n.playbackRate.value = pitch;
    const t = ctx.currentTime + delay;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(frequency, t);
    filter.frequency.exponentialRampToValueAtTime(
      frequency * 0.3,
      t + duration,
    );
    amp.gain.setValueAtTime(level, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    n.connect(filter).connect(amp).connect(ctx.destination);
    n.start(t, Math.random() * 0.3);
    n.stop(t + duration);
  }
}
