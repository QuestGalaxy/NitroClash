// Metres, seconds. Heading zero is +X, positive turns toward +Z.
// Arc-length table keeps lap timing independent of the shape of each bend.
const { sin, cos, atan2, hypot, PI } = Math;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angle = (a) => atan2(sin(a), cos(a));
export const step = 1 / 60;
const path = [];
let last;
for (let i = 0; i <= 5000; i++) {
  const a = (i * PI) / 2500,
    x = 208 * sin(a) + 10 * sin(3 * a),
    z = 161 * (1 - cos(a)) + 19 * sin(4 * a) * (1 - cos(a)) * 0.55;
  const dist = last ? last.d + hypot(x - last.x, z - last.z) : 0;
  last = { x, z, d: dist };
  path.push(last);
}
export const length = last.d;
export function point(d, l = 0) {
  d = ((d % length) + length) % length;
  let lo = 0,
    hi = path.length - 1;
  while (hi - lo > 1) {
    let mid = (lo + hi) >> 1;
    if (path[mid].d > d) hi = mid;
    else lo = mid;
  }
  const a = path[lo],
    b = path[hi],
    t = (d - a.d) / (b.d - a.d),
    h = atan2(b.z - a.z, b.x - a.x);
  return {
    x: a.x + (b.x - a.x) * t - l * sin(h),
    z: a.z + (b.z - a.z) * t + l * cos(h),
    h,
  };
}
// Shared by the collision model and the runway mesh. Other lanes stay flat.
export const jump = { start: 282, span: 12, lane: -5, halfWidth: 3, rise: 1.8 };
export const driftWindow = [0.78, 1.12];
export function steeringResponse(input, speed) {
  const v = clamp((Math.abs(speed) - 20) / 46, 0, 1);
  return input * (1 - 0.38 * v * (1 - Math.abs(input)));
}
function fly(c, g, dt) {
  const u = ((c.d % length) - jump.start) / jump.span;
  const onRamp =
    u >= 0 && u < 1 && Math.abs(c.lane - jump.lane) <= jump.halfWidth;
  if (onRamp && (c.onRamp || (u < 0.15 && !c.lift))) {
    c.onRamp = true;
    c.lift = u * jump.rise;
    c.vz = Math.max(0, (c.v * jump.rise) / jump.span);
    return;
  }
  if (c.onRamp && u >= 1 && c.v > 22) c.launched = true;
  c.onRamp = false;
  if (!c.lift && !c.vz) return;
  c.vz -= 24 * dt;
  c.lift = Math.max(0, c.lift + dt * c.vz);
  if (c.hit) c.launched = false;
  if (!c.lift) {
    if (c.launched && !c.hit && Math.abs(c.slide) < 5 && !c.jam) {
      c.nitro = Math.min(100, c.nitro + 18);
      event(g, c, "landing");
    } else if (c.vz < -7) event(g, c, "impact");
    c.vz = 0;
    c.launched = false;
  }
}
export const ramps = [
  [-40, -25],
  [45, 25],
  [15, -75],
  [-85, 75],
  [85, -125],
  [-120, 25],
].map(([x, z]) => ({ x, z }));
export const buildings = [];
for (let x = -150; x <= 150; x += 50)
  for (let z = -150; z <= 150; z += 50) {
    if (x && z && Math.abs(x) + Math.abs(z) < 275)
      buildings.push({ x, z, r: 11 });
  }
// Roadside drums share indices across the renderer and the authoritative LAN simulation.
export const drums = [];
for (let i = -3; i <= 3; i++) {
  for (const side of [-1, 1]) {
    for (const offset of [-18, 18]) {
      drums.push({ x: 50 * i + offset, z: side * 9.4 });
      drums.push({ z: 50 * i + offset, x: side * 9.4 });
    }
  }
}
export const builds = [
  { name: "Havoc", speed: 0, hp: 100, damage: 24, delay: 0.26 },
  { name: "Bastion", speed: -3, hp: 132, damage: 34, delay: 0.41 },
  { name: "Surge", speed: 3, hp: 82, damage: 17, delay: 0.19 },
];
export const colors = [
  "#ff7707",
  "#00c1ed",
  "#b4f32a",
  "#ef1552",
  "#853cff",
  "#ffc414",
  "#fcf1dc",
  "#2586f0",
];
const names = ["BLAZE", "REX", "NOVA", "VIPER", "FLUX", "JINX", "ZERO", "DUST"];
function spawn(c, race) {
  const a = (c.id * PI) / 4;
  const d = 7 * (c.id - 1),
    lane = ((c.id % 3) - 1) * 5;
  Object.assign(
    c,
    race ? point(d, lane) : { x: -94 * cos(a), z: -94 * sin(a), h: a },
    {
      d,
      lane,
      v: 0,
      steer: 0,
      slide: 0,
      travel: [0, 0, 0, 0],
      damper: [0, 0, 0, 0],
      longLoad: 0,
      grip: 1,
      yaw: 0,
      draft: false,
      boostTime: 0,
      stage: 0,
      kick: 0,
      gear: 1,
      shift: 0,
      hp: c.maxHp,
      nitro: 73,
      boost: false,
      drift: false,
      dead: 0,
      shield: 1,
      cool: 0,
      weapon: 0,
      timers: [0, 0, 0, 0],
      jam: 0,
      chain: 0,
      grace: 0,
      dirt: false,
      hit: 0,
      dent: 0,
      aim: -1,
      slow: 0,
      pushedBy: -1,
      pushUntil: 0,
      onRamp: false,
      launched: false,
      heat: 0,
      lift: 0,
      vz: 0,
    },
  );
}
export function create(mode = "race", humans = [0], level = 0, kit = 0) {
  const race = mode === "race",
    cars = names.map((name, id) => {
      const variant = id === 0 ? kit : id % 3;
      const c = {
        kit: variant,
        maxHp: builds[variant].hp,
        name,
        id,
        kills: 0,
        finished: 0,
        bot: !humans.includes(id),
        level: id === 0 ? level : 0,
      };
      spawn(c, race);
      return c;
    });
  const drops = Array.from({ length: race ? 18 : 12 }, (_, i) => {
    const a = (i * PI) / 6,
      r = i % 2 ? 70 : 125;
    return {
      ...(race
        ? point(((i + 0.72) * length) / 18, (((i + 1) % 3) - 1) * 5)
        : { x: r * cos(a), z: r * sin(a) }),
      type: i % 3 ? "nitro" : "repair",
      wait: 0,
    };
  });
  return {
    cars,
    race,
    drops,
    broken: {},
    t: -3,
    over: false,
    events: [],
    ordnance: [],
  };
}
export const rank = (g) =>
  [...g.cars].sort((a, b) =>
    g.race
      ? (a.finished || Infinity) - (b.finished || Infinity) || b.d - a.d
      : b.kills - a.kills || b.hp - a.hp,
  );
function blocked(x, z) {
  return buildings.some(
    (b) => Math.abs(x - b.x) < b.r + 1.3 && Math.abs(z - b.z) < b.r + 1.3,
  );
}
function lineOfSight(c, o) {
  for (let i = 0.04; i < 1; i += 0.045)
    if (blocked(c.x + i * (o.x - c.x), c.z + i * (o.z - c.z))) return false;
  return true;
}
function target(g, c, cone, range) {
  let best = -1;
  for (const o of g.cars) {
    if (o === c || o.dead || o.finished || o.shield > 0) continue;
    const x = o.x - c.x,
      z = o.z - c.z,
      d = hypot(x, z);
    if (
      d < range &&
      Math.abs(angle(atan2(z, x) - c.h)) < cone &&
      (g.race || lineOfSight(c, o))
    ) {
      best = o.id;
      range = d;
    }
  }
  return best;
}
function bot(g, c) {
  let steer;
  if (g.race) {
    const turn = angle(point(c.d + 38).h - point(c.d + 6).h);
    // Score candidate lines by free space, avoiding last-second lane swaps.
    let cost = Infinity,
      goal = c.lane;
    for (const line of [-6, -3, 0, 3, 6]) {
      let value =
        Math.abs(line - c.lane) * 0.62 +
        Math.abs(line - clamp(turn * 12, -5, 5) - ((c.id % 3) - 1) * 1.6);
      const approach = jump.start - (c.d % length);
      if (
        approach > -jump.span &&
        approach < 55 &&
        c.id % 3 === 1 &&
        c.nitro < 85
      )
        value += Math.abs(line - jump.lane) * 2.3;
      for (const o of g.cars) {
        const gap = o.d - c.d;
        if (o === c || o.finished || o.dead || gap < -4 || gap > 28) continue;
        // Once committed, avoid crossing back through the leader's wake.
        if (
          Math.abs(c.lane - o.lane) > 0.65 &&
          (line - o.lane) * (c.lane - o.lane) < 0
        )
          value += (28 - Math.max(0, gap)) * 0.48;
        value +=
          Math.max(0, 3.6 - Math.abs(line - o.lane)) *
          (28 - Math.max(0, gap)) *
          0.34;
      }
      if (value < cost) {
        cost = value;
        goal = line;
      }
    }
    steer = clamp(
      (goal - c.lane) * 0.22 -
        c.slide * 0.093 -
        c.yaw * 0.48 +
        turn * c.v * 0.012,
      -1,
      1,
    );
    return {
      steer,
      boost:
        Math.abs(turn) < 0.24 &&
        Math.abs(steer) < 0.42 &&
        c.nitro > (c.boost ? 1 : 44 + c.id * 4),
      fire: true,
      corner: Math.max(0, Math.abs(turn) - 0.38) * 13,
    };
  } else {
    const enemy = g.cars[target(g, c, 4, 500)];
    let repair;
    if (c.hp < c.maxHp * 0.42) {
      let best = 80;
      for (const p of g.drops) {
        const d = hypot(p.x - c.x, p.z - c.z);
        if (p.type === "repair" && !p.wait && d < best && lineOfSight(c, p)) {
          repair = p;
          best = d;
        }
      }
    }
    let h = repair
      ? atan2(repair.z - c.z, repair.x - c.x)
      : enemy
        ? atan2(enemy.z - c.z, enemy.x - c.x)
        : atan2(-c.z, -c.x);
    if (blocked(c.x + cos(c.h) * 10, c.z + sin(c.h) * 10)) h = c.h + 1.8;
    steer = clamp(angle(h - c.h) * 2, -1, 1);
  }
  return {
    steer,
    boost: false,
    fire: true,
    drift: !g.race && Math.abs(steer) > 0.8,
  };
}
function event(g, c, type, o = c) {
  g.events.push({
    type,
    id: c.id,
    x: c.x,
    z: c.z,
    to: o.id,
    tx: o.x,
    tz: o.z,
    t: g.t,
  });
}
function damage(g, c, o, amount) {
  if (o.shield > 0 || o.dead || o.finished) return;
  o.hp = Math.max(0, o.hp - amount);
  o.hit = 0.2;
  o.slow = 0.28;
  if (!o.hp) {
    c.kills++;
    c.nitro = Math.min(100, c.nitro + 24);
    event(g, c, "kill", o);
    o.dead = 1.8;
    event(g, o, "blast");
  }
}
// Rear left, rear right, front left, front right. Normal loads bias
// available grip when one axle crosses the asphalt boundary.
function suspension(c, race, dt) {
  let grip = 0,
    total = 0,
    loose = 0;
  const h = race ? c.yaw : c.h,
    cs = cos(h),
    sn = sin(h);
  for (let i = 0; i < 4; i++) {
    const axle = i < 2 ? -1 : 1,
      side = i % 2 ? 1 : -1;
    const x = (race ? c.d : c.x) + 1.43 * axle * cs - 1.06 * side * sn;
    const z = (race ? c.lane : c.z) + 1.43 * axle * sn + 1.06 * side * cs;
    const dirt =
      !race &&
      Math.abs(x - 50 * Math.round(x / 50)) > 10.5 &&
      Math.abs(z - 50 * Math.round(z / 50)) > 10.5;
    const curb =
      race &&
      Math.abs(z) > 9.38 &&
      Math.abs(sin(point(x + 15).h - point(x - 5).h)) > 0.143;
    if (dirt) loose++;
    const load = clamp(
      1 -
        axle * c.longLoad -
        side * c.steer * clamp(Math.abs(c.v) / 90, 0, 0.46),
      0.23,
      1.8,
    );
    const road = curb
      ? 0.072 + 0.019 * sin(x * 3.2)
      : dirt
        ? 0.043 * sin(x * 1.8 + z * 0.52) * cos(z * 1.37)
        : 0;
    const target = c.lift > 0.18 ? -0.085 : road + (load - 1) * 0.038;
    c.damper[i] += dt * (295 * (target - c.travel[i]) - 24 * c.damper[i]);
    c.travel[i] = clamp(c.travel[i] + dt * c.damper[i], -0.11, 0.13);
    grip += load * (dirt ? 0.61 : curb ? 0.77 : 1);
    total += load;
  }
  c.dirt = loose >= 2;
  c.grip = grip / total;
}

function tactics(g, c) {
  if (c.cool > 0 || g.t < 3 + c.id * 0.41) return 0;
  const role = c.id % 3,
    enemy = g.cars[c.aim];
  if (
    role === 1 &&
    enemy &&
    !c.timers[1] &&
    hypot(enemy.x - c.x, enemy.z - c.z) > 17
  )
    return 1;
  for (const o of g.cars) {
    if (o === c || o.dead || o.finished || o.shield) continue;
    const dx = o.x - c.x,
      dz = o.z - c.z,
      d = hypot(dx, dz);
    if (d > 25 || (!g.race && !lineOfSight(c, o))) continue;
    const forward = dx * cos(c.h) + dz * sin(c.h);
    if (
      role === 2 &&
      !c.timers[2] &&
      forward < -6 &&
      Math.abs(dx * sin(c.h) - dz * cos(c.h)) < 3.2
    )
      return 2;
    if (role === 0 && !c.timers[3] && d < 14 && !o.jam && o.boost) return 3;
  }
  return 0;
}

function move(g, c, input, dt) {
  const { steer = 0, brake, boost, drift } = input;
  const cmd = clamp(steer, -1, 1);
  const response = c.bot ? cmd : steeringResponse(cmd, c.v);
  const rate = c.steer * cmd < 0 ? 16 : 11;
  c.steer += (response - c.steer) * (1 - Math.exp(-dt * rate));
  const braking = (brake || drift) && c.v > 12 && c.lift < 0.15;
  c.heat = clamp(c.heat + dt * (braking ? (brake ? 1.45 : 0.84) : -0.46), 0, 1);
  suspension(c, g.race, dt);
  c.boost = !c.jam && !!boost && c.nitro > 0 && !brake;
  c.kick = Math.max(0, c.kick - dt);
  if (
    c.drift &&
    !drift &&
    c.chain >= 0.42 &&
    !c.hit &&
    !c.jam &&
    !brake &&
    c.grace > 0.3
  ) {
    c.kick = 0.42 + 0.15 * Math.min(c.chain, 2);
    if (c.chain >= driftWindow[0] && c.chain <= driftWindow[1]) {
      c.kick += 0.31;
      c.nitro = Math.min(100, c.nitro + 9);
      event(g, c, "perfect");
    }
    c.chain = c.grace = 0;
  }
  if (brake || c.hit || c.jam) c.kick = 0;
  c.drift = !!drift && c.v > 9;
  c.boostTime = c.boost ? c.boostTime + dt : 0;
  c.stage = c.boost
    ? 1 + Number(c.boostTime >= 0.55) + Number(c.boostTime >= 1.25)
    : 0;
  c.draft =
    g.race &&
    !brake &&
    !c.jam &&
    c.v > 18 &&
    g.cars.some(
      (o) =>
        !o.finished &&
        !o.dead &&
        o.v > 18 &&
        o.d - c.d > 5 &&
        o.d - c.d < 26 &&
        Math.abs(o.lane - c.lane) < 2.25,
    );
  c.shift = Math.max(0, c.shift - dt);
  const v = Math.abs(c.v);
  if (c.gear < 6 && v > c.gear * 11) {
    c.gear++;
    c.shift = 0.13;
  } else if (c.gear > 1 && v < (c.gear - 1) * 11 - 2) {
    c.gear--;
    c.shift = 0.1;
  }
  c.nitro = clamp(
    c.nitro +
      (c.draft && !c.boost ? 7 * dt : 0) +
      dt *
        (c.boost
          ? -35
          : c.chain > 0 && c.drift && c.grace === 0.65
            ? 10 + c.chain * 3
            : boost
              ? 0
              : 2.5),
    0,
    100,
  );
  const top = g.race
    ? c.bot
      ? 44 + c.id * 0.68 - input.corner
      : 49 + c.level + builds[c.kit].speed
    : c.bot
      ? 24
      : 32 + builds[c.kit].speed;
  const goal = c.jam
    ? top * 0.28
    : brake
      ? g.race
        ? 8
        : -10
      : c.slow > 0
        ? top * 0.53
        : c.boost
          ? top + 15 + 3 * c.stage
          : c.drift
            ? top * 0.77
            : top + (c.kick ? 11 : c.draft ? 4 : 0);
  const before = c.v;
  c.v += clamp(
    goal * (0.64 + 0.36 * c.grip) - c.v,
    -dt * 42,
    dt * (c.boost ? 26 + 4 * c.stage : c.kick ? 32 : 18),
  );
  c.longLoad +=
    (((c.v - before) / dt) * 0.009 - c.longLoad) * Math.min(1, dt * 9);
  if (g.race) {
    const ahead = point(c.d + 9);
    const curve = angle(ahead.h - point(c.d).h) / 9;
    // Body heading relative to the track. Tyres catch up more slowly in a slide.
    c.yaw = clamp(
      c.yaw +
        dt *
          (c.steer *
            (c.lift > 0.25 ? 0.42 : 1) *
            Math.min(1.64, c.v * 0.095) *
            (c.drift ? 1.48 : 1) -
            4.9 * c.yaw -
            curve * c.v * 0.66),
      -0.65,
      0.65,
    );
    const grip = (c.drift ? 3.7 : 10) * c.grip;
    c.slide +=
      (c.v * sin(c.yaw * (c.drift ? 0.76 : 1)) - c.slide) *
      (1 - Math.exp(-dt * grip));
    c.lane += c.slide * dt;
    if (Math.abs(c.lane) > 9.35) {
      if (c.pushUntil > g.t && c.pushedBy !== c.id && Math.abs(c.slide) > 5) {
        const attacker = g.cars[c.pushedBy];
        if (attacker && !attacker.dead) {
          damage(g, attacker, c, Math.min(58, Math.abs(c.slide) * 3.6));
          event(g, c, "impact");
          if (c.dead) event(g, attacker, "ram", c);
        }
      }
      c.pushedBy = -1;
      c.pushUntil = 0;
      c.lane = Math.sign(c.lane) * 9.3;
      c.slide *= -0.23;
      c.yaw = -Math.sign(c.lane) * 0.09;
      if (c.hit <= 0) {
        c.dent = Math.min(1, c.dent + Math.abs(c.slide) * 0.043);
        c.v *= 0.81;
        c.hit = 0.55;
        event(g, c, "impact");
      }
    }
    c.d +=
      (dt * Math.sqrt(Math.max(0, c.v * c.v - c.slide * c.slide))) /
      clamp(1 - curve * c.lane, 0.8, 1.2);
    Object.assign(c, point(c.d, c.lane));
    c.h = angle(c.h + c.yaw);
    fly(c, g, dt);
    if (c.d >= 3 * length) c.finished = g.t;
  } else {
    const yaw =
      c.steer *
      (c.lift > 0.25 ? 0.38 : 1) *
      (c.drift ? 2.62 : 1.64) *
      (c.v < 0 ? -1 : 1);
    c.h = angle(c.h + yaw * dt);
    c.slide += (-yaw * (c.drift ? 0.255 : 0.063) - c.slide) * dt * 6 * c.grip;
    let x = c.x + cos(c.h + c.slide) * c.v * dt,
      z = c.z + sin(c.h + c.slide) * c.v * dt;
    if (blocked(x, z) || Math.max(Math.abs(x), Math.abs(z)) > 183) {
      event(g, c, "impact");
      c.dent = Math.min(1, c.dent + Math.abs(c.v) * 0.009);
      c.hit = 0.32;
      c.v *= 0.48;
      if (Math.abs(x) > 183 || blocked(x, c.z)) c.h = angle(PI - c.h);
      else c.h = -c.h;
      c.slide = 0;
    } else {
      c.x = x;
      c.z = z;
    }
    c.vz -= dt * 24;
    c.lift += dt * c.vz;
    for (const ramp of ramps) {
      if (Math.abs(c.x - ramp.x) < 6 && Math.abs(c.z - ramp.z) < 4) {
        const height = (c.x - ramp.x + 6) * 0.19;
        if (c.lift <= height) {
          c.lift = height;
          c.vz = Math.max(0, cos(c.h) * c.v * 0.31);
        }
      }
    }
    if (c.lift < 0) {
      if (c.vz < -7) event(g, c, "impact");
      c.lift = 0;
      c.vz = 0;
    }
  }
}
export function tick(g, inputs = {}, dt = step) {
  if (g.over) return;
  g.t += dt;
  if (g.t < 0) return;
  g.events = g.events.filter((e) => g.t - e.t < 0.48);
  for (const p of g.drops) p.wait = Math.max(0, p.wait - dt);
  for (const c of g.cars) {
    if (c.finished) continue;
    for (const k of ["hit", "slow", "shield", "cool", "jam"])
      c[k] = Math.max(0, c[k] - dt);
    for (let i = 0; i < 4; i++) c.timers[i] = Math.max(0, c.timers[i] - dt);
    if (c.dead) {
      c.launched = c.onRamp = false;
      c.lift = c.vz = c.heat = 0;
      c.yaw = c.slide = c.kick = c.stage = c.boostTime = 0;
      c.boost = c.drift = c.draft = false;
      c.chain = c.grace = 0;
      c.dead = Math.max(0, c.dead - dt);
      if (!c.dead) {
        if (!g.race) spawn(c, false);
        c.dent = 0;
        c.hp = c.maxHp;
        c.shield = 2;
        c.v = g.race ? 25 : 0;
      }
      continue;
    }
    const input = c.bot ? bot(g, c) : inputs[c.id] || {};
    move(g, c, input, dt);
    if (!g.race && c.lift < 1.15) {
      for (let i = 0; i < drums.length; i++) {
        const p = drums[i];
        if (
          g.broken[i] ||
          Math.abs(c.x - p.x) > 2 ||
          hypot(c.x - p.x, c.z - p.z) > 1.83
        )
          continue;
        g.broken[i] = g.t;
        event(g, c, "impact", p);
        c.v *= 0.93;
        c.hit = Math.max(c.hit, 0.12);
      }
    }
    for (const p of g.drops)
      if (!p.wait && hypot(c.x - p.x, c.z - p.z) < 2.75) {
        p.wait = g.race ? 2.8 : 6;
        event(g, c, p.type);
        if (p.type === "repair") {
          c.dent = 0;
          c.hp = Math.min(c.maxHp, c.hp + 55);
          c.shield = 2;
        } else c.nitro = Math.min(100, c.nitro + 55);
      }
    for (const o of g.cars) {
      if (c.dead) break;
      if (c.id <= o.id || o.dead || o.finished) continue;
      const dx = c.x - o.x,
        dz = c.z - o.z,
        d = hypot(dx, dz);
      if (d >= 3.5 || Math.abs(c.lift - o.lift) > 1.9) continue;
      if (g.race) {
        const kick = (c.lane < o.lane ? -1 : 1) * (3.5 - d) * 0.44;
        c.lane = clamp(c.lane + kick, -9.3, 9.3);
        o.lane = clamp(o.lane - kick, -9.3, 9.3);
      } else {
        for (const a of [o, c]) {
          const k = (a === o ? -1 : 1) * (3.6 - d) * 0.5;
          const x = clamp(a.x + k * (d ? dx / d : 1), -182, 182),
            z = clamp(a.z + (k * dz) / (d || 1), -182, 182);
          if (!blocked(x, z)) {
            a.x = x;
            a.z = z;
          }
        }
      }
      if (!c.hit && !o.hit) {
        event(g, c, "impact");
        c.hit = o.hit = 0.26;
        // Project the closing velocity onto the contact normal. Heavier kits absorb more.
        const nx = d ? dx / d : 1,
          nz = d ? dz / d : 0;
        const projection = (a) => nx * cos(a.h) + nz * sin(a.h);
        const speed = Math.max(0, o.v * projection(o) - c.v * projection(c));
        if (speed > 13) {
          const attacker = o.v * projection(o) > -c.v * projection(c) ? o : c;
          const victim = attacker === o ? c : o;
          damage(g, attacker, victim, Math.min(48, (speed - 13) * 1.55));
          if (victim.dead) event(g, attacker, "ram", victim);
        }
        const mass = (a) => 1 + (builds[a.kit].hp - 100) * 0.008;
        const impulse =
          Math.min(60, speed * 1.18) / (1 / mass(c) + 1 / mass(o));
        for (const a of [o, c]) {
          const dv = ((a === o ? -1 : 1) * impulse) / mass(a);
          a.v = Math.max(g.race ? 4 : -10, a.v * 0.987 + dv * projection(a));
          const lateral = dv * (nz * cos(a.h) - nx * sin(a.h));
          if (g.race && Math.abs(lateral) > 3 && !a.shield) {
            a.pushedBy = a === c ? o.id : c.id;
            a.pushUntil = g.t + 0.55;
          }
          if (g.race) a.slide = clamp(a.slide + lateral, -18, 18);
          else a.slide = clamp(a.slide + lateral * 0.024, -0.78, 0.78);
          a.dent = Math.min(1, a.dent + Math.abs(dv) * 0.018);
        }
      }
    }
    if (c.dead) continue;
    if (c.hit) c.chain = c.grace = 0;
    else if (
      c.drift &&
      Math.abs(c.steer) > 0.21 &&
      Math.abs(c.slide) > (g.race ? 2 : 0.07) &&
      c.lift < 0.15
    ) {
      c.chain = Math.min(5, c.chain + dt);
      c.grace = 0.65;
    } else if ((c.grace -= dt) <= 0) c.chain = 0;
    c.aim = target(g, c, g.race ? 0.44 : 0.82, g.race ? 85 : 95);
    if (Number.isInteger(input.weapon) && input.weapon >= 0 && input.weapon < 4)
      c.weapon = input.weapon;
    if (c.bot) c.weapon = tactics(g, c);
    if (!input.fire || c.jam || (c.bot && c.cool > 0) || c.timers[c.weapon] > 0)
      continue;
    if (c.weapon) {
      if (c.bot) c.cool = 1.2;
      c.timers[c.weapon] = (c.bot ? 2.4 : 1) * [0, 2.3, 3.5, 6][c.weapon];
      if (c.weapon === 3) {
        event(g, c, "emp");
        for (const o of g.cars)
          if (
            o !== c &&
            !o.dead &&
            !o.shield &&
            !o.finished &&
            hypot(c.x - o.x, c.z - o.z) < 32 &&
            (g.race || lineOfSight(c, o))
          ) {
            o.jam = c.bot ? 0.8 : 2.4;
            damage(g, c, o, 14);
          }
      } else {
        const mine = c.weapon === 2;
        let x = c.x - (mine ? 3 : 0) * cos(c.h),
          z = c.z - (mine ? 3 : 0) * sin(c.h);
        if (!g.race && blocked(x, z)) {
          x = c.x;
          z = c.z;
        }
        g.ordnance.push({
          id: c.id,
          mine,
          x,
          z,
          h: c.h,
          aim: c.aim,
          life: mine ? 10 : 1.9,
        });
        event(g, c, mine ? "mine" : "rocket");
      }
    } else {
      const o = g.cars[c.aim];
      if (o || !c.bot) {
        c.cool = c.bot ? 1.02 : builds[c.kit].delay;
        c.timers[0] = c.cool;
        event(
          g,
          c,
          "shot",
          o || { id: -1, x: c.x + cos(c.h) * 64, z: c.z + sin(c.h) * 64 },
        );
        if (o) damage(g, c, o, c.bot ? 9 : builds[c.kit].damage + c.level * 2);
      }
    }
  }
  advanceOrdnance(g, dt);
  g.over = g.race
    ? g.cars.every((c) => c.bot || c.finished > 0) || g.t >= 210
    : g.t >= 150 || g.cars.some((c) => c.kills >= 10);
}

function advanceOrdnance(g, dt) {
  g.ordnance = g.ordnance.filter((p) => {
    p.life -= dt;
    const owner = g.cars[p.id];
    if (p.mine && p.life <= 0) return false;
    if (p.mine && p.life > 9.8) return true;
    if (!p.mine) {
      const lock = g.cars[p.aim];
      if (lock && !lock.dead && !lock.finished)
        p.h = atan2(lock.z - p.z, lock.x - p.x);
      const x = p.x + 112 * dt * cos(p.h),
        z = p.z + 112 * dt * sin(p.h);
      if (!g.race && blocked(x, z)) p.life = 0;
      else {
        p.x = x;
        p.z = z;
      }
    }
    if (
      p.life > 0 &&
      !g.cars.some(
        (o) =>
          o !== owner &&
          !o.finished &&
          !o.dead &&
          o.lift < 2 &&
          hypot(o.x - p.x, o.z - p.z) < (p.mine ? 3.5 : 2.45),
      )
    )
      return true;
    event(g, p, "detonate");
    if (!g.race)
      for (const [index, drum] of drums.entries()) {
        if (
          g.broken[index] !== undefined ||
          hypot(p.x - drum.x, p.z - drum.z) > 7 ||
          !lineOfSight(p, drum)
        )
          continue;
        g.broken[index] = g.t;
        event(g, { ...drum, id: owner.id }, "detonate");
        for (const target of g.cars) {
          if (target === owner || target.dead || target.finished) continue;
          const radius = hypot(
            target.x - drum.x,
            target.z - drum.z,
            target.lift,
          );
          if (radius < 7 && lineOfSight(drum, target))
            damage(g, owner, target, (7 - radius) * (owner.bot ? 3 : 6));
        }
      }
    for (const o of g.cars) {
      const d = hypot(o.x - p.x, o.z - p.z, o.lift);
      if (
        o !== owner &&
        !o.shield &&
        !o.dead &&
        !o.finished &&
        d < 9 &&
        (g.race || lineOfSight(p, o))
      ) {
        const force = (1 - d / 9) * (owner.bot ? 7 : 13);
        const side =
          ((o.z - p.z) * cos(o.h) - (o.x - p.x) * sin(o.h)) / Math.max(0.5, d);
        o.slide = g.race
          ? clamp(o.slide + force * side, -18, 18)
          : clamp(o.slide + 0.028 * force * side, -0.78, 0.78);
        o.v *= 1 - force * 0.012;

        damage(
          g,
          owner,
          o,
          (owner.bot ? 0.45 : 1) *
            (p.mine ? 87 : 74) *
            clamp((9 - d) / 5, 0, 1),
        );
      }
    }
    return false;
  });
}
