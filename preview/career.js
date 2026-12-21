// A licence is earned once, regardless of how many times results are opened.
export function settle(save, game, id, place) {
  const car = game.cars[id],
    mode = game.pure ? "pure" : game.race ? "race" : "arena";
  const completed = game.race ? car.finished > 0 : game.over;
  const records = (save.records ??= {});
  const best = records[mode];
  const metric = game.race ? car.finished : car.kills;
  const record =
    completed && (best == null || (game.race ? metric < best : metric > best));
  if (record) records[mode] = metric;
  const goals = [
    ["Podium", place <= 3],
    ["Champion", place === 1],
    ...(game.race
      ? [
          ["Airtime", car.cleanLandings >= 2],
          ["Precision", car.perfectDrifts >= 3],
        ]
      : [
          ["Hunter", car.kills >= 5],
          ["Ace", car.kills >= 10],
        ]),
  ];
  const medals = (save.medals ??= {});
  const unlocked = [];
  if (completed)
    for (const [name, won] of goals) {
      const key = mode + "-" + name;
      if (won && !medals[key]) {
        medals[key] = true;
        unlocked.push(name);
      }
    }
  const reward = 200 + (8 - place) * 100 + unlocked.length * 100;
  const xp = 100 + (8 - place) * 50 + unlocked.length * 50;
  save.coins += reward;
  save.xp += xp;
  return { reward, xp, unlocked, record, metric, completed };
}
