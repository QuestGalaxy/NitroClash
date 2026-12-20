import * as T from "three";
import { point, length, buildings, drums } from "./sim.js";

const { cos, sin, PI } = Math;
const iron = "#372c32",
  rust = "#984f32",
  alloy = "#b29378",
  amber = "#ffb127";
const pipe = new T.CylinderGeometry(0.5, 0.5, 1, 12);
const tank = new T.CylinderGeometry(0.46, 0.5, 1, 18);
const panel = new T.PlaneGeometry(1, 1);

// Static shop signs reuse weathered lettering. Geometry faces the approaching driver.
function lettering(texture, words, red) {
  const map = texture(1024, 256, (c, w, h) => {
    c.fillStyle = red ? "#a82b20" : "#132632";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#ffa932";
    c.lineWidth = 11;
    c.strokeRect(9, 9, w - 18, h - 18);
    c.fillStyle = "#ffb031";
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        c.save();
        c.translate(w / 2 + side * (410 + j * 32), h / 2);
        c.scale(side, 1);
        c.beginPath();
        c.moveTo(0, -66);
        c.lineTo(18, -66);
        c.lineTo(-6, 0);
        c.lineTo(18, 66);
        c.lineTo(0, 66);
        c.lineTo(-24, 0);
        c.fill();
        c.restore();
      }
    c.font = "italic 1000 161px sans-serif";
    c.fillStyle = "#ffeabb";
    c.textAlign = "center";
    c.fillText(words, w / 2, 185, 729);
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = i % 2 ? "#140e1988" : "#ffc47133";
      c.fillRect(
        (i * 751) % 1024,
        (i * i * 47 + i * 7) % 257,
        2 + (i % 9),
        1 + (i % 4),
      );
    }
  });
  return new T.MeshBasicMaterial({ map });
}
export function district(root, add, cube, texture, race) {
  const signs = new Map();
  function sign(x, y, z, a, w, name, red = false) {
    if (!signs.has(name)) signs.set(name, lettering(texture, name, red));
    const board = new T.Mesh(panel, signs.get(name));
    board.position.set(x, y, z);
    board.rotation.y = -a - PI / 2;
    board.scale.set(w, w / 4, 1);
    root.add(board);
  }
  function stack(x, z, h, r) {
    add(x, h / 2, z, r, h, r, rust, 0, tank);
    for (let i = 0; i < 5; i++) {
      const y = h * (0.25 + i * 0.18);
      add(x, y, z, r * 1.09, 0.45, r * 1.09, iron, 0, pipe);
      add(
        x,
        y + 0.31,
        z,
        r * 0.99,
        0.19,
        r * 0.99,
        i === 4 ? "#ff5019" : alloy,
        0,
        pipe,
        i === 4,
      );
    }
    add(x, h, z, r, 0.4, r, iron, 0, pipe);
    add(x, h + 0.41, z, r * 0.94, 0.28, r * 0.94, "#ff571b", 0, pipe, true);
  }
  if (race) {
    // Columnar basalt shelves split by emissive vents. The outcrops use
    // a separate deterministic sequence to preserve collision landmarks.
    const basalt = new T.CylinderGeometry(0.38, 0.54, 1, 6);
    for (const [start, end, side] of [
      [224, 335, -1],
      [405, 538, 1],
      [660, 756, -1],
      [823, 926, 1],
      [995, 1100, -1],
    ]) {
      for (let d = start; d < end; d += 4.5) {
        const h = 12 + 7 * sin(d * 0.124) + 4 * cos(d * 0.33);
        const p = point(d, side * (19 + 2 * cos(d * 0.35)));
        add(
          p.x,
          h / 2 - 3,
          p.z,
          6,
          h + 5,
          6,
          d % 9 < 4.5 ? "#503643" : "#6a4551",
          p.h,
          basalt,
          false,
          0.08 * sin(d),
        );
        const q = point(d, side * 14.6);
        add(
          q.x,
          h * 0.16 - 2,
          q.z,
          3.7,
          h * 0.32 + 5,
          3.5,
          "#352635",
          p.h,
          basalt,
        );
        if (sin(d * 1.37) > 0.22) {
          for (let j = 0; j < 3; j++) {
            const r = point(d + j * 0.24, side * (13.24 + j * 0.18));
            add(
              r.x,
              h * 0.115 - 1,
              r.z,
              0.23,
              h * 0.23 + 3,
              0.31,
              j === 1 ? "#ffdb64" : "#ff4c13",
              p.h,
              cube,
              true,
              0.06,
            );
          }
        }
      }
    }
    // A suspended cable crossing, clear of the chase camera.
    for (const side of [-1, 1]) {
      for (const d of [467, 557]) {
        const p = point(d, side * 13.7);
        add(p.x, 12, p.z, 2.2, 26, 2.3, iron, p.h);
        for (const y of [8, 18, 24])
          add(p.x, y, p.z, 2.38, 0.38, 2.47, amber, p.h, cube, true);
      }
      const height = (t) => 8 + 16 * (2 * t - 1) ** 2;
      for (let j = 0; j < 24; j++) {
        const a = point(467 + j * 3.75, side * 13.7),
          b = point(467 + (j + 1) * 3.75, side * 13.7);
        const dx = b.x - a.x,
          dz = b.z - a.z,
          y = height(j / 24),
          dy = height((j + 1) / 24) - y;
        add(
          (a.x + b.x) / 2,
          y + dy / 2,
          (a.z + b.z) / 2,
          Math.hypot(dx, dy, dz) + 0.15,
          0.38,
          0.36,
          alloy,
          Math.atan2(dz, dx),
          cube,
          false,
          Math.atan2(dy, Math.hypot(dx, dz)),
        );
        add(
          a.x,
          y / 2,
          a.z,
          0.13,
          y,
          0.13,
          j % 3 ? iron : amber,
          a.h,
          cube,
          j % 3 === 0,
        );
      }
    }

    for (let d = 24; d < length; d += 48) {
      if (d > 143 && d < 216) continue;
      for (const s of [-1, 1]) {
        const p = point(d, s * 13.8);
        const at = (f, y, l, w, h, b, col, tilt = 0, lit = false, geo = cube) =>
          add(
            p.x + cos(p.h) * f - sin(p.h) * s * l,
            y,
            p.z + sin(p.h) * f + cos(p.h) * s * l,
            w,
            h,
            b,
            col,
            p.h,
            geo,
            lit,
            tilt,
          );
        at(0, 3, 0, 1.8, 14, 1.3, iron);
        at(0, 1, 0, 2.6, 6, 2.2, rust);
        for (let i = 0; i < 4; i++) {
          at(0, 3 + i * 2, 0, 2.12, 0.28, 1.65, alloy);
          at(-0.94, 4 + i * 1.55, 0, 0.08, 1.12, 0.34, amber, 0, true);
        }
        at(0, 10, -1.5, 1.51, 0.47, 5.4, iron);
        at(0, 9.66, -3, 1.33, 0.18, 2.12, "#ffda85", 0, true);
        for (const k of [-1, 1]) {
          at(k * 2.25, 3, 0, 0.38, 9, 0.53, rust, k * 0.47);
          at(0, 6, k * 0.91, 9, 0.45, 0.45, iron, PI / 2, false, pipe);
        }
        if (d % 144 === 24) {
          const q = point(d, s * 21);
          stack(q.x, q.z, 22 + 8 * sin(d), 3.7);
          const u = point(d + 6, s * 22);
          stack(u.x, u.z, 16 + 4 * cos(d), 2.8);
        }
      }
    }
    for (const d of [82, 361, 746, 1064]) {
      const p = point(d);
      add(p.x, 11, p.z, 0.88, 0.69, 29, iron, p.h);
      add(p.x, 13.8, p.z, 0.88, 0.49, 29, iron, p.h);
      for (let i = -7; i <= 7; i++) {
        const q = point(d, i * 2);
        add(
          q.x,
          12.4,
          q.z,
          3.62,
          0.29,
          0.39,
          rust,
          p.h + PI / 2,
          cube,
          false,
          i % 2 ? 0.93 : -0.93,
        );
      }
      sign(
        p.x - 0.64 * cos(p.h),
        12.45,
        p.z - 0.64 * sin(p.h),
        p.h,
        15.5,
        d === 82
          ? "SKULL PASS"
          : d === 361
            ? "REDLINE"
            : d === 746
              ? "SECTOR 03"
              : "FINAL BEND",
        true,
      );
      for (const s of [-1, 1]) {
        const q = point(d, s * 13);
        add(q.x, 5, q.z, 1.72, 18, 1.6, iron, q.h);
        add(q.x, 8, q.z, 1.89, 6, 0.32, amber, q.h, cube, true);
      }
    }
    return;
  }
  // Heterogeneous street fronts. All solid structures stay inside building footprints.
  for (const [x, z, word, red] of [
    [-100, -100, "COOLANT", false],
    [100, -100, "RELAY 09", true],
    [100, 100, "SOLAR", false],
    [-100, 100, "FREIGHT", true],
  ]) {
    for (const s of [-1, 1]) {
      sign(x + s * 11.3, 6.7, z, s > 0 ? PI : 0, 17, word, red);
      add(x + s * 11.18, 6.6, z, 0.16, 4.5, 17.6, iron);
    }
  }
  const businesses = [
    "GAS + OIL",
    "JUNK YARD",
    "MOTEL",
    "AUTO PARTS",
    "DINER",
    "REPAIR",
  ];
  let index = 0;
  for (const { x, z } of buildings) {
    const i = index++,
      accent = ["#bf3923", "#188080", "#d3932d", "#813444"][i % 4];
    for (let f = 0; f < 4; f++) {
      const a = (f * PI) / 2;
      const facade = (offset, y, depth, w, h, b, col, lit = false) =>
        add(
          x - depth * cos(a) - offset * sin(a),
          y,
          z - depth * sin(a) + offset * cos(a),
          b,
          h,
          w,
          col,
          a,
          cube,
          lit,
        );
      facade(0, 0.12, 10.5, 22, 0.24, 2.18, alloy);
      facade(0, 2.2, 10.54, 19, 4, 0.16, iron);
      facade(0, 4.5, 11.1, 19, 0.39, 1.78, accent);
      facade(0, 4.26, 11.96, 18, 0.085, 0.08, "#ffbc68", true);
      for (const j of [-1, 1]) {
        facade(
          j * 5.4,
          2.26,
          10.65,
          7,
          3.16,
          0.16,
          i % 2 ? "#46505a" : "#26373f",
        );
        for (let l = 0; l < 5; l++)
          facade(j * 5.4, 1 + l * 0.53, 10.76, 6.98, 0.095, 0.12, "#867162");
        facade(j * 9, 2.26, 10.96, 0.37, 4.18, 0.6, accent);
      }
      if (f === (x > 0 ? 0 : 2) && Math.abs(z) <= 100)
        sign(x - 10.83 * cos(a), 6.13, z, a, 10, businesses[i % 6], i % 2);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const x = 45 * i;
      stack(x, s * 198, 30 + 13 * cos(x), 6);
      stack(s * 198, x, 24 + 11 * sin(x), 5);
    }
  }
  for (const x of [-50, 50]) {
    // Elevated pipelines bridge the two blocks, leaving the entire street driveable.
    add(x, 11.7, 0, 1.36, 0.74, 81, iron);
    add(x, 15.2, 0, 1.33, 0.41, 81, rust);
    for (let j = -10; j <= 10; j++) {
      add(
        x,
        13.5,
        j * 3.8,
        5.46,
        0.37,
        0.46,
        iron,
        PI / 2,
        cube,
        false,
        j % 2 ? 0.77 : -0.77,
      );
      add(x, 11.18, j * 3.8, 1.39, 0.17, 1.78, amber, 0, cube, true);
    }
    add(x, 16.1, 0, 1.4, 82, 1.4, rust, PI / 2, pipe, false, PI / 2);
    for (const j of [-1, 1])
      sign(
        x + j * 0.82,
        13.62,
        0,
        j === 1 ? PI : 0,
        18,
        x < 0 ? "DUST CITY" : "EAST END",
        x < 0,
      );
    for (let j = -8; j <= 8; j++) {
      const z = j * 4.65;
      add(
        x + 4,
        8.5 + 0.002 * z * z,
        z,
        4.86,
        0.075,
        0.075,
        iron,
        PI / 2,
        cube,
        false,
        Math.atan(0.004 * z),
      );
      add(
        x + 4,
        8 + 0.002 * z * z,
        z,
        0.085,
        1,
        1.1,
        j % 2 ? "#c03221" : amber,
      );
    }
  }
}

// Three instanced parts per drum, animated on the simulation clock without per-frame allocations.
export function drumField(scene) {
  const field = new T.Group(),
    obj = new T.Object3D();
  scene.add(field);
  const parts = [0xca471e, 0xffcb45, 0x403332].map((color, i) => {
    const m = new T.InstancedMesh(
      pipe,
      new T.MeshStandardMaterial({ color, metalness: 0.42, roughness: 0.53 }),
      drums.length * (i === 0 ? 1 : 2),
    );
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    field.add(m);
    return m;
  });
  return (g, reduce) => {
    field.visible = !!g && !g.race;
    if (!field.visible) return;
    let n = 0;
    for (let i = 0; i < drums.length; i++) {
      const { x, z } = drums[i],
        t = g.broken?.[i];
      const a = t === undefined ? 0 : Math.max(0, g.t - t);
      if (t !== undefined && (a >= 0.84 || reduce)) continue;
      obj.position.set(
        x + a * 5 * cos(i),
        0.65 + a * (8 - 10 * a),
        z + a * 5 * sin(i),
      );
      obj.rotation.set(6 * a, 0, 9 * a);
      obj.scale.set(0.91, 1.29, 0.91);
      obj.updateMatrix();
      parts[0].setMatrixAt(n, obj.matrix);
      for (const k of [1, 2])
        for (const s of [-1, 1]) {
          const dy = s * (k === 1 ? 0.32 : 0.61);
          obj.translateY(dy);
          obj.scale.set(0.935, k === 1 ? 0.14 : 0.055, 0.935);
          obj.updateMatrix();
          parts[k].setMatrixAt(n * 2 + (s === 1 ? 1 : 0), obj.matrix);
          obj.translateY(-dy);
        }
      n++;
    }
    parts.forEach((m, i) => {
      m.count = n * (i ? 2 : 1);
      m.instanceMatrix.needsUpdate = true;
    });
  };
}
// Landmarks tied to the actual prefab roof height. All ground supports
// stay inside the collision boxes used by both simulations.
export function skyline(add, cube, x, z, y) {
  const at = (
    dx,
    dy,
    dz,
    w,
    h,
    d,
    col,
    lit = false,
    geo = cube,
    a = 0,
    tilt = 0,
  ) => add(x + dx, y + dy, z + dz, w, h, d, col, a, geo, lit, tilt);
  const teal = "#23e2d0",
    orange = "#ff5927";
  if (x < 0 && z < 0) {
    // Cooling plant with connected reservoirs.
    for (const s of [-1, 1]) {
      at(4.5 * s, 4, 0, 7, 8, 7, "#59737c", false, tank);
      for (let i = 0; i < 4; i++)
        at(
          4.5 * s,
          1 + i * 2.2,
          0,
          7.26,
          0.25,
          7.26,
          i === 3 ? teal : iron,
          i === 3,
          pipe,
        );
      at(4.5 * s, 9.5, 0, 1, 3, 1, alloy, false, pipe);
    }
    at(0, 11, 0, 10, 0.86, 0.86, alloy);
  } else if (x > 0 && z < 0) {
    // Radio towers and illuminated antenna arrays.
    const high = 12 + (Math.abs(x - z) % 13);
    for (const s of [-1, 1]) {
      at(s * 2, high / 2, 0, 0.48, high, 0.52, iron);
      for (let k = 0; k < 4; k++)
        at(s * 2, high - 1 - k * 2, 0, 0.63, 0.67, 0.66, orange, true);
    }
    for (let k = 0; k < 5; k++)
      at(
        0,
        ((k + 0.5) * high) / 5,
        0,
        Math.hypot(4, high / 5),
        0.28,
        0.35,
        alloy,
        false,
        cube,
        0,
        (k % 2 ? -1 : 1) * Math.atan(high / 20),
      );
    at(0, high + 1, 0, 0.32, 5, 0.32, iron);
    at(0, high + 3.6, 0, 0.68, 0.7, 0.68, orange, true);
    at(-5, 1.1, 4, 7, 2, 4, iron);
    for (let k = 0; k < 5; k++)
      at(-5, 2.18, 2.5 + k * 0.7, 6, 0.16, 0.32, alloy);
  } else if (x > 0) {
    // Solar farm with angled glass and aluminium rails.
    for (const s of [-1, 1]) {
      at(s * 5, 1, 0, 0.64, 2, 13, iron);
      for (let j = -2; j <= 2; j++) {
        at(s * 5, 2.1, j * 3.5, 8, 0.23, 3.3, "#24445c", false, cube, 0, 0.29);
        at(
          s * 5,
          2.23,
          j * 3.5 + 1.61,
          8,
          0.18,
          0.09,
          alloy,
          false,
          cube,
          0,
          0.29,
        );
        at(s * 5, 2.23, j * 3.5, 0.1, 0.15, 3.3, teal, true);
      }
    }
  } else {
    // Shipping yard and stacked cargo.
    for (let j = 0; j < 3; j++) {
      const dx = (j - 1) * 5,
        h = j === 1 ? 7 : 3.5;
      at(dx, h / 2, 0, 4.6, h, 13, j === 1 ? "#2a737b" : rust);
      for (let i = -4; i <= 4; i++)
        at(dx + 2.32, h / 2, i * 1.42, 0.18, h, 0.19, iron);
      for (const s of [-1, 1])
        at(dx, h, s * 6.48, 4.6, 0.17, 0.14, amber, true);
    }
  }
  for (const s of [-1, 1]) {
    at(0, 0.56, s * 10.6, 21.45, 0.1, 0.12, iron);
    at(s * 10.6, 0.56, 0, 0.12, 0.1, 21.45, iron);
    at(s * 10.6, 0.38, s * 10.6, 0.21, 0.87, 0.21, alloy);
    at(s * 10.6, 0.88, s * 10.6, 0.3, 0.29, 0.3, x < 0 ? teal : orange, true);
  }
}
