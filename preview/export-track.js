// Unity +Z forward. Export approximately two-metre arc-length samples.
import { length, point } from "./sim.js";
import { writeFileSync } from "node:fs";
const samples = Array.from({ length: 608 }, (_, i) => {
  const p = point((length * i) / 608);
  return { x: +p.z.toFixed(4), y: 0, z: +p.x.toFixed(4) };
});
writeFileSync(
  new URL("../game/NitroClash/Assets/Driving/SkullPass.json", import.meta.url),
  JSON.stringify({ length, samples }) + "\n",
);
