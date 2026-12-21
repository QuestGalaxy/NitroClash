// Reproducible, fixed-step comparisons. The driver follows the centerline,
// never steers to aim and doesn't consume crates. This isolates base gun pressure.
import { angle, create, point, rank, step, tick } from "./sim.js";
const results = [];
for (const boost of [false, true])
  for (const fire of [false, true]) {
    const g = create(),
      c = g.cars[0];
    let deaths = 0,
      hits = 0,
      received = 0;
    while (!g.over && g.t < 211) {
      const k = angle(point(c.d + 9).h - point(c.d).h) / 9;
      const dead = c.dead;
      tick(g, {
        0: {
          steer: (k * c.v * c.v * 0.16) / 13 - c.lane * 0.3 - c.slide * 0.1,
          fire,
          boost: boost && Math.abs(k) < 0.01 && c.nitro > 1,
        },
      });
      if (c.dead && !dead) deaths++;
      for (const e of g.events)
        if (e.t === g.t && e.type === "spark") {
          if (e.id === 0) hits++;
          if (e.to === 0) received++;
        }
    }
    results.push({
      boost,
      fire,
      seconds: +g.t.toFixed(2),
      finished: !!c.finished,
      place: rank(g).indexOf(c) + 1,
      deaths,
      hits,
      received,
    });
  }
console.table(results);
for (const mode of ["race", "pure", "dm"]) {
  const g = create(mode, []);
  // During an all-bot race there are no human drivers to wait for.
  for (let i = 0; i < 214 / step; i++) {
    tick(g);
    if (g.race) g.over = g.cars.every((c) => c.finished);
    if (g.over) break;
  }
  console.log(mode, {
    seconds: +g.t.toFixed(2),
    eliminations: g.cars.reduce((n, c) => n + c.kills, 0),
  });
}
