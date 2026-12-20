// Keep only the last four seconds. Simulation frames own their mutable data;
// events and colour values are immutable once emitted.
export function createReplay() {
  const frames = [];
  let next = 0;
  return {
    clear() {
      frames.length = 0;
      next = 0;
    },
    record(game) {
      if (game.t < 0 || (game.t < next && !game.over)) return;
      next = game.t + 1 / 30 - 1e-6;
      const copy = (o) => ({ ...o });
      frames.push({
        ...game,
        cars: game.cars.map((c) => ({
          ...c,
          travel: c.travel.slice(),
          damper: c.damper.slice(),
          timers: c.timers.slice(),
        })),
        events: game.events.slice(),
        broken: { ...game.broken },
        drops: game.drops.map(copy),
        ordnance: game.ordnance.map(copy),
      });
      while (frames.length > 121 || frames[0].t < game.t - 4) frames.shift();
    },
    get duration() {
      return frames.length ? frames.at(-1).t - frames[0].t : 0;
    },
    sample(elapsed) {
      if (!frames.length || elapsed > this.duration) return null;
      const time = frames[0].t + elapsed;
      return frames.find((f) => f.t >= time) ?? frames.at(-1);
    },
  };
}
