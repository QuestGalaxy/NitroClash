import { point, length, jump as port, ridge } from "./sim.js";

// Use the same instanced boxes in WebGL and in the Unity stage bake.
export function roadside(add, cube, race, rock) {
  if (race) {
    // Outside kerbs follow the actual bend. Leave the inner shoulder open on straights.
    function detail(
      d,
      lane,
      y,
      w,
      height,
      depth,
      color,
      lit = false,
      tilt = 0,
    ) {
      const { x, z, h } = point(d, lane);
      add(x, y, z, w, height, depth, color, h, cube, lit, tilt);
    }
    // Port-side jump. Follow the centre line in short sections so the lip
    // stays aligned with the physics even on the curved approach.
    for (const jump of [port, ridge]) {
      const slope = jump.rise / jump.span;
      for (let k = 0; k < jump.span; k++) {
        const d = jump.start + k + 0.5,
          y = slope * (k + 0.5);
        detail(
          d,
          jump.lane,
          y - 0.1,
          1.07,
          0.2,
          2 * jump.halfWidth,
          "#273343",
          false,
          Math.atan(slope),
        );
        for (const side of [-1, 1]) {
          detail(
            d,
            jump.lane + side * 2.86,
            y + 0.022,
            1.06,
            0.04,
            0.22,
            "#35faff",
            true,
            Math.atan(slope),
          );
          detail(d, jump.lane + side * 2.88, y * 0.5, 1.03, y, 0.13, "#302739");
        }
      }
      for (const offset of [-12, -8, -4, 2, 5, 8])
        for (let i = 0; i < 10; i++)
          for (const side of [-1, 1]) {
            const s = offset - i * 0.12;
            detail(
              jump.start + s,
              jump.lane + side * i * 0.19,
              Math.max(0, s * slope) + 0.046,
              0.57,
              0.035,
              0.24,
              "#76faff",
              true,
              offset > 0 ? Math.atan(slope) : 0,
            );
          }
    }
    // Riveted launch gantries frame the high line and keep the bypass open.
    for (let d = 704; d <= 764; d += 15) {
      for (const side of [-1, 1]) {
        detail(d, side * 10.7, 6, 0.82, 12, 1.1, "#382937");
        for (const y of [3, 6, 9])
          detail(d, side * 10.7, y, 0.94, 0.48, 1.24, "#ffad29", true);
        detail(d, side * 6, 11.2, 0.68, 0.16, 6, "#ffc752", true);
      }
      detail(d, 0, 12, 0.96, 1.15, 23, "#362834");
      detail(d, 0, 12.6, 0.8, 0.18, 23, "#aa5732");
    }
    for (const side of [-1, 1]) {
      detail(752, side * 6, 15.6, 1.1, 8.4, 8.4, "#221c2b");
      detail(751.24, side * 6, 15.6, 0.56, 1.44, 1.44, "#d87436");
      detail(750.89, side * 6, 15.6, 0.2, 0.62, 0.62, "#ff9e19", true);
      for (const edge of [-1, 1]) {
        detail(751.6, side * 6 + edge * 4.25, 15.6, 1.1, 8.8, 0.48, "#725255");
        detail(751.6, side * 6, 15.6 + edge * 4.25, 1.1, 0.48, 8.8, "#725255");
      }
    }
    // Closed ribbed service duct with recessed amber lamps and cool service rails.
    for (let d = 151; d < 204; d += 4)
      for (const side of [-1, 1]) {
        const edge = side * 11.42;
        for (const y of [2.2, 2.52, 7.4, 9.1])
          detail(d, edge, y, 4.64, 0.18, 0.24, "#99867a");
        detail(d, edge, 2.35, 4.54, 0.08, 0.32, "#53def5", true);
        detail(d, edge, 5.1, 0.45, 9.9, 0.53, "#443749");
        detail(d, side * 8.7, 10.96, 4.6, 0.35, 1.26, "#564450");
        for (let i = 0; i < 6; i++)
          detail(
            d,
            side * (11.22 - 0.43 * i),
            7.85 + 0.51 * i,
            0.47,
            0.81,
            0.72,
            "#604c49",
          );
        detail(d, side * 8.7, 10.72, 2, 0.09, 0.54, "#ffda8a", true);
      }
    // Roadside cut, with offset strata instead of uniform vertical cylinders.
    for (let d = 68; d < 142; d += 9)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const n = Math.sin(d * 0.38 + i * 12 + side);
          const p = point(d + n, side * (20 + i * 0.8 + n));
          add(
            p.x,
            i * 3.1 + n,
            p.z,
            8 + n,
            3 + n * 0.8,
            5 + n,
            ["#452e36", "#56383a", "#865046", "#64343a", "#995140", "#cc7650"][
              i
            ],
            p.h + n * 0.19,
            rock,
            false,
            n * 0.17,
          );
        }
      }
    for (let i = 0; i < 600; i++) {
      const d = (i * length) / 600,
        turn = Math.sin(point(d + 15).h - point(d - 5).h);
      if (Math.abs(turn) < 0.143) continue;
      for (const side of [-1, 1])
        detail(
          d,
          side * 10.05,
          0.034,
          2.13,
          0.09,
          1.34,
          i % 2 ? "#f64922" : "#ffdba1",
        );
      if (i % 4 === 0)
        detail(
          d,
          -Math.sign(turn) * 10.39,
          0.104,
          1.43,
          0.056,
          0.17,
          "#fff0aa",
          true,
        );
    }
    // Starting boxes and pit grandstands
    for (let i = 0; i < 8; i++) {
      const d = 7 * (i - 1),
        lane = ((i % 3) - 1) * 5;
      detail(d + 2.75, lane, 0.018, 0.16, 0.026, 3.65, "#fff1ce");
      for (const side of [-1, 1])
        detail(
          d + 2.1,
          lane + side * 1.75,
          0.018,
          1.25,
          0.026,
          0.14,
          "#fff1ce",
        );
    }
    for (let d = -25; d <= 65; d += 10) {
      const side = -1;
      detail(d, -18, 8.9, 10.1, 0.53, 12, "#271f32");
      detail(
        d,
        -12,
        8.8,
        9.97,
        0.28,
        0.33,
        d % 20 === 5 ? "#ff6813" : "#ffdf96",
        true,
      );
      detail(d, -21, 4.5, 0.65, 9, 0.67, "#564357");
      for (let row = 0; row < 4; row++) {
        const l = side * (14.5 + row * 1.74),
          y = 2.3 + row * 0.98;
        detail(d, l, y, 10.2, 1.14, 1.85, "#443543");
        for (let i = 0; i < 10; i++) {
          const tint = ["#f78634", "#41293f", "#ffb823", "#368994", "#171322"][
            (i * 7 + row * 3 + d + 25) % 5
          ];
          const h = 0.79 + 0.21 * Math.sin(i * 11 + d * 5 + row * 3);
          detail(d + i - 4.5, l, y + 0.56 + h / 2, 0.42, h, 0.29, tint);
          detail(d + i - 4.5, l, y + 0.69 + h, 0.245, 0.265, 0.245, "#241a28");
        }
      }
    }
    for (let d = -25; d < 65; d += 5) {
      detail(d, -12.54, 5.35, 0.09, 7, 0.11, "#746567");
      for (const y of [2.38, 2.68, 7.98])
        detail(d, -12.54, y, 5.18, 0.066, 0.087, "#ae9482");
      detail(d, -13.3, 8.36, 3.36, 0.18, 0.38, "#fff4d2", true);
      detail(d, -13, 7.61, 3.9, 0.19, 0.21, "#86706a", false, 0.48);
    }
    // Foundry crossing. Bright pipe collars mark the approach to each overhead span.
    for (const d of [368, 395, 887]) {
      for (const side of [-1, 1]) {
        detail(d, side * 12.7, 5, 2, 10, 1.65, "#392c37");
        for (let i = 0; i < 4; i++)
          detail(d, side * 12.7, 2 + i * 2, 2.1, 0.27, 1.78, "#fb7929", true);
      }
      for (const y of [6.5, 9.5]) detail(d, 0, y, 2, 0.4, 27, "#211f2f");
      detail(d, 0, 8, 1.1, 1.14, 29, "#a24a29");
      for (let i = -12; i <= 12; i += 3) {
        detail(d, i, 8, 1.36, 1.44, 0.26, "#ff8f32", true);
        detail(d - 1, i, 8, 0.21, 3, 0.19, "#37293a");
        detail(d, i, 6.26, 1, 0.16, 1.54, "#ffdc94", true);
      }
    }

    for (let d = 6; d < length; d += 24) {
      if (d > 140 && d < 216) continue;
      for (const side of [-1, 1]) {
        const { x, z, h } = point(d, side * 11.7);
        const beam = (y, w, height, depth, col, glow = false, tilt = 0) =>
          add(x, y, z, w, height, depth, col, h, cube, glow, tilt);
        beam(1.13, 0.64, 2.26, 0.68, "#342535");
        beam(3.1, 0.27, 2.6, 0.34, "#171829");
        beam(3.28, 0.32, 1.96, 0.38, "#ff5510", true);
        beam(4.37, 0.56, 0.19, 0.59, "#fff5b4", true);
        for (let j = 0; j < 3; j++)
          beam(0.71 + j * 0.45, 0.71, 0.18, 0.71, "#ffad15", true, -0.22);
        if (d % 72 === 6) {
          beam(5.6, 0.17, 3.2, 0.18, "#171925");
          for (let j = 0; j < 3; j++) {
            const p = point(d + 1.6 - j * 0.27, side * 11.7);
            add(
              p.x,
              6.91 - j * 0.51,
              p.z,
              3.1 - j * 0.54,
              0.53,
              0.09,
              j === 1 ? "#ffab12" : "#ed3631",
              h,
              cube,
              true,
              -0.06,
            );
          }
        }
      }
    }
    return;
  }
  // Sun screens sit inside existing solid blocks.
  for (let x = -150; x <= 150; x += 50)
    for (const z of [-50, 50])
      if (x) {
        for (const side of [-1, 1]) {
          for (let i = 0; i < 9; i++)
            add(
              x - 8 + i * 2,
              3.6,
              z + side * 10.85,
              2.01,
              0.18,
              1.35,
              i % 2 ? "#e4cea7" : "#ac3e24",
            );
          for (const dx of [-8, 8])
            add(x + dx, 1.8, z + side * 10.85, 0.09, 3.6, 0.09, "#574139");
        }
      }
  // Sagging distribution lines. Keep the pole bases inside the building footprints.
  for (const side of [-1, 1]) {
    const z = side * 14;
    for (let x = -175; x <= 175; x += 50) {
      add(x, 5, z, 0.28, 10, 0.28, "#513934");
      add(x, 9, z, 0.24, 0.21, 4, "#282335");
      add(x, 7.93, z - side * 2, 0.14, 0.15, 4, "#393440");
      add(x, 7.75, z - side * 4, 1, 0.19, 0.52, "#ffefaa", 0, cube, true);
      for (let k = -1; k <= 1; k++) {
        const line = z + 1.6 * k;
        add(x, 9.24, line, 0.21, 0.44, 0.21, "#47506a");
        if (x === 175) continue;
        const y = (t) => 9.43 - (6.9 + k) * t * (1 - t);
        for (let j = 0; j < 8; j++) {
          const a = y(j / 8),
            b = y((j + 1) / 8);
          add(
            x + (j + 0.5) * 6.25,
            (a + b) / 2,
            line,
            Math.hypot(6.25, b - a) + 0.02,
            0.055,
            0.055,
            "#251e2c",
            0,
            cube,
            false,
            Math.atan2(b - a, 6.25),
          );
        }
      }
    }
  }
  // Red and ivory water towers on the outer skyline.
  for (const x of [-195, 195])
    for (const z of [-135, 75, 155]) {
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          add(x + i * 3, 10, z + j * 3, 0.37, 20, 0.37, "#422d35");
          add(
            x,
            10,
            z + i * 3,
            20.9,
            0.31,
            0.29,
            "#4a3037",
            0,
            cube,
            false,
            j * 1.27,
          );
        }
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        for (let k = 0; k < 3; k++)
          add(
            x + 4.6 * Math.sin(a),
            20 + k * 2,
            z - 4.6 * Math.cos(a),
            1.87,
            2.03,
            0.33,
            k === 1 ? "#f5daa5" : "#a13c34",
            a,
          );
      }
      add(x, 23, z, 0.23, 7, 0.23, "#342738");
      add(x, 26.6, z, 0.53, 0.52, 0.53, "#ff4431", 0, cube, true);
    }
}
