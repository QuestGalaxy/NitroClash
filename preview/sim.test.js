import { createReplay } from "./replay.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  step,
  tick,
  rank,
  length,
  point,
  ramps,
  jump,
  steeringResponse,
  buildings,
  angle,
} from "./sim.js";
test("loop is closed including negative grid positions", () => {
  assert.deepEqual(point(0), point(length));
  assert.deepEqual(point(-10), point(length - 10));
});
test("4 laps, fixed step, no unfinished car ranked ahead of the winner", () => {
  const g = create();
  for (let i = 0; !g.over && i < 14000; i++) {
    const c = g.cars[0],
      k = angle(point(c.d + 9).h - point(c.d).h) / 9;
    tick(g, {
      0: {
        fire: true,
        boost: Math.abs(k) < 0.01 && c.nitro > 1,
        steer: (k * c.v * c.v * 0.16) / 13 - c.lane * 0.3 - c.slide * 0.1,
      },
    });
    assert.ok(c.nitro >= 0 && c.nitro <= 100);
  }
  assert.ok(g.over && g.cars[0].finished > 0 && g.cars[0].d >= length * 4);
  assert.ok(rank(g)[0].finished > 0);
  const t = g.t;
  tick(g);
  assert.equal(g.t, t);
});
test("deathmatch ends at ten eliminations or time limit; bots respect walls", () => {
  const g = create("dm");
  for (let i = 0; i < 16000 && !g.over; i++) {
    tick(g, { 0: { steer: Math.sin(i / 145), fire: true } });
    for (const c of g.cars) {
      assert.ok(Math.max(Math.abs(c.x), Math.abs(c.z)) <= 183);
      assert.ok(
        !buildings.some(
          (b) => Math.abs(c.x - b.x) < 12 && Math.abs(c.z - b.z) < 12,
        ),
      );
    }
  }
  assert.ok(g.over && (rank(g)[0].kills >= 10 || g.t >= 150));
});
test("weapon cooldown, damage, respawn and spawn immunity", () => {
  const g = create("dm", [0, 1, 2, 3, 4, 5, 6, 7]);
  g.t = 3;
  const [a, b] = g.cars;
  Object.assign(a, { x: 0, z: 0, h: 0 });
  Object.assign(b, { x: 20, z: 0, h: 0, shield: 0, hp: 10 });
  tick(g, { 0: { fire: true } });
  assert.equal(a.kills, 0);
  for (let i = 0; i < 10; i++) tick(g);
  assert.equal(a.kills, 1);
  assert.ok(b.dead);
  for (let i = 0; i < 2 / step; i++) tick(g);
  assert.equal(b.hp, b.maxHp);
  assert.ok(b.shield > 0);
});
test("jump lands; no jump from reverse", () => {
  const g = create("dm");
  g.t = 3;
  const c = g.cars[0];
  Object.assign(c, ramps[0], { v: 32, h: 0 });
  for (let i = 0; i < 20; i++) tick(g);
  assert.ok(c.lift > 2);
  for (let i = 0; i < 70; i++) tick(g);
  assert.equal(c.lift, 0);
});
test("bend radius leaves space for road and chase camera", () => {
  for (let d = 0; d < length; d++) {
    const turn = Math.abs(angle(point(d + 5).h - point(d).h));
    assert.ok(turn < 5 / 38);
  }
});
test("roadside drums break once and reset on rematch", async () => {
  const { drums } = await import("./sim.js");
  const g = create("dm");
  g.t = 3;
  Object.assign(g.cars[0], drums[0], { v: 20, h: 0 });
  tick(g);
  const first = g.broken[0];
  assert.ok(first > 1);
  tick(g);
  assert.equal(g.broken[0], first);
  assert.deepEqual(create("dm").broken, {});
});
test("rear impact transfers more speed to the slower vehicle", () => {
  const g = create("dm", [0, 1]);
  g.t = 3;
  Object.assign(g.cars[0], { x: 0, z: 0, h: 0, v: 30 });
  Object.assign(g.cars[1], { x: 3.4, z: 0, h: 0, v: 5 });
  tick(g);
  assert.ok(g.cars[1].v > 10);
  assert.ok(g.cars[0].v < 25);
  assert.ok(g.cars[0].dent > 0);
});

function duel(distance) {
  const g = create("dm", [0, 1, 2, 3, 4, 5, 6, 7]);
  g.t = 3;
  Object.assign(g.cars[0], { x: 0, z: 0, h: 0 });
  Object.assign(g.cars[1], { x: distance, z: 0, h: 0, shield: 0 });
  return g;
}
test("rocket travels before splash damage, switching preserves reload", () => {
  const g = duel(20),
    b = g.cars[1];
  Object.assign(g.cars[0], { weapon: 1, ammo: 2 });
  tick(g, { 0: { use: 1 } });
  assert.equal(b.hp, b.maxHp);
  assert.equal(g.ordnance.length, 1);
  tick(g);
  tick(g, { 0: { use: 1 } });
  assert.equal(g.ordnance.length, 1);
  for (let i = 0; i < 20; i++) tick(g);
  assert.equal(g.ordnance.length, 0);
  assert.equal(b.hp, b.maxHp - 280);
});
test("armed mine triggers only on a following opponent", () => {
  const g = duel(-8);
  g.cars[1].v = 14;
  Object.assign(g.cars[0], { weapon: 2, ammo: 1 });
  tick(g, { 0: { use: 1 } });
  for (let i = 0; i < 8; i++) tick(g);
  assert.equal(g.ordnance.length, 1);
  for (let i = 0; i < 14; i++) tick(g);
  assert.equal(g.ordnance.length, 0);
  assert.equal(g.cars[1].hp, g.cars[1].maxHp - 252);
  assert.equal(g.cars[0].hp, g.cars[0].maxHp);
});
test("EMP blocks firing temporarily, respects spawn shields", () => {
  const g = duel(16);
  Object.assign(g.cars[2], { x: -10, z: 0 });
  Object.assign(g.cars[0], { weapon: 3, ammo: 1 });
  tick(g, { 0: { use: 1 }, 1: { fire: true } });
  assert.ok(g.cars[1].jam > 2);
  assert.equal(g.cars[2].jam, 0);
  assert.equal(g.cars[1].cool, 0);
  for (let i = 0; i < 150; i++) tick(g);
  tick(g, { 1: { fire: true } });
  assert.ok(g.cars[1].cool > 0);
});
test("drift builds from lateral slip and expires on release", () => {
  const g = duel(-70),
    c = g.cars[0];
  c.v = 18;
  for (let i = 0; i < 30; i++) tick(g, { 0: { steer: 0.45, drift: true } });
  assert.ok(c.chain > 0.2);
  for (let i = 0; i < 42; i++) tick(g);
  assert.equal(c.chain, 0);
});

function testGrid(n = 1) {
  const g = create("race", [0, 1]);
  g.t = 0;
  g.cars.length = n;
  g.drops = [];
  for (const c of g.cars)
    Object.assign(c, { v: 36, lane: 0, d: c.id * 16 }, point(c.id * 16));
  return g;
}
test("steering rotates the chassis before tyres settle, then recovers", () => {
  const g = testGrid(),
    c = g.cars[0];
  for (let i = 0; i < 15; i++) tick(g, { 0: { steer: 1 } });
  assert.ok(c.yaw > 0.1 && c.slide > 0 && c.slide < c.v * Math.sin(c.yaw));
  assert.ok(Math.abs(angle(c.h - point(c.d).h) - c.yaw) < 1e-6);
  for (let i = 0; i < 60; i++) tick(g);
  assert.ok(Math.abs(c.yaw) < 0.08 && c.lane > 1);
});
test("slipstream requires a moving leader, same line and correct gap", () => {
  for (const [lane, d, v, expected] of [
    [0, 15, 40, true],
    [4, 15, 40, false],
    [0, -16, 40, false],
    [0, 15, 0, false],
    [0, 30, 40, false],
  ]) {
    const g = testGrid(2);
    Object.assign(g.cars[1], { lane, d, v }, point(d, lane));
    tick(g);
    assert.equal(g.cars[0].draft, expected);
    assert.equal(g.cars[0].nitro > 73.1, expected);
  }
});
test("nitro stages require uninterrupted boost", () => {
  const g = testGrid(),
    c = g.cars[0];
  for (let i = 1; i <= 80; i++) {
    tick(g, { 0: { boost: true } });
    if (i === 5 || i === 45 || i === 80)
      assert.equal(c.stage, i === 5 ? 1 : i === 45 ? 2 : 3);
  }
  tick(g);
  assert.equal(c.stage, 0);
  tick(g, { 0: { boost: true } });
  assert.equal(c.stage, 1);
});
test("a clean drift release pays once, contact cancels the reward", () => {
  for (const hit of [0, 0.2]) {
    const g = testGrid(),
      c = g.cars[0];
    Object.assign(c, { drift: true, grace: 0.62, chain: 0.62, hit });
    tick(g);
    assert.equal(c.kick > 0, !hit);
    assert.equal(c.chain, 0);
    const first = c.kick;
    tick(g, { 0: { drift: true } });
    tick(g);
    assert.ok(c.kick <= first);
  }
});
test("a pursuing rival overtakes without contact or switching sides", () => {
  const g = testGrid(2);
  g.cars[0].bot = true;
  const [rival, leader] = g.cars;
  leader.shield = 5;
  leader.v = 29;
  for (let i = 0; i < 150 && rival.d < leader.d + 4; i++) {
    tick(g);
    assert.equal(rival.hit, 0);
    assert.equal(leader.hit, 0);
    if (i > 30) assert.ok(rival.lane < leader.lane);
  }
  assert.ok(rival.d >= leader.d + 4);
});

test("mixed sand and asphalt load the four tyres independently", () => {
  const g = duel(130),
    c = g.cars[0];
  Object.assign(c, { x: 25, z: 10.4, h: 0, v: 24 });
  tick(g);
  assert.ok(c.grip > 0.61 && c.grip < 1);
  assert.notEqual(c.travel[0], c.travel[1]);
  assert.equal(c.travel.length, 4);
  for (let i = 0; i < 100; i++) {
    tick(g, { 0: { steer: i < 50 ? 0.8 : -0.8 } });
    assert.ok(
      c.travel.every((h) => Number.isFinite(h) && h >= -0.11 && h <= 0.13),
    );
  }
});
test("flight limits steering authority and extends the suspension", () => {
  const airborne = duel(130),
    grounded = duel(130);
  for (const [g, lift] of [
    [airborne, 3],
    [grounded, 0],
  ]) {
    Object.assign(g.cars[0], { lift, v: 22 });
    for (let i = 0; i < 10; i++) tick(g, { 0: { steer: 1 } });
  }
  assert.ok(airborne.cars[0].h < grounded.cars[0].h * 0.5);
  assert.ok(airborne.cars[0].travel.every((h) => h < -0.04));
});
test("lethal rear contact credits the attacker once and respects shields", () => {
  for (const shield of [0, 1]) {
    const g = duel(3.45),
      [a, b] = g.cars;
    a.v = 43;
    b.v = 2;
    b.hp = 8;
    b.shield = shield;
    tick(g, { 1: { fire: true } });
    assert.equal(a.kills, shield ? 0 : 1);
    assert.equal(
      g.events.filter((e) => e.type === "ram").length,
      shield ? 0 : 1,
    );
    if (!shield)
      assert.ok(!g.events.some((e) => e.type === "shot" && e.id === 1));
    tick(g);
    assert.equal(a.kills, shield ? 0 : 1);
  }
});
test("different bots time rockets, mines and EMP by position", () => {
  for (const [id, x, type] of [
    [1, -31, "rocket"],
    [2, 14, "mine"],
    [3, -11, "emp"],
  ]) {
    const g = duel(50);
    g.t = 10;
    Object.assign(g.cars[id], {
      x,
      z: 0,
      h: 0,
      bot: true,
      shield: 0,
      weapon: id,
      ammo: 1,
      useAfter: 0,
    });
    Object.assign(g.cars[0], { shield: 0, v: 25 });
    tick(g, { 0: { boost: true } });
    assert.ok(
      g.events.some((e) => e.id === id && e.type === type),
      type,
    );
    tick(g);
    assert.equal(
      g.events.filter((e) => e.id === id && e.type === type).length,
      1,
    );
    assert.equal(
      g.events.filter((e) => e.id === id && e.type === "shot").length,
      0,
    );
  }
});
test("resolution control ignores single spikes, steps down and recovers slowly", async () => {
  const { qualityWindow } = await import("./dynamics.js");
  const next = qualityWindow(1.4);
  assert.equal(next(0.1), 1.4);
  let ratio;
  for (let i = 0; i < 500; i++) ratio = next(1 / 24);
  assert.ok(Math.abs(ratio - 1.4 * 0.72) < 1e-5);
  for (let i = 0; i < 160; i++) assert.equal(next(1 / 60), ratio);
  for (let i = 0; i < 1600; i++) ratio = next(1 / 60);
  assert.equal(ratio, 1.4);
});

test("high-speed steering softens small corrections but keeps opposite lock", () => {
  assert.equal(steeringResponse(0.2, 10), 0.2);
  assert.ok(steeringResponse(0.2, 68) < 0.17);
  for (const s of [-1, 0, 1]) assert.equal(steeringResponse(s, 80), s);
});
test("the port ramp launches once per pass and grants clean landings only", () => {
  for (const lap of [0, 1, 2])
    for (const lane of [jump.lane, 1]) {
      const g = testGrid(),
        c = g.cars[0];
      Object.assign(c, {
        d: lap * length + jump.start - 1,
        lane,
        v: 47,
        nitro: 20,
      });
      let high = 0,
        bonuses = new Set();
      for (let i = 0; i < 100; i++) {
        tick(g);
        high = Math.max(high, c.lift);
        for (const e of g.events) if (e.type === "landing") bonuses.add(e.t);
      }
      assert.equal(high > 2, lane === jump.lane);
      assert.equal(c.lift, 0);
      assert.equal(bonuses.size, lane === jump.lane ? 1 : 0);
      assert.equal(c.nitro >= 38, lane === jump.lane);
    }
});
test("perfect release requires the timing window with no contact, brake or jam", () => {
  for (const [chain, hit, brake, jam, win] of [
    [0.8, 0, false, 0, true],
    [0.6, 0, false, 0, false],
    [1.3, 0, false, 0, false],
    [0.89, 0.3, false, 0, false],
    [1, 0, true, 0, false],
    [1, 0, false, 0.3, false],
  ]) {
    const g = testGrid(),
      c = g.cars[0];
    Object.assign(c, { chain, hit, jam, drift: true, grace: 0.6, nitro: 25 });
    tick(g, { 0: { brake } });
    assert.equal(c.kick > 0.8, win);
    assert.equal(c.nitro >= 34, win);
    tick(g);
    assert.equal(
      g.events.filter((e) => e.type === "perfect").length,
      win ? 1 : 0,
    );
  }
});
test("rotors heat on braking and cool when rolling", () => {
  const g = testGrid(),
    c = g.cars[0];
  for (let i = 0; i < 23; i++) tick(g, { 0: { brake: true } });
  assert.ok(c.heat > 0.5);
  for (let i = 0; i < 90; i++) tick(g);
  assert.equal(c.heat, 0);
});

test("wall takedown expires, respects shields and awards a single nitro bonus", () => {
  for (const [until, shield, kill] of [
    [0.5, 0, 1],
    [0, 0, 0],
    [0.5, 1, 0],
  ]) {
    const g = testGrid(2),
      [attacker, victim] = g.cars;
    g.t = 9;
    Object.assign(attacker, { nitro: 20 });
    Object.assign(victim, {
      shield,
      hp: 4,
      lane: 9.29,
      slide: 13,
      pushedBy: 0,
      pushUntil: 9 + until,
    });
    tick(g);
    tick(g);
    assert.equal(attacker.kills, kill);
    assert.equal(attacker.nitro > 43, kill === 1);
    assert.equal(g.events.filter((e) => e.type === "ram").length, kill);
  }
});
test("Dust City blasts consume a drum only once", () => {
  const g = create("dm");
  g.cars.length = 1;
  g.t = 3;
  const rocket = { id: 0, x: -168, z: -9.4, h: 0, aim: -1, life: 0 };
  g.ordnance.push({ ...rocket }, { ...rocket });
  tick(g);
  assert.equal(Object.keys(g.broken).length, 1);
  assert.equal(g.events.filter((e) => e.type === "detonate").length, 3);
});
test("replay retains four seconds without mutating live game state", () => {
  const g = testGrid(),
    replay = createReplay();
  for (let i = 0; i < 420; i++) {
    tick(g);
    replay.record(g);
  }
  assert.ok(replay.duration <= 4 && replay.duration > 3.9);
  const first = replay.sample(0);
  assert.ok(first.cars[0].d < g.cars[0].d);
  first.cars[0].timers[0] = 999;
  assert.notEqual(g.cars[0].timers[0], 999);
  assert.equal(replay.sample(5), null);
  replay.clear();
  assert.equal(replay.sample(0), null);
});

test("nitro inherits pitch and jump height exactly once", async () => {
  const { rig } = await import("./dynamics.js");
  const { Group, Vector3 } = await import("three");
  const g = testGrid(),
    c = g.cars[0];
  const body = new Group(),
    jets = new Group(),
    gun = new Group();
  body.add(jets);
  const move = rig(
    body,
    Array.from({ length: 4 }, () => new Group()),
    gun,
    jets,
    { material: {} },
  );
  Object.assign(c, { lift: 2.7, vz: 5, boost: true, stage: 2 });
  move(c, g, step, false, 0);
  assert.ok(
    jets.getWorldPosition(new Vector3()).distanceTo(body.position) < 0.001,
  );
  assert.equal(jets.rotation.z, 0);
});

test("combat race has a protected start, Pure Race has no combat", () => {
  for (const mode of ["race", "pure"]) {
    const g = create(mode);
    g.t = 0;
    for (let i = 0; i < (mode === "pure" ? 3200 : 479); i++) {
      tick(g, { 0: { fire: true, use: i, weapon: 1 } });
      assert.equal(g.ordnance.length, 0);
      assert.ok(g.cars.every((c) => c.hp === c.maxHp && !c.dead));
    }
  }
});
test("machine gun misses off-axis, aim drag hits without cancelling drift boost", () => {
  for (const aim of [0, 0.48]) {
    const g = duel(22),
      [a, b] = g.cars;
    b.z = 4;
    b.kick = 0.7;
    for (let i = 0; i < 13; i++) tick(g, { 0: { aim, fire: i === 4 } });
    assert.equal(b.hp < b.maxHp, aim !== 0);
    assert.ok(b.kick > 0);
    assert.equal(a.aim, -1);
  }
});
test("a crate grants limited ammo and forged weapon selection has no effect", () => {
  const g = duel(30),
    c = g.cars[0];
  g.drops = [{ x: 0, z: 0, type: "crate", wait: 0, serial: 0 }];
  tick(g, { 0: { weapon: 3 } });
  assert.ok(c.ammo);
  assert.equal(g.ordnance.length, 0);
  const ammo = c.ammo;
  tick(g, { 0: { use: 1 } });
  assert.equal(c.ammo, ammo - 1);
  for (let i = 0; i < 40; i++) tick(g, { 0: { use: 1 } });
  assert.equal(c.ammo, ammo - 1);
});
test("sustained fire overheats, cools, then resumes", () => {
  const g = duel(60);
  g.cars.length = 1;
  for (let i = 0; i < 181; i++) tick(g, { 0: { fire: true } });
  assert.ok(g.cars[0].overheat > 1);
  for (let i = 0; i < 100; i++) tick(g);
  assert.equal(g.cars[0].overheat, 0);
  assert.equal(g.cars[0].warm, 0);
});
test("Hunter requires a sustained lock and smoke breaks pursuit", () => {
  const g = duel(30),
    [a, b] = g.cars;
  Object.assign(a, { weapon: 4, ammo: 1 });
  tick(g, { 0: { use: 1 } });
  assert.equal(a.ammo, 1);
  for (let i = 0; i < 41; i++) tick(g);
  assert.equal(a.aim, 1);
  tick(g, { 0: { use: 2 } });
  assert.equal(g.ordnance[0].aim, 1);
  Object.assign(b, { weapon: 9, ammo: 1 });
  tick(g, { 1: { use: 1 } });
  assert.equal(g.ordnance[0].aim, -1);
});
test("crate powers expire and repeated network input cannot reapply them", () => {
  for (const [weapon, key] of [
    [5, "shield"],
    [7, "drive"],
    [8, "assist"],
    [9, "smoke"],
  ]) {
    const g = duel(23),
      a = g.cars[0];
    Object.assign(a, { weapon, ammo: 1, shield: 0 });
    tick(g, { 0: { use: 1 } });
    assert.ok(a[key] > 0);
    for (let i = 0; i < 370; i++) tick(g, { 0: { use: 1 } });
    assert.equal(a[key], 0);
    assert.equal(a.ammo, 0);
  }
});
test("repair clamps HP, shockwave displaces without damage", () => {
  const g = duel(15),
    [a, b] = g.cars;
  Object.assign(a, { weapon: 6, ammo: 1, shield: 0, hp: a.maxHp - 120 });
  Object.assign(b, { weapon: 10, ammo: 1 });
  tick(g, { 0: { use: 1 }, 1: { use: 1 } });
  assert.equal(a.hp, a.maxHp);
  assert.ok(Math.abs(a.h) > 0.3);
});

import { ridge, gates, laps } from "./sim.js";
import { chaseCamera, poseBuffer } from "./chase.js";
import { settle } from "./career.js";
test("high line clears four metres, left bypass stays grounded", () => {
  for (const lane of [ridge.lane, -4]) {
    const g = testGrid(),
      c = g.cars[0];
    Object.assign(c, { d: ridge.start - 1, lane, v: 49, nitro: 0 });
    let peak = 0,
      kick = 0;
    for (let i = 0; i < 126; i++) {
      tick(g);
      peak = Math.max(peak, c.lift);
      kick = Math.max(kick, c.kick);
    }
    assert.equal(peak > 4, lane > 0);
    assert.equal(c.cleanLandings, lane > 0 ? 1 : 0);
    assert.equal(kick > 0, lane > 0);
  }
});
test("final lap gates break once and leave room to pass", () => {
  for (const [i, gate] of gates.entries())
    for (const lap of [0, laps - 1])
      for (const line of [gate.lane, 0]) {
        const g = testGrid(),
          c = g.cars[0];
        Object.assign(c, { lane: line, d: length * lap + gate.d - 0.2, v: 45 });
        tick(g);
        const hit = lap === laps - 1 && line !== 0;
        assert.equal(!!g.broken[i], hit);
        assert.equal(c.v < 42, hit);
        if (hit) {
          c.d -= 0.6;
          c.v = 45;
          tick(g);
          assert.ok(c.v > 44);
        }
      }
});
test("countersteer arrests lateral motion faster than coasting", () => {
  const run = (steer) => {
    const g = testGrid(),
      c = g.cars[0];
    Object.assign(c, { slide: 9, yaw: 0.28, steer: 0.8, v: 41 });
    for (let i = 0; i < 9; i++) tick(g, { 0: { steer, drift: true } });
    return c.slide;
  };
  assert.ok(run(-0.7) < run(0) - 3);
});
test("camera corrects across yaw seam, recovers after boost and respects motion preference", () => {
  const g = duel(22),
    c = g.cars[0],
    view = chaseCamera();
  Object.assign(c, { v: 45, h: 3.13, steer: 0.8, slide: 0.6 });
  const start = view(g, c, step, false, false);
  c.h = -3.13;
  c.boost = true;
  c.stage = 3;
  const next = view(g, c, step, false, false);
  assert.ok(Math.abs(angle(next.heading - start.heading)) < 0.01);
  let boosted;
  for (let i = 0; i < 40; i++) boosted = view(g, c, step, false, false);
  assert.ok(boosted.fov > start.fov + 6 && boosted.radius > start.radius);
  c.boost = false;
  for (let i = 0; i < 90; i++) view(g, c, step, false, false);
  assert.ok(Math.abs(view(g, c, step, false, false).fov - start.fov) < 0.1);
  const steady = view(g, c, step, true, false);
  assert.equal(steady.bank, 0);
  assert.equal(steady.swing, 0);
  assert.equal(steady.fov, 59);
});
test("120 Hz intermediate pose leaves physics and teleports intact", () => {
  const g = testGrid(),
    c = g.cars[0],
    poses = poseBuffer();
  poses.capture(g);
  const x = c.x;
  tick(g);
  assert.equal(poses.read(g, 0.5).cars[0].x, (x + c.x) / 2);
  assert.notEqual(x, c.x);
  c.x = 100;
  assert.equal(poses.read(g, 0.5).cars[0].x, 100);
});
test("licences reward each milestone once and retain faster records", () => {
  const save = { coins: 0, xp: 0 },
    g = testGrid(),
    c = g.cars[0];
  Object.assign(c, { finished: 100, cleanLandings: 2, perfectDrifts: 3 });
  assert.equal(settle(save, g, 0, 1).unlocked.length, 4);
  c.finished = 101;
  assert.equal(settle(save, g, 0, 1).unlocked.length, 0);
  assert.equal(save.records.race, 100);
  g.pure = true;
  assert.ok(settle(save, g, 0, 1).record);
});
import { occludes } from "./chase.js";
test("airborne chase clears a trailing rival, preserves adjacent lanes and leaders", () => {
  const cam = { x: -9, y: 7, z: 0 },
    car = { x: 0, lift: 5, z: 0 };
  assert.ok(occludes(cam, car, { x: -5, z: 0, lift: 5 }));
  assert.ok(!occludes(cam, car, { x: -5, z: 3, lift: 5 }));
  assert.ok(!occludes(cam, car, { x: -5, z: 0, lift: 0 }));
  assert.ok(!occludes(cam, car, { x: 5, z: 0, lift: 5 }));
});
