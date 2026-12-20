import { build } from "vite";
import sharp from "sharp";
import { readdir, copyFile, mkdir, rm } from "node:fs/promises";

const dir = ".web-assets";
await rm(dir, { force: true, recursive: true });
await mkdir(dir);
try {
  for (const name of await readdir("public")) {
    const source = "public/" + name;
    if (name.endsWith(".glb")) await copyFile(source, dir + "/" + name);
    if (name.endsWith(".png")) {
      const width =
        name === "workshop.png" ? 1774 : name.endsWith("-v1.png") ? 600 : 1600;
      await sharp(source)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: name === "workshop.png" ? 93 : 87 })
        .toFile(dir + "/" + name.replace(".png", ".webp"));
    }
  }
  await build({
    publicDir: dir,
    mode: "public",
    build: { outDir: "dist-public" },
    plugins: [
      {
        name: "public-textures",
        enforce: "pre",
        transform(source, id) {
          if (/\/(main\.js|world\.js|style\.css)$/.test(id))
            return source.replaceAll(".png", ".webp");
        },
      },
    ],
  });
} finally {
  await rm(dir, { recursive: true, force: true });
}
