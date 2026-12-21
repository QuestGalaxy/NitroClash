import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { WebSocketServer } from "ws";
import { builds, colors, create, tick, step } from "./sim.js";
const types = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".png": "image/png",
  ".glb": "model/gltf-binary",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
const server = createServer((req, res) => {
  let path = req.url.split("?")[0];
  if (path === "/") path = "/index.html";
  if (!/^\/(assets\/)?[a-z0-9_.-]+$/i.test(path) || !types[extname(path)])
    return res.writeHead(404).end();
  try {
    const data = readFileSync(new URL("./dist" + path, import.meta.url));
    res.writeHead(200, {
      "Content-Type": types[extname(path)],
      "Content-Length": data.length,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
const rooms = new Map();
const send = (s, d) => {
  if (s.readyState === 1 && s.bufferedAmount < 64000) s.send(JSON.stringify(d));
};
const wss = new WebSocketServer({
  server,
  path: "/squad",
  maxPayload: 1024,
  verifyClient: ({ origin, req }) => origin === "http://" + req.headers.host,
});
wss.on("connection", (s) => {
  let room, id, mode;
  const update = () => {
    const host = room.clients.keys().next().value;
    for (const [i, client] of room.clients)
      send(client, {
        lobby: room.clients.size,
        players: room.game.cars.filter((c) => !c.bot),
        name: room.game.cars[i].name,
        id: i,
        host: i === host,
      });
  };
  s.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return s.close();
    }
    if (!msg || typeof msg !== "object") return;
    if (!room) {
      if (!["race", "pure", "deathmatch"].includes(msg.join)) return s.close();
      mode = msg.join;
      if (!rooms.has(mode))
        rooms.set(mode, {
          game: create(mode, []),
          inputs: {},
          clients: new Map(),
          running: false,
        });
      const r = rooms.get(mode);
      if (r.running || r.clients.size >= 4) return send(s, { error: true });
      room = r;
      id = [0, 1, 2, 3].find((i) => !r.clients.has(i));
      r.clients.set(id, s);
      const c = r.game.cars[id];
      c.kit = Number.isInteger(msg.kit) && builds[msg.kit] ? msg.kit : 0;
      c.paint =
        Number.isInteger(msg.paint) && colors[msg.paint] ? msg.paint : id;
      c.hp = c.maxHp = builds[c.kit].hp;
      c.bot = false;
      c.used = 0;
      update();
      return;
    }
    if (msg.start && id === room.clients.keys().next().value)
      room.running = true;
    if (msg.keys) {
      const { steer, brake, boost, drift, fire } = msg.keys;
      room.inputs[id] = {
        steer: Number.isFinite(steer) ? Math.max(-1, Math.min(1, steer)) : 0,
        brake: !!brake,
        boost: !!boost,
        drift: !!drift,
        fire: !!fire,
        aim: Number.isFinite(msg.keys.aim)
          ? Math.max(-1, Math.min(1, msg.keys.aim))
          : 0,
        use: Number.isSafeInteger(msg.keys.use) ? msg.keys.use : undefined,
      };
    }
  });
  s.on("close", () => {
    if (!room) return;
    room.clients.delete(id);
    delete room.inputs[id];
    room.game.cars[id].bot = true;
    if (!room.clients.size) {
      if (rooms.get(mode) === room) rooms.delete(mode);
    } else if (!room.running) update();
  });
});
let last = performance.now(),
  acc = 0,
  frame = 0;
setInterval(() => {
  const now = performance.now();
  acc += Math.min(0.2, (now - last) / 1000);
  last = now;
  while (acc >= step) {
    frame++;
    acc -= step;
    for (const [mode, r] of rooms)
      if (r.running) {
        tick(r.game, r.inputs);
        if (frame % 2 === 0 || r.game.over)
          for (const client of r.clients.values())
            send(client, { game: r.game });
        if (r.game.over) rooms.delete(mode);
      }
  }
}, 10).unref();
server.listen(
  Number(process.env.PORT || 4187),
  process.env.HOST || "127.0.0.1",
  () => console.log("NitroClash", server.address()),
);
