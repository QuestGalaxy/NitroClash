import { point, length } from "./sim.js";

// Use the same instanced boxes in WebGL and in the Unity stage bake.
export function roadside(add, cube, race) {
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
          detail(d + i - 4.5, l, y + 0.56 + h / 2, 0.57, h, 0.39, tint);
          detail(d + i - 4.5, l, y + 0.69 + h, 0.31, 0.31, 0.33, "#241a28");
        }
      }
    }
    // Foundry crossing. Bright pipe collars mark the approach to each overhead span.
    for (const d of [368, 395, 784]) {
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
