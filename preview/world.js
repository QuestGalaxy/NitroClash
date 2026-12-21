import { speedLens } from "./lens.js";
import { chaseCamera, occludes } from "./chase.js";
import { weather, pavement } from "./surfaces.js";
import { skyline } from "./district.js";
import { roadside } from "./scenery.js";
import { drumField, district } from "./district.js";
import {
  finish,
  rig,
  tireFx,
  combatFX,
  wreckage,
  qualityWindow,
} from "./dynamics.js";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  gates,
  laps,
  point,
  buildings,
  ramps,
  length,
  angle,
  clamp,
} from "./sim.js";
const { sin, cos, PI } = Math;
const vec = (...v) => new T.Vector3(...v);
const cube = new T.BoxGeometry(),
  stone = new T.DodecahedronGeometry(1),
  ball = new T.IcosahedronGeometry(1, 1);
function texture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
const glow = texture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
  g.addColorStop(0, "white");
  g.addColorStop(0.24, "#ffffff80");
  g.addColorStop(1, "#ffffff00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
function flare(parent, x, y, z, color, sz) {
  const f = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  f.position.set(x, y, z);
  f.scale.setScalar(sz);
  parent.add(f);
  return f;
}
function asphalt(sand) {
  return texture(768, 768, (ctx, w, h) => {
    ctx.fillStyle = sand ? "#b0714d" : "#514958";
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 48000; j++) {
      ctx.fillStyle = Math.random() < 0.5 ? "#ffeac727" : "#0c041c38";
      ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 4, 2);
    }
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = "#140b2016";
      ctx.fillRect(0, Math.random() * h, w, Math.random() * 6);
    }
    if (sand) return;
    ctx.clearRect(0, 0, w, h);
    for (let i of [13, 741]) {
      ctx.fillStyle = "#ffb42e";
      ctx.fillRect(0, i, w, 12);
    }
    ctx.fillStyle = "#fff1dd";
    for (let y of [254, 509])
      for (let x of [0, 384]) ctx.fillRect(x, y, 153, 7);
    for (let i = 0; i < 95; i++) {
      const y = Math.random() * h;
      ctx.fillStyle = "#180f2040";
      ctx.fillRect(Math.random() * w, y, Math.random() * 84, Math.random() * 2);
    }
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 100);
      for (let j = 0; j <= 24; j++)
        ctx.lineTo(
          j * 32,
          i * 100 + Math.random() * 10 + 40 * sin(j * 0.14 + i),
        );
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#10091970";
      ctx.stroke();
    }
  });
}
const contact = texture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
  g.addColorStop(0, "#000");
  g.addColorStop(0.53, "#000e");
  g.addColorStop(0.84, "#0005");
  g.addColorStop(1, "#0000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
export function landscape(race, assets, spatial = false) {
  const { cliff, road: tar, magma, facade } = assets;
  const block = new T.BoxGeometry();
  const root = new T.Group();
  let seed = 106;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const batches = new Map();
  function add(
    x,
    y,
    z,
    w,
    h,
    d,
    color,
    yaw = 0,
    geo = cube,
    lit = false,
    tilt = 0,
  ) {
    // Small props are culled in spatial groups. Leave long-span geometry
    // and the offline Unity export grouped by material alone.
    const cell =
      spatial && geo === cube && Math.max(w, h, d) < 35
        ? "/" + Math.floor(x / 88) + "/" + Math.floor(z / 88)
        : "";
    const key = geo.uuid + lit + cell;
    if (!batches.has(key)) batches.set(key, { geo, lit, instances: [] });
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(0, -yaw, tilt, "YXZ"),
    );
    batches
      .get(key)
      .instances.push([
        new T.Matrix4().compose(vec(x, y, z), q, vec(w, h, d)),
        new T.Color(color),
      ]);
  }
  function rock(x, z, r, h) {
    for (let k = 0; k < 4; k++)
      add(
        x + r * (rand() - 0.5),
        h * 0.17 * k - 3,
        z + r * (rand() - 0.5),
        r * (1 - 0.12 * k),
        h * (0.61 - k * 0.08),
        r * (1 - 0.12 * k),
        race
          ? ["#8e8098", "#b29a9f", "#c6aea8", "#eac2b9"][k]
          : ["#ab6447", "#af5a39", "#c57242", "#de8b58"][k],
        rand() * 2,
        stone,
        false,
        rand() * 0.36,
      );
  }
  if (race) {
    const road = new T.BufferGeometry(),
      pos = [],
      uv = [],
      ix = [];
    const n = 608;
    for (let i = 0; i <= n; i++) {
      const d = (length * i) / n,
        p = point(d);
      for (const s of [-1, 1]) {
        const edge = point(d, s * 11);
        pos.push(edge.x, 0, edge.z);
        uv.push((i * 56) / n, s < 0 ? 0 : 1);
        const f = (x, y, width, height, depth, col, lit = false, tilt = 0) =>
          add(
            edge.x + x * cos(p.h),
            y,
            edge.z + x * sin(p.h),
            width,
            height,
            depth,
            col,
            p.h,
            cube,
            lit,
            tilt,
          );
        f(0, 0.61, 2.22, 1.36, 0.44, i % 6 < 3 ? "#403243" : "#262531");
        f(0, 0.27, 2.15, 0.12, 0.5, "#151926");
        f(0.96, 0.75, 0.12, 1.44, 0.59, "#453a44");
        f(0, 1.22, 2.2, 0.13, 0.55, "#ae8974");
        if (i % 3 === 0) f(0, 0.95, 0.96, 0.16, 0.59, "#ff8821", true);
        if (i % 12 === 0) {
          f(0, 2, 0.18, 2.6, 0.17, "#392337");
          f(0, 3.29, 2.88, 1.56, 0.14, "#271d30");
          for (const x of [-0.84, 0, 0.84])
            for (const t of [-1, 1])
              f(
                x,
                3.29 + t * 0.29,
                0.21,
                0.83,
                0.21,
                "#ffbb22",
                true,
                t * 0.65,
              );
        }
        if (i % 9 === 0 && rand() > 0.16) {
          const r = point(d, s * (33 + rand() * 26));
          rock(r.x, r.z, 9 + rand() * 7, 8 + rand() * 35);
          if (i % 27 === 0) {
            const l = point(d, s * 24);
            rock(l.x, l.z, 6, 19);
            const fall = mesh(
              root,
              new T.BoxGeometry(6, 21, 4),
              new T.MeshBasicMaterial({ map: magma }),
              l.x,
              5,
              l.z,
            );
            fall.rotation.y = -p.h;
            flare(root, l.x, 7, l.z, "#ff4a05", 19);
          }
        }
      }
      if (i < n) {
        let j = i * 2;
        ix.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
      }
    }
    road.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    road.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    road.setIndex(ix);
    road.computeVertexNormals();
    tar.repeat.set(1, 1);
    const surface = mesh(
      root,
      road,
      new T.MeshStandardMaterial({
        map: tar,
        roughness: 0.58,

        bumpMap: tar,
        bumpScale: 0.07,
        color: 0x777e98,
      }),
    );
    if (spatial) pavement(surface.material, length);
    const markings = asphalt(false);
    const stripes = mesh(
      root,
      road,
      new T.MeshBasicMaterial({
        map: markings,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    );
    stripes.position.y = 0.018;
    const lava = magma.clone();
    lava.needsUpdate = true;
    lava.repeat.set(30, 30);
    mesh(
      root,
      new T.PlaneGeometry(1150, 1150),
      new T.MeshBasicMaterial({ map: lava }),
      0,
      -4,
      135,
    ).rotation.x = -PI / 2;
    for (let i = 0; i < 22; i++)
      for (let j = 0; j < 3; j++)
        add(
          j,
          0.018,
          i - 10.5,
          1,
          0.025,
          1,
          (i + j) % 2 ? "#e9e3da" : "#171724",
        );
    // Sculptural gate over the course at the start and in the valley.
    for (let dist of [0, 150, 612, 945]) {
      const p = point(dist);
      const at = (l, y, w, h, d, c, geo = cube, lit = false, front = 0) => {
        add(
          p.x - l * sin(p.h) - front * cos(p.h),
          y,
          p.z + l * cos(p.h) - front * sin(p.h),
          d,
          h,
          w,
          c,
          p.h,
          geo,
          lit,
        );
      };
      for (const s of [-1, 1]) {
        at(s * 12, 6, 2.5, 18, 4, "#292232");
        at(s * 11.4, 5, 0.48, 10, 4.26, "#ff711b", cube, true);
        // Keep the full drivable width clear of the gate foundations.
        at(s * 12.55, 2, 3.45, 5, 5, "#39303d");
        for (let band = 0; band < 3; band++) {
          at(s * 12.55, 1.45 + band * 0.98, 3.56, 0.48, 5.1, "#191922");
          at(
            s * 12.55,
            1.52 + band * 0.98,
            3.61,
            0.12,
            5.18,
            "#ff9329",
            cube,
            true,
          );
        }
        at(s * 11.16, 3.12, 0.38, 3.68, 0.16, "#ffeeb4", cube, true, 2.66);
      }
      at(0, 10, 26, 2, 4, "#372a31");
      at(0, 9.3, 22, 0.3, 4.22, "#ffbf31", cube, true);
      const sign = mesh(
        root,
        new T.PlaneGeometry(23, 15.33),
        new T.MeshBasicMaterial({
          map: assets.gate,
          alphaTest: 0.42,
          side: T.DoubleSide,
        }),
        p.x - 2.32 * cos(p.h),
        16.73,
        p.z - 2.32 * sin(p.h),
      );
      sign.rotation.y = -PI / 2 - p.h;
      for (const s of [-1, 1]) {
        for (let k = 0; k < 7; k++)
          at(12.4 * s, 1.6 + k * 2.2, 3.2, 0.23, 4.6, "#887466");
        for (let k = 0; k < 5; k++)
          at((2 + k * 2) * s, 8.84, 1.25, 0.18, 4, "#ff7916", cube, true);
        at(12.4 * s, 13, 1.9, 18, 2.7, "#21222a");
        at(12.4 * s, 22, 1.92, 0.53, 2.77, "#ff3916", cube, true);
        const t = point(dist - 3, s * 4);
        flare(root, t.x, 17, t.z, "#ff5500", 6);
      }
      if (dist === 150) {
        for (let k = 0; k < 14; k++) {
          const q = point(dist + k * 4);
          add(q.x, 11.8, q.z, 5, 1, 28, "#221c29", q.h);
          for (const s of [-1, 1]) {
            const q2 = point(dist + k * 4, s * 12.7);
            add(q2.x, 5.8, q2.z, 5.3, 12, 2.1, "#352a32", q.h);
            add(q2.x, 5.8, q2.z, 0.45, 12, 2.55, "#ff730e", q.h, cube, true);
            const q3 = point(dist + k * 4, s * 5);
            add(q3.x, 11.18, q3.z, 3, 0.3, 0.53, "#ffc347", q.h, cube, true);
          }
        }
      }
    }
  } else {
    const sand = asphalt(true);
    sand.repeat.set(33, 33);
    mesh(
      root,
      new T.PlaneGeometry(900, 900),
      new T.MeshLambertMaterial({ map: sand }),
      0,
      -0.04,
      0,
    ).rotation.x = -PI / 2;
    const road = tar.clone();
    road.needsUpdate = true;
    road.repeat.set(16, 1);
    const lines = asphalt(false);
    lines.repeat.set(16, 1);
    for (let i = -3; i <= 3; i++)
      for (const dir of [0, 1]) {
        const plane = mesh(
          root,
          new T.PlaneGeometry(367, 21),
          new T.MeshStandardMaterial({
            map: road,
            color: 0xcfcad2,
            roughness: 0.79,
            bumpMap: road,
            bumpScale: 0.08,
          }),
          dir ? i * 50 : 0,
          dir * 0.012,
          dir ? 0 : i * 50,
        );
        const stripe = mesh(
          root,
          plane.geometry,
          new T.MeshBasicMaterial({
            map: lines,
            transparent: true,
            opacity: 0.7,
            depthWrite: false,
          }),
          plane.position.x,
          plane.position.y + 0.006,
          plane.position.z,
        );
        stripe.rotation.order = "YXZ";
        stripe.rotation.y = (dir * PI) / 2;
        stripe.rotation.x = -PI / 2;
        plane.rotation.order = "YXZ";
        plane.rotation.y = (dir * PI) / 2;
        plane.rotation.x = -PI / 2;
      }
    for (let i = 0; i < 4; i++) {
      const h = (i * PI) / 2;
      for (let j = -9; j <= 9; j++) {
        const x = 185 * cos(h) - 20 * j * sin(h),
          z = 185 * sin(h) + 20 * j * cos(h);
        add(x, 1, z, 2, 2, 20, "#7d4336", h);
        add(x, 2, z, 2.2, 0.19, 20, "#ffbe16", h, cube, true);
        rock(x + cos(h) * 25, z + sin(h) * 25, 16, 10 + 45 * rand());
      }
    }
    for (const { x, z } of ramps) {
      add(x, 1, z, 12, 0.26, 8, "#3c3744", 0, cube, false, 0.19);
      for (const k of [-1, 1]) {
        add(
          x,
          1.18,
          z + k * 3.9,
          12,
          0.24,
          0.18,
          "#ffbe00",
          0,
          cube,
          true,
          0.19,
        );
        for (let i = 0; i < 3; i++)
          add(
            x - 3 + 3 * i,
            0.69 + i * 0.57,
            z + k * 1.45,
            0.64,
            0.12,
            3.45,
            "#1cf2ff",
            k * 0.5,
            cube,
            true,
            0.16,
          );
      }
    }
    for (let x = -125; x <= 125; x += 50)
      for (let z = -125; z <= 125; z += 50) {
        if (Math.abs(x + z) % 100 === 0) {
          const h = 7 + rand() * 5;
          add(x, h / 2, z, 0.44, h, 0.44, "#673327", 0, cube, false, 0.08);
          for (let i = 0; i < 12; i++) {
            const a = i * 2.4,
              spread = 3.85 + rand() * 1.7,
              height = 1 + rand() * 2.3;
            for (let j = 0; j < 7; j++) {
              const u = (j + 0.5) / 7,
                reach = u * spread;
              const slope = Math.atan((height - u * 5.1) / spread);
              add(
                x + cos(a) * reach - 0.32,
                h + height * u - 2.55 * u * u,
                z + sin(a) * reach,
                spread * 0.184,
                0.09,
                0.18 + Math.sin(PI * u) * 0.72,
                i % 2 ? "#527235" : "#344c29",
                a,
                cube,
                false,
                slope,
              );
            }
          }
        } else {
          add(x, 4, z, 0.22, 8, 0.22, "#572c2b");
          add(x, 8, z, 4, 0.22, 0.35, "#492535");
          add(x + 1.55, 7.82, z, 1.3, 0.18, 0.44, "#ffda62", 0, cube, true);
        }
      }
    const signTex = texture(512, 128, (c, w, h) => {
      c.fillStyle = "#94172c";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#ffbd42";
      c.lineWidth = 10;
      c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = "#ffe2a3";
      c.font = "900 94px sans-serif";
      c.textAlign = "center";
      c.fillText("M O T E L", 256, 97);
    });
    const motelMat = new T.MeshBasicMaterial({ map: signTex });
    for (const { x, z } of buildings) {
      const floors = 2 + Math.floor(rand() * 4);
      add(
        x,
        floors * 2,
        z,
        21,
        4 * floors,
        21,
        rand() > 0.5 ? "#ffc8ba" : "#bbc4dd",
        0,
        block,
      );
      skyline(add, cube, x, z, floors * 4);
      add(x, floors * 4, z, 22, 0.5, 22, "#483136");
      for (let f = 1; f < 3; f++)
        add(x, (4 * floors * f) / 3, z, 22, 0.25, 22, "#564647");
      if (Math.abs(x) === 50 && Math.abs(z) === 50) {
        for (const side of [-1, 1]) {
          const label = mesh(
            root,
            new T.PlaneGeometry(14, 3.5),
            motelMat,
            x + side * 11.1,
            floors * 4 - 1.6,
            z,
          );
          label.rotation.y = (side * PI) / 2;
        }
      }
      for (const k of [-1, 1])
        for (const l of [-1, 1]) {
          add(
            x + k * 10.4,
            floors * 2,
            z + l * 10.4,
            0.61,
            4 * floors,
            0.61,
            "#654034",
          );
        }
      const shade = mesh(
        root,
        new T.PlaneGeometry(37, 37),
        new T.MeshBasicMaterial({
          map: contact,
          opacity: 0.5,
          transparent: true,
          depthWrite: false,
        }),
        x + 2,
        0.033,
        z + 1,
      );
      shade.rotation.x = -PI / 2;
      add(x, 4 * floors + 1, z, 7, 2, 7, "#84685b");
      add(x, 4 * floors + 4, z, 0.25, 8, 0.25, "#292434");
      add(x, 4 * floors + 7, z, 5, 2, 0.15, "#d42957");
    }
  }
  district(root, add, cube, texture, race);
  roadside(add, cube, race, stone);
  for (const { instances, lit, geo } of batches.values()) {
    const m = new T.InstancedMesh(
      geo,
      lit
        ? new T.MeshBasicMaterial()
        : new T.MeshLambertMaterial({
            map: geo === stone ? cliff : geo === block ? facade : null,
          }),
      instances.length,
    );
    instances.forEach(([matrix, color], i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, color);
    });
    if (spatial && !lit && !m.material.map) weather(m.material, cliff);
    if (spatial) m.computeBoundingSphere();
    m.receiveShadow = m.castShadow = !lit;
    root.add(m);
  }
  root.traverse((o) => {
    if (o.isMesh && o.material.isMeshStandardMaterial) o.receiveShadow = true;
  });
  return root;
}
export async function world(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      matchMedia("(pointer:coarse)").matches ? 1.4 : 1.75,
    ),
  );
  const lens = speedLens(renderer);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(50, 2, 0.1, 1300);
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = pm.fromScene(room, 0.04).texture;
  room.dispose();
  pm.dispose();
  scene.environmentIntensity = 0.59;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 0.93;
  const light = new T.DirectionalLight(0xffe2b6, 2.55);
  light.position.set(6, 8, 4);
  scene.add(light, light.target);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -28,
    right: 28,
    bottom: -28,
    top: 28,
    near: 1,
    far: 150,
  });
  light.shadow.normalBias = 0.037;
  light.shadow.bias = -0.00023;
  const rim = new T.DirectionalLight(0xff8440, 2.1);
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  scene.add(new T.HemisphereLight(0xffe8ff, 0x844141, 0.82));
  const loader = new GLTFLoader(),
    textures = new T.TextureLoader();
  const loaded = await Promise.all(
    [
      ...(matchMedia("(pointer:coarse)").matches ? [] : ["Havoc"]),
      "Havoc1",
      "Havoc2",
    ]
      .map((name) => loader.loadAsync("/" + name + ".glb"))
      .concat(textures.loadAsync("/dusk.png")),
  );
  const [middle, low, skyTex] = loaded.slice(-3),
    hero = loaded[0];
  skyTex.colorSpace = T.SRGBColorSpace;
  skyTex.wrapS = T.RepeatWrapping;
  skyTex.repeat.x = 2;
  const sky = mesh(
    scene,
    new T.CylinderGeometry(560, 560, 720, 80, 1, true),
    new T.MeshBasicMaterial({
      map: skyTex,
      toneMapped: false,
      side: T.BackSide,
      fog: false,
    }),
  );
  sky.rotation.y = 0.94;
  const panorama = { value: skyTex };
  const assets = {};
  await Promise.all(
    ["road", "cliff", "facade", "magma", "gate", "noon"].map(async (key) => {
      const t = await textures.loadAsync("/" + key + ".png");
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      assets[key] = t;
    }),
  );
  assets.noon.repeat.x = 2;
  const landscapes = [
    landscape(true, assets, true),
    landscape(false, assets, true),
  ];
  scene.add(...landscapes);

  for (const level of landscapes)
    level.traverse((o) => {
      if (
        o.isMesh &&
        (o.material.isMeshLambertMaterial || o.material.isMeshStandardMaterial)
      )
        o.receiveShadow = true;
    });
  const barrels = drumField(scene);
  // Layer small irregular lobes once instead of evaluating noise per fragment.
  const flame = texture(128, 128, (ctx) => {
    let seed = 821;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) {
      const a = i * 2.4,
        r = rand() * 47,
        x = 64 + cos(a) * r,
        y = 64 + sin(a) * r,
        size = 4 + rand() * 13;
      const g = ctx.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, "#ffffffbc");
      g.addColorStop(0.48, "#ffd4a372");
      g.addColorStop(1, "#ff700000");
      ctx.fillStyle = g;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }
  });
  const combat = combatFX(scene, flame);
  const tire = tireFx(scene, glow);
  const debris = wreckage(scene);
  const tunnelTint = new T.Color(0xfe6123);
  const maxRatio = renderer.getPixelRatio(),
    adjust = qualityWindow(maxRatio);
  const mobile = matchMedia("(pointer:coarse)").matches;
  const magma = assets.magma;
  const trail = new T.PointLight(0x00deff, 0, 6);
  const fireLight = new T.PointLight(0xff8029, 0, 16);
  scene.add(trail, fireLight);
  const soot = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: glow,
      transparent: true,
      depthWrite: false,
      color: 0x2a2024,
    }),
    64,
  );
  soot.frustumCulled = false;
  soot.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const plume = new T.Object3D();
  scene.add(soot);
  function vehicle(asset) {
    const node = new T.Group(),
      body = asset.scene.clone();
    node.add(body);
    const shadow = mesh(
      node,
      new T.PlaneGeometry(6.65, 4.15),
      new T.MeshBasicMaterial({
        map: contact,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
      0,
      0.044,
      0,
    );
    shadow.rotation.x = -PI / 2;
    const catcher = mesh(
      node,
      new T.PlaneGeometry(8, 6),
      new T.ShadowMaterial({ opacity: 0.52, depthWrite: false }),
      0,
      0.011,
      0,
    );
    catcher.receiveShadow = true;
    catcher.rotation.x = -PI / 2;
    catcher.visible = false;
    const tint = new Map();
    body.traverse((o) => {
      if (o.isMesh) {
        const name = o.material.name;
        if (!tint.has(name))
          tint.set(name, finish(o.material, asset !== low, panorama));
        o.castShadow = o.receiveShadow = asset !== low;
        o.material = tint.get(name);
      }
    });
    const wheels = ["RearLeft", "RearRight", "FrontLeft", "FrontRight"].map(
      (n) => body.getObjectByName(n),
    );
    const turret = body.getObjectByName("Turret");
    const jets = new T.Group();
    body.add(jets);
    for (const s of [-1, 1]) {
      flare(body, -2.39, 1, s * 0.56, "#ff191c", 1.12);
      flare(body, 2.37, 1.056, s * 0.76, "#00deff", 0.92);
      for (const y of [0.47, 0.74]) {
        const jet = mesh(
          jets,
          new T.ConeGeometry(0.11, 2.6, 16),
          new T.MeshBasicMaterial({
            color: "#7cfaff",
            transparent: true,
            opacity: 0.88,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
          -3.78,
          0.46,
          s * y,
        );
        jet.rotation.z = PI / 2;
        flare(jets, -2.69, 0.46, s * y, "#00cfff", 0.94);
        flare(jets, -3.3, 0.46, s * y, "#009fff", 0.9);
      }
    }
    scene.add(node);
    // Bolt-on body kits retain the six articulated source parts.
    const armor = new T.Group(),
      aero = new T.Group();
    body.add(armor, aero);
    const plating = new T.MeshStandardMaterial({
      color: 0x302e36,
      metalness: 0.8,
      roughness: 0.4,
    });
    const bright = new T.MeshBasicMaterial({ color: 0x20ecff });
    const fin = (parent, x, y, z, w, h, d, material, tilt) => {
      const m = mesh(parent, cube, material, x, y, z);
      m.scale.set(w, h, d);
      m.rotation.z = tilt;
    };
    for (const s of [-1, 1]) {
      fin(armor, 0, 0.75, s * 0.977, 1.49, 0.61, 0.096, plating, 0);
      for (let k = -2; k <= 2; k++) {
        fin(
          armor,
          k * 0.245,
          0.75,
          s * 1.036,
          0.108,
          0.48,
          0.034,
          k === 0 ? bright : plating,
          -0.36,
        );
      }
      for (const y of [0.47, 1.02])
        fin(armor, 0, y, s * 1.039, 1.5, 0.037, 0.041, plating, 0);
      for (const x of [-1.37, 1.37]) {
        const spike = mesh(
          armor,
          new T.ConeGeometry(0.12, 0.55, 7),
          plating,
          x,
          1.54,
          s * 0.832,
        );
        spike.rotation.x = s * 0.46;
      }
      fin(armor, -2.28, 0.776, s * 0.55, 0.2, 0.073, 0.8, plating, 0);
      fin(aero, -1.97, 1.94, s * 0.94, 0.58, 0.53, 0.05, plating, -0.37);
      fin(aero, -1.98, 2.156, s * 0.94, 0.57, 0.04, 0.075, bright, -0.37);
      fin(aero, 0, 0.316, s * 0.988, 1.54, 0.044, 0.06, bright, 0);
    }
    for (let k = -2; k <= 2; k++)
      fin(armor, 2.59, 0.59, k * 0.4, 0.19, 0.83, 0.113, plating, 0.39);
    return {
      node,
      catcher,
      body,
      tint,
      wheels,
      turret,
      jets,
      armor,
      aero,
      move: rig(body, wheels, turret, jets, shadow),
    };
  }
  const cars = [
    vehicle(hero),
    vehicle(middle),
    ...Array.from({ length: 7 }, () => vehicle(low)),
  ];
  const crateTexture = texture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#1c1216";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#ffd24b";
    ctx.lineWidth = 17;
    ctx.strokeRect(11, 11, 234, 234);
    ctx.fillStyle = "#ffac15";
    ctx.beginPath();
    for (const [x, y] of [
      [131, 38],
      [195, 38],
      [147, 107],
      [200, 107],
      [81, 222],
      [110, 143],
      [61, 143],
    ])
      ctx.lineTo(x, y);
    ctx.fill();
  });
  const crateMat = new T.MeshBasicMaterial({ map: crateTexture });
  const nitroMat = new T.MeshBasicMaterial({ color: 0x00edff });
  const gems = Array.from({ length: 18 }, () => {
    const m = mesh(scene, cube, crateMat);
    flare(m, 0, 0, 0, "white", 3.1);
    return m;
  });
  const particles = Array.from({ length: 96 }, () =>
    mesh(scene, stone, new T.MeshBasicMaterial({ color: "#ffab26" })),
  );
  const flashes = Array.from({ length: 40 }, () => {
    const m = mesh(scene, cube, new T.MeshBasicMaterial({ color: "#ffb322" }));
    flare(m, 0, 0, 0, "#ff5000", 1.75);
    return m;
  });
  // Pool tracers, mines and missiles.
  const projectiles = Array.from({ length: 64 }, () =>
    mesh(scene, cube, new T.MeshBasicMaterial()),
  );
  const pulseRing = new T.RingGeometry(0.96, 1, 48);
  const guards = [-1, 1].map((side) => {
    const part = mesh(
      scene,
      cube,
      new T.MeshStandardMaterial({
        color: 0x526179,
        metalness: 0.75,
        roughness: 0.39,
      }),
    );
    part.scale.set(0.19, 0.12, 0.43);
    return { part, side, since: null };
  });
  let chase = chaseCamera();
  // Twin extraction fans sit above the launch lane. Shared geometry keeps this to one draw.
  const fans = new T.InstancedMesh(
    cube,
    new T.MeshStandardMaterial({
      color: 0xaf7148,
      metalness: 0.67,
      roughness: 0.42,
    }),
    12,
  );
  const hub = point(751.16),
    blade = new T.Object3D();
  fans.frustumCulled = false;
  scene.add(fans);
  const barrierPaint = texture(256, 96, (ctx, w, h) => {
    ctx.fillStyle = "#211926";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffaf06";
    for (let i = -1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 64, 0);
      ctx.lineTo(i * 64 + 31, 0);
      ctx.lineTo(i * 64 + 72, h);
      ctx.lineTo(i * 64 + 41, h);
      ctx.fill();
    }
    ctx.fillStyle = "#ff4121";
    ctx.fillRect(0, 0, w, 13);
    ctx.fillStyle = "#fff4be";
    for (let j = 0; j < 8; j++) ctx.fillRect(32 * j, 2, 14, 7);
  });
  const barricades = gates.map(({ d, lane }) => {
    const p = point(d, lane);
    const m = mesh(
      scene,
      cube,
      new T.MeshBasicMaterial({ map: barrierPaint }),
      p.x,
      0.72,
      p.z,
    );
    m.scale.set(0.55, 1.44, 4);
    m.rotation.y = -p.h;
    return m;
  });
  function paintCar(i, color) {
    const t = cars[i].tint;
    t.get("Tangerine").color.set(color);
    if (color !== "#ff7707") {
      t.get("Acid").color.set(color).multiplyScalar(0.35);
      t.get("Pulse").color.set(color);
      t.get("Lip").color.set(0xffffff);
    } else
      for (const [k, v] of [
        ["Acid", 0x87891b],
        ["Pulse", 0xff0068],
        ["Lip", 0xff368b],
      ])
        t.get(k).color.set(v);
  }
  const workshop = document.getElementById("workshop");
  const floor = new T.Vector3();
  let savedW = 0,
    savedH = 0;
  const fog = new T.FogExp2(0xb86755, 0.005);
  function render(
    g,
    id,
    rotation,
    colors,
    dt,
    reduce,
    kit,
    zoom = 0,
    profile = "Auto",
    playback = null,
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const economy = profile === "Performance" && !!g;
    if (mobile || profile !== "Auto" || renderer.getPixelRatio() !== maxRatio) {
      const limit =
        profile === "Ultra"
          ? 2
          : profile === "High"
            ? 1.65
            : profile === "Balanced"
              ? 1.22
              : 1;
      const ratio = g
        ? profile === "Auto"
          ? mobile
            ? adjust(dt)
            : maxRatio
          : Math.min(devicePixelRatio, limit, Math.sqrt(2400000 / (w * h)))
        : Math.min(
            devicePixelRatio,
            2.25,
            Math.max(
              maxRatio,
              Math.sqrt(1800000 / (canvas.clientWidth * canvas.clientHeight)),
            ),
          );
      if (Math.abs(renderer.getPixelRatio() - ratio) > 0.001)
        renderer.setPixelRatio(ratio);
    }

    if (w !== savedW || h !== savedH) {
      savedW = w;
      savedH = h;
      renderer.setSize(w, h, false);
    }
    renderer.shadowMap.enabled = !economy;
    const player = g?.cars[id];
    const lap = g?.race ? ((player.d % length) + length) % length : 0;
    const gallery = !g;
    fans.visible = !!g?.race && lap > 540 && lap < 763;
    if (fans.visible) {
      for (let i = 0; i < 12; i++) {
        const s = i < 6 ? -1 : 1,
          theta = ((i % 6) * PI) / 3 + (reduce || economy ? 0 : g.t * 1.45 * s);
        const offset = s * 6 + cos(theta) * 1.87;
        blade.position.set(
          hub.x - sin(hub.h) * offset,
          15.6 + sin(theta) * 1.87,
          hub.z + cos(hub.h) * offset,
        );
        blade.rotation.set(-theta, -hub.h, 0.22, "YXZ");
        blade.scale.set(0.14, 0.64, 3.7);
        blade.updateMatrix();
        fans.setMatrixAt(i, blade.matrix);
      }
      fans.instanceMatrix.needsUpdate = true;
    }
    for (const [i, m] of barricades.entries()) {
      const age = g?.broken[i] ? g.t - g.broken[i] : -1;
      m.visible =
        !!g?.race &&
        player.d >= (laps - 1) * length &&
        age < (reduce ? 0 : 0.64);
      if (!m.visible) continue;
      const t = Math.max(0, age),
        p = point(gates[i].d, gates[i].lane);
      m.position.set(
        p.x + cos(p.h) * t * 11,
        0.72 + t * 5 - t * t * 12,
        p.z + sin(p.h) * t * 11,
      );
      m.rotation.set(t * 5, -p.h + t * 4, t * 3, "YXZ");
    }
    Object.assign(
      light.shadow.camera,
      gallery
        ? { left: -4, right: 4, top: 4, bottom: -4 }
        : { left: -28, right: 28, top: 28, bottom: -28 },
    );
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.normalBias = gallery ? 0.009 : 0.038;
    scene.environmentIntensity = gallery ? 0.79 : 0.64;
    scene.environmentRotation.y = gallery ? 0.68 : 0;
    light.color.setHex(gallery ? 0xffeddc : g.race ? 0xffc697 : 0xffeccb);
    rim.intensity = gallery ? 2.8 : g.race ? 1.64 : 1.12;

    const px = player?.x || 0,
      pz = player?.z || 0;

    const shade = g?.race ? clamp(Math.min(lap - 146, 210 - lap) / 6, 0, 1) : 0;
    light.intensity = 2.72 - 2.33 * shade;
    trail.color.setHex(player?.boost ? 0x37cfff : 0xff8c34);
    renderer.toneMappingExposure = gallery
      ? 0.98
      : g.race
        ? 1.02 + shade * 0.23
        : 0.95;
    const lamp = shade * (reduce ? 0.5 : 0.5 + 0.5 * cos(lap * 0.39));
    rim.intensity += shade * 0.92 + lamp * 0.66;

    scene.environmentIntensity += lamp * 0.3;
    light.color.lerp(tunnelTint, shade * 0.39);
    light.target.position.set(px, 0, pz);
    light.position.set(px + 34, 54, pz + 34);
    trail.intensity = player?.boost
      ? 5 + player.stage * 2
      : (4 + lamp * 7) * shade;
    if (player)
      trail.position.set(
        px - 3 * cos(player.h),
        1 + player.lift,
        pz - 3 * sin(player.h),
      );
    if (g && !reduce) magma.offset.y = g.t * 0.46;
    cam.aspect = w / h;
    cam.clearViewOffset();
    panorama.value = g && !g.race ? assets.noon : skyTex;
    scene.fog = g ? fog : null;
    fog.density = g?.race ? 0.0078 : 0.0064;

    sky.visible = !!g;
    landscapes[0].visible = !!g?.race;
    landscapes[1].visible = !!g && !g.race;
    if (!g) {
      rim.color.setHex(0xffaf75);
      chase = chaseCamera();
      const portrait = w / h <= 1.14;
      cam.fov = 36 - zoom * (portrait ? 3 : 5);
      const radius = portrait
        ? Math.max(15.4, 9.15 / cam.aspect)
        : Math.max(10.2, 16.5 / cam.aspect);
      cam.position.set(
        radius * sin(rotation),
        1.13 + radius * 0.21,
        radius * cos(rotation),
      );
      cam.lookAt(0, 1.16, 0);
      // Pin the tire plane to the turntable in the workshop artwork, even during zoom.
      const stage = workshop.getBoundingClientRect();
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      floor.set(0, 0, 0).project(cam);
      cam.setViewOffset(
        w,
        h,
        (w * (1 + floor.x)) / 2 - (stage.left + stage.width * 0.35),
        (h * (1 - floor.y)) / 2 - (stage.top + stage.height * 0.74),
        w,
        h,
      );
    } else {
      const view = chase(g, player, dt, reduce, cam.aspect < 1);
      const { heading: smoothHeading, radius: r, swing } = view;
      cam.fov = view.fov;
      cam.position.set(
        player.x - cos(smoothHeading) * r + sin(smoothHeading) * swing,
        view.height,
        player.z - sin(smoothHeading) * r - cos(smoothHeading) * swing,
      );
      if (!g.race)
        for (const b of buildings) {
          if (
            Math.abs(cam.position.x - b.x) < 12 &&
            Math.abs(cam.position.z - b.z) < 12
          ) {
            cam.position.lerp(vec(player.x, 6.4, player.z), 0.66);
          }
        }
      cam.lookAt(
        player.x + cos(smoothHeading) * 9,
        0.12 + player.lift * 0.76,
        player.z + sin(smoothHeading) * 9,
      );
      if (!reduce) {
        cam.rotateZ(view.bank);
        const shot = g.events.find(
          (e) => e.id === id && e.type === "shot" && g.t - e.t < 0.075,
        );
        if (shot && g.t - shot.t < 0.075)
          cam.rotateX(0.0045 * (1 - (g.t - shot.t) / 0.075));
      }
      if (!reduce && g.t < 0) {
        const u = T.MathUtils.smoothstep(g.t, -3, -0.18);
        const a = smoothHeading - (1 - u) * 1.41,
          radius = 5.8 + (r - 5.8) * u;
        cam.position.set(
          player.x - cos(a) * radius,
          1.12 + 2.75 * u,
          player.z - sin(a) * radius,
        );
        cam.lookAt(
          player.x + cos(smoothHeading) * 9 * u ** 3,
          1.11 - 0.99 * u,
          player.z + sin(smoothHeading) * 9 * u ** 3,
        );
        cam.fov = 49 + 5 * u;
      }
      if (playback !== null && !reduce && g.race) {
        // Chase from the inside of the track and keep the lens off the barriers.
        const side = player.lane > 0 ? -1 : 1;
        cam.translateX(side * (1.8 + 1.1 * Math.sin(playback * Math.PI)));
        cam.position.y += 1.24 * playback;
        cam.lookAt(
          player.x + cos(smoothHeading) * 3,
          player.lift + 1,
          player.z + sin(smoothHeading) * 3,
        );
      }
      sky.position.copy(cam.position);
      sky.material.map = g.race ? skyTex : assets.noon;
      sky.position.y = cam.position.y + (g.race ? -68 : 162);
      fog.color.setHex(g.race ? 0xd76d43 : 0xf6bc85);
      rim.color.setHex(g.race ? 0x87bfff : 0xffdfb4);
    }
    cam.updateProjectionMatrix();
    tire(g, player, cam, reduce);
    combat(g, cam, reduce || economy, player);
    debris(g, reduce || economy);
    barrels(g, reduce);
    for (const [i, a] of cars.entries()) {
      const n = i < 2 ? id : i - 2 >= id ? i - 1 : i - 2;
      const c = g?.cars[n];
      a.node.visible = !g
        ? i === 0
        : i !== 0 &&
          !!c &&
          !c.dead &&
          (!c.finished || c === player) &&
          Math.hypot(c.x - player.x, c.z - player.z) < 220;
      if (
        a.node.visible &&
        player &&
        c !== player &&
        g.t >= 0 &&
        occludes(cam.position, player, c)
      )
        a.node.visible = false;
      if (!a.node.visible) continue;
      a.catcher.visible = gallery;
      const rotor = a.tint.get("Rotor");
      if (rotor) {
        rotor.emissive.setHex(0xff3105);
        rotor.emissiveIntensity = 2.4 * (c?.heat ?? 0) ** 2;
      }
      const lamps = a.tint.get("Tail");
      if (lamps)
        lamps.emissiveIntensity = 1.45 + Math.max(0, -(c?.longLoad ?? 0)) * 8;
      paintCar(i, colors[n]);
      a.armor.visible = (c?.kit ?? kit) === 1;
      a.aero.visible = (c?.kit ?? kit) === 2;
      a.jets.visible = !!(c?.boost || c?.kick);
      a.node.position.set(c?.x || 0, 0, c?.z || 0);
      const slip = c ? (g.race ? 0 : -c.slide * 0.54) : 0;
      a.node.rotation.y = c ? -c.h - slip : 0;
      a.move(c, g, dt, reduce, slip);
      const dent = Math.min(
        1,
        (c?.dent || 0) + (c ? (1 - c.hp / c.maxHp) * 0.62 : 0),
      );
      for (const material of a.tint.values()) {
        if (material.userData.damage) material.userData.damage.value = dent;
        if (material.userData.dust) material.userData.dust.value = c?.dust || 0;
      }
      for (const [j, wheel] of a.wheels.entries()) {
        wheel.rotation.order = "YXZ";
        wheel.rotation.y = c && j >= 2 ? -c.steer * 0.29 : 0;
        wheel.rotation.z = c ? wheel.rotation.z - (dt * c.v) / 0.56 : 0;
      }
    }
    for (const { part } of guards) part.visible = false;
    if (player && !player.dead) {
      for (const guard of guards) {
        const { part, side } = guard;
        const damage = player.dent + 1 - player.hp / player.maxHp;
        const loose = damage >= (side < 0 ? 0.4 : 0.8);
        if (!loose) guard.since = null;
        if (!loose || guard.since === null) {
          part.position
            .set(-2.43, 0.81 + player.lift, 0.86 * side)
            .applyQuaternion(cars[1].node.quaternion)
            .add(cars[1].node.position);
          part.rotation.y = -player.h;
          if (loose) {
            guard.since = g.t;
            guard.start = part.position.clone();
            guard.heading = player.h;
            guard.speed = player.v * 0.48;
          }
        }
        part.visible = true;
        if (loose) {
          const t = g.t - guard.since,
            h = guard.heading;
          part.visible = !reduce && t < 0.68;
          part.position.copy(guard.start);
          part.position.x += t * (cos(h) * guard.speed - sin(h) * side * 5);
          part.position.z += t * (sin(h) * guard.speed + cos(h) * side * 5);
          part.position.y += t * (5 - 9 * t);
          part.rotation.y += dt * 8;
        }
      }
    } else for (const guard of guards) guard.since = null;
    for (const [i, m] of projectiles.entries()) {
      const p = g?.ordnance[i];
      m.visible = !!p;
      if (!p) continue;
      if (p.bullet) {
        m.position.set(p.x, p.y, p.z);
        m.rotation.y = -p.h;
        m.scale.set(2.25, 0.075, 0.075);
        m.material.color.setHex(0xffed94);
        continue;
      }
      m.position.set(p.x, p.mine ? 0.17 : 1.3, p.z);
      m.rotation.y = -p.h;
      m.material.color.setHex(p.mine ? 0xff1335 : 0xffa908);
      if (p.mine) m.scale.set(1.28, 0.27, 1.28);
      else m.scale.set(2, 0.29, 0.29);
    }
    for (const [i, m] of gems.entries()) {
      const p = g?.drops[i];
      m.visible = !!p && !p.wait;
      if (!m.visible) continue;
      m.position.set(p.x, 1.31 + 0.16 * sin(g.t * 4 + i), p.z);
      m.geometry = p.type === "crate" ? cube : ball;
      m.material = p.type === "crate" ? crateMat : nitroMat;
      m.scale.setScalar(p.type === "crate" ? 1.53 : 0.79);
      m.rotation.y = g.t * 2.3;
      m.rotation.z = 0;
      const color = p.type === "nitro" ? 0x00edff : 0xffac0a;

      m.children[0].material.color.setHex(color);
    }
    for (const [i, m] of flashes.entries()) {
      const e = g?.events[i];
      m.visible =
        !!e &&
        !["perfect", "close", "landing", "kill", "ram", "final"].includes(
          e.type,
        );
      if (!m.visible) continue;
      const age = g.t - e.t;
      m.children[0].visible = e.type !== "emp";
      m.material.color.setHex(e.type === "emp" ? 0x19f3ff : 0xffb322);
      if (e.type === "emp") {
        m.geometry = pulseRing;
        m.position.set(e.x, 0.41, e.z);
        m.rotation.set(-PI / 2, 0, 0);
        m.scale.setScalar(reduce ? 32 : (age * 32) / 0.48);
      } else if (e.type === "shot") {
        m.geometry = ball;
        m.visible = age < 0.055;
        m.position.set(e.tx, 2.1 + (g.cars[e.id]?.lift || 0), e.tz);
        m.scale.setScalar(0.26);
      } else if (e.type === "spark") {
        m.geometry = ball;
        m.visible = age < 0.105;
        m.position.set(e.tx, 1.4, e.tz);
        m.scale.setScalar(0.25);
      } else {
        m.geometry = ball;
        m.rotation.y = 0;
        const scale =
          (e.type === "blast" || e.type === "detonate" ? 1.38 : 0.72) *
          (1 - age / 0.48);
        m.position.set(e.x, 1, e.z);
        m.scale.setScalar(scale);
        m.rotation.set(age * 9, i, age * 3);
      }
    }
    const bursts =
      g?.events.filter(
        (e) =>
          e.type === "blast" || e.type === "detonate" || e.type === "impact",
      ) || [];
    fireLight.intensity = 0;
    let count = 0;
    if (!reduce)
      for (const e of bursts) {
        if (e.type === "impact") continue;
        const age = g.t - e.t;
        const energy = 128 * (1 - age / 0.48) ** 2;
        if (energy > fireLight.intensity) {
          fireLight.intensity = energy;
          fireLight.position.set(e.x, 2.3, e.z);
        }
        for (let j = 0; j < 12 && count < 64; j++) {
          const a = j * 2.4,
            r = age * 5;
          plume.position.set(
            e.x + r * sin(a),
            1 + age * (5 + (j % 8)),
            e.z + r * cos(a),
          );
          plume.scale.setScalar(
            (3 + age * 14) * Math.sin((Math.PI * age) / 0.48),
          );
          plume.quaternion.copy(cam.quaternion);
          plume.updateMatrix();
          soot.setMatrixAt(count++, plume.matrix);
        }
      }
    soot.count = count;
    soot.visible = count > 0;
    if (count) soot.instanceMatrix.needsUpdate = true;
    for (const [i, m] of particles.entries()) {
      const e = bursts[Math.floor(i / 24)];
      m.visible = !!e && !reduce;
      if (!m.visible) continue;
      const t = g.t - e.t,
        a = i * 2.4,
        r = e.type === "blast" || e.type === "detonate" ? 11 : 5;
      m.position.set(
        e.x + sin(a) * r * t,
        0.4 + t * (i % 10) - 8 * t * t,
        e.z + cos(a) * r * t,
      );
      m.scale.set(0.06, 0.05, 0.37 * (1 - t));
      m.rotation.y = a;
    }
    const reticle = document.querySelector("#reticle");
    reticle.hidden =
      !player || player.dead > 0 || g.pure || g.t < (g.race ? 8 : 2);
    if (!reticle.hidden) {
      cam.updateMatrixWorld();
      const h = player.h + player.gun;
      const aim = vec(
        px + cos(h) * 24,
        player.lift + 1.6,
        pz + sin(h) * 24,
      ).project(cam);
      reticle.style.left = 50 + 50 * aim.x + "%";
      reticle.style.top = 50 - 50 * aim.y + "%";
    }
    const target = document.querySelector("#lock");
    const enemy = g?.cars[player?.aim];
    target.hidden = true;
    if (enemy && !player.dead && !enemy.dead) {
      cam.updateMatrixWorld();
      const pos = vec(enemy.x, enemy.lift + 3.35, enemy.z).project(cam);
      if (
        Math.abs(pos.x) < 0.82 &&
        Math.abs(pos.y) < 0.68 &&
        pos.z < 1 &&
        pos.z > 0
      ) {
        target.hidden = false;
        target.style.left = 50 + 50 * pos.x + "%";
        target.style.top = 50 - 50 * pos.y + "%";
        target.style.setProperty("--hp", (enemy.hp / enemy.maxHp) * 100 + "%");
        target.textContent = enemy.name;
      }
    }
    renderer.render(scene, cam);
    lens(
      !!player && !reduce && profile === "Ultra",
      clamp(((player?.v || 0) - 42) / 27, 0, 1),
    );
  }
  return render;
}
