// Run the same track generator as the WebGL build, including generated signs and lane masks.
// Keep shared geometry and per-instance transforms separate until baking Unity's draw batches.
import { createServer } from "vite";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
const folder = "../game/NitroClash/Assets/Art/Stages/";
mkdirSync(folder, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  plugins: [
    {
      name: "export-stage",
      configureServer(s) {
        s.middlewares.use("/stage-export", (_req, res) => {
          res.setHeader("Content-Type", "text/html");
          res.end("<!doctype html><title>Stage export</title>");
        });
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "stage-export");
  const originals = [
    "cliff",
    "road",
    "facade",
    "gate",
    "magma",
    "dusk",
    "noon",
  ];
  for (const id of originals)
    copyFileSync("public/" + id + ".png", folder + id + ".png");
  for (const name of ["SkullPass", "DustCity"]) {
    const { textures, level } = await page.evaluate(
      async ({ name, originals }) => {
        let seed = 3829;
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const { landscape } = await import("/world.js");
        const { buildings, ramps } = await import("/sim.js");
        const race = name === "SkullPass";
        const assets = Object.fromEntries(
          originals.map((key) => [
            key,
            {
              name: key,
              repeat: {
                x: 1,
                y: 1,
                set(x, y) {
                  this.x = x;
                  this.y = y;
                },
              },
              clone() {
                return { ...this, repeat: { ...this.repeat } };
              },
            },
          ]),
        );
        const root = landscape(race, assets);
        root.updateMatrixWorld();
        const textures = {},
          surfaces = [],
          source = new Map();
        const rounded = (v) => +v.toFixed(5);
        for (const o of root.children) {
          if (!o.isMesh) continue;
          const geom = o.geometry,
            mat = o.material,
            map = mat.map;
          if (map && !map.name && !source.has(map)) {
            const id = name + "_" + source.size;
            source.set(map, id);
            textures[id] = map.image.toDataURL().split(",")[1];
          }
          const attr = (k) => Array.from(geom.attributes[k].array, rounded);
          const data = [];
          for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
            const m = o.matrixWorld.clone(),
              color = mat.color.clone();
            if (o.isInstancedMesh) {
              o.getMatrixAt(i, m);
              o.getColorAt(i, color);
            }
            data.push(
              ...m.elements.map(rounded),
              ...color.toArray().map(rounded),
            );
          }
          surfaces.push({
            positions: attr("position"),
            normals: attr("normal"),
            uv: attr("uv"),
            indices: geom.index
              ? [...geom.index.array]
              : Array.from(
                  { length: geom.attributes.position.count },
                  (_, i) => i,
                ),
            instances: data,
            texture: map?.name || source.get(map) || "",
            u: map?.repeat.x ?? 1,
            v: map?.repeat.y ?? 1,
            lit: !mat.isMeshBasicMaterial,
            alpha: mat.opacity,
            blend: mat.transparent,
            cut: mat.alphaTest > 0,
          });
        }
        return { textures, level: { surfaces, buildings, ramps } };
      },
      { name, originals },
    );
    for (const [id, bytes] of Object.entries(textures))
      writeFileSync(folder + id + ".png", Buffer.from(bytes, "base64"));
    writeFileSync(folder + name + ".json", JSON.stringify(level) + "\n");
    console.log(
      name,
      level.surfaces.length,
      "groups",
      level.surfaces.reduce((n, o) => n + o.instances.length / 19, 0),
      "instances",
    );
  }
} finally {
  await browser?.close();
  await server.close();
}
