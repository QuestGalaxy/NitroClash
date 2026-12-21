import { angle, clamp, point } from "./sim.js";

// Track the road tangent independently of the chassis. In a drift the body
// rotates under the camera, while the vanishing point stays on the exit.
export function chaseCamera() {
  let heading, bank, swing, fov, lift, last, impulse;
  return (g, c, dt, reduced, portrait) => {
    const reset = last == null || g.t < last || g.t - last > 0.35;
    last = g.t;
    const speed = clamp(Math.abs(c.v) / 70, 0, 1);
    const road = g.race ? point(c.d).h : c.h;
    const exit = g.race ? angle(point(c.d + 7 + speed * 18).h - road) : 0;
    const slip = angle(c.h - road);
    const target =
      road + clamp(exit, -0.43, 0.43) * 0.62 + slip * (c.drift ? 0.09 : 0.33);
    const smooth = (from, to, rate) =>
      reset ? to : from + (to - from) * -Math.expm1(-rate * dt);
    heading = reset
      ? target
      : angle(
          heading +
            angle(target - heading) * -Math.expm1(-dt * (g.race ? 13 : 16)),
        );
    const force = clamp(
      c.slide * (g.race ? (c.drift ? 0.132 : 0.057) : 1.8),
      -1.55,
      1.55,
    );
    swing = smooth(swing, force * (portrait ? 0.48 : 1), 9);
    bank = smooth(bank, c.steer * (c.drift ? 0.032 : 0.013) + exit * 0.025, 8);
    lift = smooth(lift, c.lift * 0.24, 13);
    fov = smooth(
      fov,
      54 + speed * 9 + (c.boost ? 4.8 + c.stage : c.kick ? 3.6 : 0),
      c.boost ? 8 : 5,
    );
    impulse = reset ? 0 : smooth(impulse, 0, 12);
    let focus = 0;
    if (!reduced)
      for (const e of g.events) {
        const age = g.t - e.t;
        if (age < 0 || age > 0.48) continue;
        if (e.id === c.id && e.type === "kill")
          focus = Math.sin((Math.PI * age) / 0.48);
        if (
          (e.id === c.id || e.to === c.id) &&
          e.type === "impact" &&
          age < 0.22
        ) {
          const side =
            (e.tz - e.z) * Math.cos(c.h) - (e.tx - e.x) * Math.sin(c.h);
          impulse =
            -(Math.sign(side) || Math.sign(c.lane) || 1) *
            0.26 *
            Math.exp(-age * 16);
        }
      }
    return {
      heading,
      fov: reduced ? 59 : fov - focus * 2.2,
      radius:
        (portrait ? 12.85 : 8.28) +
        (reduced ? 0 : Math.max(0, fov - 60) * 0.083),
      swing: reduced ? 0 : swing + impulse,
      height: reduced
        ? 3.85 + c.lift * 0.9
        : 3.96 +
          c.lift * 0.66 +
          lift -
          0.66 * speed +
          0.28 * c.longLoad +
          0.32 * focus +
          Math.abs(impulse) * 0.54,
      bank: reduced ? 0 : bank + impulse * 0.07,
    };
  };
}

// Blend only render poses between fixed 60 Hz ticks. Keep controller, aim,
// weapon and scoring state current. Never bridge a respawn or a replay seek.
export function poseBuffer() {
  const previous = [],
    cars = [],
    view = { cars };
  let source;
  return {
    capture(g) {
      source = g;
      for (const c of g.cars) {
        const p = (previous[c.id] ??= {});
        p.x = c.x;
        p.z = c.z;
        p.d = c.d;
        p.lift = c.lift;
        p.h = c.h;
        p.dead = c.dead;
      }
    },
    read(g, alpha) {
      if (!g || g !== source || g.over || g.t < 0) return g;
      const t = clamp(alpha, 0, 1);
      Object.assign(view, g);
      view.cars = cars;
      cars.length = g.cars.length;
      for (const c of g.cars) {
        const p = previous[c.id],
          out = Object.assign((cars[c.id] ??= {}), c);
        if (!p || p.dead || c.dead || (p.x - c.x) ** 2 + (p.z - c.z) ** 2 > 16)
          continue;
        out.x = p.x + (c.x - p.x) * t;
        out.z = p.z + (c.z - p.z) * t;
        out.d = p.d + (c.d - p.d) * t;
        out.lift = p.lift + (c.lift - p.lift) * t;
        out.h = p.h + angle(c.h - p.h) * t;
      }
      return view;
    },
  };
}

// Suppress only the mesh that intersects the space between the lens and the
// player's roof. The physical body still collides and is visible on radar.
export function occludes(camera, player, rival) {
  const dx = player.x - camera.x,
    dz = player.z - camera.z,
    dy = player.lift + 0.86 - camera.y;
  const span = Math.hypot(dx, dy, dz);
  if (span < 2) return false;
  const x = rival.x - camera.x,
    y = rival.lift + 1.2 - camera.y,
    z = rival.z - camera.z;
  const along = (dx * x + dy * y + dz * z) / span;
  if (along < -2.8 || along > span - 1.8) return false;
  return x * x + y * y + z * z - along * along < 5.6;
}
