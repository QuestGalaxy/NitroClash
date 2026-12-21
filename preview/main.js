import { powers } from "./sim.js";
import { poseBuffer } from "./chase.js";
import { settle } from "./career.js";
import { createReplay } from "./replay.js";
import { soundtrack, weaponReport } from "./sound.js";
let scoreAudio,
  inspect = false,
  zoom = 0;
import {
  createIcons,
  Skull,
  Crosshair,
  Check,
  ChevronLeft,
  ChevronsRight,
  ChevronRight,
  Flag,
  Rotate3d,
  Layers,
  Scan,
  Wrench,
  Pause,
  Coins,
  Zap,
  Wind,
  Rocket,
  Volume2,
  VolumeX,
  OctagonMinus,
  Users,
  Maximize,
  Gift,
  ShoppingCart,
} from "lucide";
import { world } from "./world.js";
import {
  builds,
  driftWindow,
  jump,
  ridge,
  gates,
  tick,
  step,
  create,
  rank,
  length,
  laps,
  colors,
  point,
  buildings,
} from "./sim.js";
const icons = {
  Skull,
  Crosshair,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Flag,
  Rotate3d,
  Layers,
  Scan,
  Wrench,
  Pause,
  Coins,
  Zap,
  Wind,
  Rocket,
  Volume2,
  VolumeX,
  OctagonMinus,
  Users,
  Maximize,
  Gift,
  ShoppingCart,
};
const $ = (s) => document.querySelector(s),
  canvas = $("#view"),
  screen = $("#screen"),
  hud = $("#hud"),
  ctx = $("#radar").getContext("2d");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const keys = new Set();
let sim = null,
  paused = false,
  id = 0,
  mode =
    new URLSearchParams(location.search).get("mode") === "deathmatch"
      ? "deathmatch"
      : new URLSearchParams(location.search).get("mode") === "pure"
        ? "pure"
        : "race",
  rotation = 0.83,
  render,
  socket = null,
  playing = false,
  online = false,
  muted = false,
  drag = null,
  frame,
  last = 0,
  acc = 0,
  page = "home",
  message = "",
  until = 0;
const save = { kit: 0, coins: 0, xp: 0, level: 0, paint: 0, owned: [0, 1, 2] };
try {
  Object.assign(save, JSON.parse(localStorage.getItem("nc.preview1")) || {});
} catch {}
const profiles = ["Auto", "Ultra", "High", "Balanced", "Performance"];
if (!profiles.includes(save.graphics)) save.graphics = "Auto";
hud.classList.toggle("mirrored", save.rightStick === true);
function store() {
  try {
    localStorage.setItem("nc.preview1", JSON.stringify(save));
  } catch {}
}
let audio,
  engine,
  exhaust,
  induction,
  gain,
  roadGain,
  noise,
  aim = 0,
  use = 0,
  fireX = 0,
  lastBuzz = -1000;

const selector = $("#weapon");
function buzz(ms) {
  if (
    !navigator.vibrate ||
    reduce.matches ||
    performance.now() - lastBuzz < 250
  )
    return;
  lastBuzz = performance.now();
  navigator.vibrate(ms);
}
selector.onclick = () => {
  if (playing && !paused && sim.cars[id].ammo) {
    use++;
    buzz(12);
  }
};
function audioOn() {
  if (!window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(audio.destination);
    engine = audio.createOscillator();
    engine.type = "triangle";
    engine.connect(gain);
    engine.start();
    exhaust = audio.createOscillator();
    exhaust.setPeriodicWave(
      audio.createPeriodicWave(
        new Float32Array(9),
        new Float32Array([0, 0.46, 0.09, 0.24, 0.11, 0.15, 0.06, 0.025, 0.04]),
        { disableNormalization: true },
      ),
    );
    induction = audio.createBiquadFilter();
    induction.type = "lowpass";
    exhaust.connect(induction).connect(gain);
    exhaust.start();
    roadGain = audio.createGain();
    roadGain.gain.value = 0;
    roadGain.connect(audio.destination);
    noise = audio.createBufferSource();
    const buf = audio.createBuffer(1, 24000, 24000),
      data = buf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < data.length; i++) {
      v += (Math.random() * 2 - 1 - v) * 0.16;
      data[i] = v + 0.08 * Math.sin((2 * Math.PI * 731 * i) / 24000);
    }
    scoreAudio = soundtrack(audio, buf);
    noise.buffer = buf;
    noise.loop = true;
    noise.connect(roadGain);
    noise.start();
  }
  audio.resume();
}
function tone(hz, end, duration = 0.15) {
  if (!audio || muted) return;
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime;
  o.type = hz > 400 ? "sine" : "sawtooth";
  o.frequency.setValueAtTime(hz, t);
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  v.gain.setValueAtTime(0.055, t);
  v.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(v);
  v.connect(audio.destination);
  o.start();
  o.stop(t + duration);
}
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const btn = (action, text, css = "") =>
  '<button class="' +
  css +
  '" data-action="' +
  action +
  '">' +
  text +
  "</button>";
const cost = () => 400 * (save.level + 1);
function ui(content, overlay = false) {
  screen.className = overlay ? "overlay" : content ? page : "";
  screen.innerHTML = content;
  createIcons({ icons });
  screen
    .querySelector("[data-action=inspect]")
    ?.setAttribute("aria-pressed", String(inspect));
}
function menu(tab = "home") {
  page = tab;
  const build = builds[save.kit];
  const home = tab === "home",
    garage = tab === "garage";
  const title = home
    ? '<div class="slab brand">' +
      '<img src="/gate.png" alt="">NITROCLASH</div>'
    : btn("home", icon("chevron-left") + tab, "brand");
  let content = "";
  if (home) {
    content =
      '<div class="row"><h1>' +
      build.name +
      '</h1><span class="badge">LV ' +
      (save.level + 1) +
      "</span></div>" +
      ["race", "pure", "deathmatch"]
        .map(
          (m) =>
            '<button class="mode ' +
            (mode === m ? "selected" : "") +
            '" aria-pressed="' +
            (mode === m) +
            '" style="--img:url(/' +
            (m === "pure" ? "race" : m) +
            '-v1.png)" data-action="' +
            m +
            '">' +
            icon(m === "race" ? "rocket" : m === "pure" ? "flag" : "skull") +
            (m === "race"
              ? "<span>Combat Race<small>Skull Pass</small></span>"
              : m === "pure"
                ? "<span>Pure Race<small>Skull Pass · No weapons</small></span>"
                : "<span>Deathmatch<small>Dust City</small></span>") +
            "</button>",
        )
        .join("") +
      "<small>" +
      (mode !== "deathmatch"
        ? "" +
          laps +
          " laps · 8 drivers · " +
          ((length * laps) / 1000).toFixed(2) +
          " km"
        : "Free for all · 10 KOs · 02:30") +
      "</small>" +
      btn("play", "Play " + icon("chevrons-right"), "gold");
  } else if (garage) {
    content =
      '<div class="row"><h2>' +
      build.name +
      '</h2><span class="badge">LV ' +
      (save.level + 1) +
      '</span></div><small>V6 &nbsp; / &nbsp; Drag to rotate</small><div class="swatches">' +
      save.owned
        .map(
          (i) =>
            '<button aria-label="Paint ' +
            i +
            '" data-action="paint' +
            i +
            '" style="background:' +
            colors[i] +
            '">' +
            (save.paint === i ? icon("check") : "") +
            "</button>",
        )
        .join("") +
      '</div><div class="specs"><div class="row">Engine <em>' +
      ((49 + build.speed + save.level) * 3.6).toFixed(0) +
      ' km/h</em></div><div class="row">Machine Gun <em>' +
      (build.damage + save.level * 0.4).toFixed(1) +
      " DMG</em></div></div>" +
      btn(
        "upgrade",
        save.level === 5 ? "Max level" : "Upgrade " + icon("coins") + cost(),
        "gold",
      ) +
      "<small>Solo upgrades · Equal stats online</small>";
  } else {
    content =
      "<h2>Neon Rebels</h2><small>" +
      Object.keys(save.medals || {}).length +
      "/12 medals · " +
      save.xp +
      " XP</small>" +
      btn(
        "pass",
        icon("gift") +
          (save.owned.includes(3)
            ? "Crimson claimed"
            : save.xp >= 450
              ? "Claim Crimson"
              : "Crimson • 450 XP"),
      ) +
      [4, 5, 6, 7]
        .map((i, j) =>
          btn(
            "buy" + i,
            '<b style="color:' +
              colors[i] +
              '">●</b>' +
              ["Violet", "Gold", "Ice", "Blue"][j] +
              (save.owned.includes(i) ? " ✓" : " · 600"),
          ),
        )
        .join("");
  }
  ui(
    '<div class="line">' +
      title +
      '<div class="actions"><div class="slab">' +
      icon("coins") +
      save.coins +
      '</div><button aria-label="Sound" data-action="sound">' +
      icon(muted ? "volume-x" : "volume-2") +
      "</button>" +
      (document.fullscreenEnabled
        ? '<button aria-label="Fullscreen" data-action="full">' +
          icon("maximize") +
          "</button>"
        : "") +
      '</div></div><div class="panel">' +
      content +
      '</div><div class="bottom">' +
      (home
        ? btn("garage", icon("wrench") + " Garage") +
          btn("shop", icon("shopping-cart") + " Shop") +
          (import.meta.env.MODE === "public"
            ? '<a class="exit-site" href="https://nitroclash.net/">' +
              icon("chevron-left") +
              " Site</a>"
            : btn("lan", icon("users") + " LAN"))
        : btn("rotate", icon("rotate-3d") + " Rotate") +
          (garage
            ? btn("kits", icon("layers") + " Body kits")
            : btn("career", icon("flag") + " Career")) +
          (garage
            ? btn("inspect", icon("scan") + (inspect ? " Reset" : " Inspect"))
            : "")) +
      "</div>",
  );
  if (!home && garage && (save.level >= 5 || save.coins < cost()))
    $("[data-action=upgrade]").disabled = true;
}
function modal(title, body) {
  ui(
    '<section class="panel"><h1>' + title + "</h1>" + body + "</section>",
    true,
  );
}
function disconnect() {
  const s = socket;
  socket = null;
  online = false;
  if (s) s.close();
}
const poses = poseBuffer();
const replay = createReplay();
let replayStart = null;
function home() {
  replay.clear();
  replayStart = null;
  disconnect();
  playing = paused = false;
  id = 0;
  sim = null;
  hud.hidden = true;
  resetControls();
  menu();
}
function play() {
  replay.clear();
  replayStart = null;
  audioOn();
  if (!online) {
    id = 0;
    sim = create(mode, [0], save.level, save.kit);
  }
  aim = use = 0;
  hud.classList.toggle("pure", sim.pure);
  playing = true;
  paused = false;
  resetControls();
  acc = 0;
  lastEffect = 0;
  until = 0;
  hud.hidden = false;
  ui("");
  last = performance.now();
}
function pause() {
  if (!playing || paused) return;
  resetControls();
  paused = true;
  hud.hidden = true;
  if (online) send({ keys: {} });
  modal(
    online ? "Live match" : "Paused",
    "<p>← → Steer · ↓ Brake · Shift Drift</p><p>Space Nitro · F Fire · Q Power · J/L Aim · Esc Pause</p><small>" +
      (online
        ? "Match continues while away"
        : "Auto throttle · Hold brake to reverse in Dust City") +
      "</small>" +
      btn("resume", "Resume", "gold") +
      btn("graphics", "Graphics · " + save.graphics) +
      btn("sensitivity", "Steering · " + (save.sensitivity || 100) + "%") +
      btn("hand", save.rightStick ? "Joystick · Right" : "Joystick · Left") +
      (online ? "" : btn("play", "Restart")) +
      btn("home", "Exit to garage"),
  );
}
function results() {
  paused = false;
  playing = false;
  resetControls();
  hud.hidden = true;
  const list = rank(sim),
    place = list.indexOf(sim.cars[id]) + 1;
  const result = settle(save, sim, id, place);
  store();
  disconnect();
  tone(520, 1250, 0.6);
  showScore(list, place, result);
}
function showScore(
  list,
  place,
  { reward, xp, unlocked, record, metric, completed },
) {
  modal(
    place === 1 ? "Victory" : "Place " + place + " / 8",
    list
      .slice(0, 3)
      .map(
        (c, i) =>
          '<div class="row"><em>' +
          (i + 1) +
          " • " +
          c.name +
          "</em>" +
          (sim.race
            ? c.finished
              ? c.finished.toFixed(2) + " s"
              : "DNF"
            : c.kills + " KO") +
          "</div>",
      )
      .join("") +
      (completed
        ? '<small class="race-record">' +
          (record ? "New best · " : "You · ") +
          (sim.race ? metric.toFixed(2) + " s" : metric + " KO") +
          (unlocked.length ? " · " + unlocked.join(" + ") : "") +
          "</small>"
        : "") +
      '<div class="slab">' +
      icon("coins") +
      "+" +
      reward +
      " &nbsp; +" +
      xp +
      " XP</div>" +
      btn("home", "Continue", "gold") +
      (replay.duration > 0.5 ? btn("replay", "Watch replay") : ""),
  );
  screen.classList.add("results");
}
function send(data) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(data));
}
function lobby() {
  disconnect();
  const s = (socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/squad",
  ));
  modal("Connecting", btn("home", "Cancel"));
  s.onopen = () => send({ join: mode, kit: save.kit, paint: save.paint });
  s.onmessage = (e) => {
    if (socket !== s) return;
    const d = JSON.parse(e.data);
    if (d.error) {
      disconnect();
      modal("Room busy", btn("home", "Back"));
      return;
    }
    if (d.lobby) {
      id = d.id;
      modal(
        "LAN • " + mode,
        d.players
          .map(
            (a) =>
              '<div class="row">' +
              a.name +
              "<em>" +
              builds[a.kit].name +
              "</em></div>",
          )
          .join("") +
          "<p>" +
          d.lobby +
          " / 4 • You are " +
          d.name +
          "</p><small>Open the LAN link on the same Wi-Fi. Bots fill the grid.</small>" +
          (d.host
            ? btn("start", "Start match", "gold")
            : "<strong>Waiting for host</strong>") +
          btn("home", "Leave"),
      );
      return;
    }
    if (d.game) {
      sim = d.game;
      if (!online) {
        online = true;
        play();
      }
      if (sim.over) results();
    }
  };
  s.onclose = () => {
    if (socket === s) {
      home();
      modal(
        "Disconnected",
        "<p>Use the local game server for LAN.</p>" + btn("home", "Back"),
      );
    }
  };
}
screen.onclick = async (e) => {
  const a = e.target.closest("button")?.dataset.action;
  if (!a) return;
  audioOn();
  tone(660, 380, 0.07);
  if (a === "full") {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
    return;
  }
  if (a === "replay") {
    replayStart = performance.now();
    screen.classList.add("watching");
    $("#exitReplay").hidden = false;
    $("#exitReplay").focus();
    return;
  }
  if (a === "sensitivity") {
    save.sensitivity = { 80: 100, 100: 120, 120: 80 }[save.sensitivity || 100];
    store();
    e.target.closest("button").textContent =
      "Steering · " + save.sensitivity + "%";
    return;
  }
  if (a === "hand") {
    save.rightStick = !save.rightStick;
    hud.classList.toggle("mirrored", save.rightStick);
    e.target.closest("button").textContent = save.rightStick
      ? "Joystick · Right"
      : "Joystick · Left";
    store();
    return;
  }
  if (a === "graphics") {
    save.graphics =
      profiles[(profiles.indexOf(save.graphics) + 1) % profiles.length];
    store();
    e.target.closest("button").textContent = "Graphics · " + save.graphics;
    return;
  }
  if (a === "inspect") {
    inspect = !inspect;
    const button = e.target.closest("button");
    button.lastChild.textContent = inspect ? " Reset" : " Inspect";
    button.setAttribute("aria-pressed", String(inspect));
    return;
  }
  if (a === "home") {
    inspect = false;
    return home();
  }
  if (a === "play") return play();
  if (a === "resume") {
    paused = false;
    hud.hidden = false;
    ui("");
    last = performance.now();
    return;
  }
  if (a === "lan") return lobby();
  if (a === "start") return send({ start: true });
  if (a === "sound") muted = !muted;
  if (a === "race" || a === "pure" || a === "deathmatch") mode = a;
  if (a === "garage" || a === "shop") page = a;
  if (a === "career") {
    const rows = [
      ["race", "Combat Race"],
      ["pure", "Pure Race"],
      ["arena", "Deathmatch"],
    ]
      .map(([key, name]) => {
        const score = save.records?.[key];
        const best = Number.isFinite(score)
          ? key === "arena"
            ? score + " KO"
            : score.toFixed(2) + " s"
          : "—";
        const goals = [
          ["Podium", "Top 3"],
          ["Champion", "Win"],
          ...(key === "arena"
            ? [
                ["Hunter", "5 KO"],
                ["Ace", "10 KO"],
              ]
            : [
                ["Airtime", "2 landings"],
                ["Precision", "3 perfect drifts"],
              ]),
        ];
        return (
          '<section class="licence"><div class="row">' +
          name +
          "<em>" +
          best +
          "</em></div><div>" +
          goals
            .map(([title, desc]) => {
              const won = save.medals?.[key + "-" + title];
              return (
                '<span class="' +
                (won ? "won" : "") +
                '">' +
                (won ? "✓ " : "○ ") +
                desc +
                "</span>"
              );
            })
            .join("") +
          "</div></section>"
        );
      })
      .join("");
    modal(
      "Career",
      rows +
        "<small>Per event · Each new medal earns 100 coins + 50 XP</small>" +
        btn("shop", "Back to shop", "gold"),
    );
    $("[data-action=shop]").focus({ preventScroll: true });
    return;
  }
  if (a === "kits") {
    modal(
      "Havoc • Build",
      builds
        .map((b, i) =>
          btn(
            "kit" + i,
            b.name +
              " · " +
              Math.round((49 + b.speed) * 3.6) +
              " km/h · " +
              b.hp +
              " HP",
            i === save.kit ? "selected" : "",
          ),
        )
        .join("") + btn("garage", "Back"),
    );
    return;
  }
  if (a.startsWith("kit")) {
    save.kit = Number(a.slice(-1));
    page = "garage";
  }
  if (a === "rotate") rotation += Math.PI / 2;
  if (a.startsWith("paint")) save.paint = Number(a.slice(-1));
  if (a === "upgrade" && save.coins >= cost() && save.level < 5) {
    save.coins -= cost();
    save.level++;
  }
  if (a === "pass" && save.xp >= 450 && !save.owned.includes(3))
    save.owned.push(3);
  if (a.startsWith("buy")) {
    let i = Number(a.slice(-1));
    if (!save.owned.includes(i) && save.coins >= 600) {
      save.owned.push(i);
      save.coins -= 600;
    }
    if (save.owned.includes(i)) save.paint = i;
    else
      return modal(
        "Need coins",
        "<p>Earn " +
          (600 - save.coins) +
          " more coins by finishing a match.</p>" +
          btn("shop", "Shop"),
      );
  }
  store();
  menu(page);
};
$("#pause").onclick = pause;
canvas.onpointerdown = (e) => {
  if (!sim) {
    canvas.setPointerCapture(e.pointerId);
    drag = e.clientX;
  }
};
canvas.onpointermove = (e) => {
  if (drag != null) {
    rotation += (drag - e.clientX) * 0.009;
    drag = e.clientX;
  }
};
canvas.onlostpointercapture = () => (drag = null);
// One steering pointer owns the stick until release, even outside the pad.
const stick = $("#steering");
let driver = null,
  analog = 0;
function moveStick(e) {
  if (e.pointerId !== driver?.id) return;
  const offset = Math.max(
    -1,
    Math.min(1, (e.clientX - driver.x) / driver.travel),
  );
  const t = Math.max(0, (Math.abs(offset) - 0.09) / 0.91);
  analog = Math.sign(offset) * t * (0.65 + 0.35 * t);
  stick.style.setProperty("--throw", offset * 33 + "%");
  stick.setAttribute("aria-valuenow", Math.round(analog * 100));
}
function releaseStick(e) {
  if (!driver || (e && e.pointerId !== driver.id)) return;
  const { id } = driver;
  driver = null;
  analog = 0;
  stick.style.removeProperty("--throw");
  stick.setAttribute("aria-valuenow", "0");
  stick.classList.remove("held");
  showKeyboardTurn();
  if (stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
}
function resetControls() {
  releaseStick();
  keys.clear();
  aim = 0;
  showKeyboardTurn();
  for (const b of hud.querySelectorAll(".down")) b.classList.remove("down");
}
stick.onpointerdown = (e) => {
  if (e.button !== 0 || driver || !playing || paused) return;
  const rect = stick.getBoundingClientRect();
  stick.setPointerCapture(e.pointerId);
  driver = {
    id: e.pointerId,
    x: rect.left + rect.width / 2,
    travel: rect.width * 0.33,
  };
  stick.classList.add("held");
  moveStick(e);
};
stick.onpointermove = moveStick;
stick.onpointerup =
  stick.onpointercancel =
  stick.onlostpointercapture =
    releaseStick;
window.addEventListener("resize", () => releaseStick());

for (const b of document.querySelectorAll("[data-code]")) {
  const k = b.dataset.code;
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    if (k === "KeyF") {
      fireX = e.clientX;
      aim = 0;
    }
    keys.add(k);
    b.classList.add("down");
  };
  if (k === "KeyF")
    b.onpointermove = (e) => {
      if (b.hasPointerCapture(e.pointerId))
        aim = Math.max(-1, Math.min(1, (e.clientX - fireX) / 72));
    };
  b.onlostpointercapture =
    b.onpointercancel =
    b.onpointerup =
      () => {
        if (k === "KeyF") aim = 0;
        keys.delete(k);
        b.classList.remove("down");
      };
}
window.addEventListener("keydown", (e) => {
  if (replayStart !== null && e.code === "Escape") return endReplay();
  if (!playing && e.code === "Escape" && $(".licence")) {
    menu("shop");
    $("[data-action=career]").focus();
    return;
  }
  if (!playing) return;
  if (e.code === "Escape" && !e.repeat) {
    if (paused) $("[data-action=resume]").click();
    else pause();
    return;
  }
  if (paused) return;
  if (!e.repeat && e.code === "KeyQ") selector.click();
  if (["Space", "ArrowLeft", "ArrowRight", "ArrowDown"].includes(e.code))
    e.preventDefault();
  keys.add(e.code);
  showKeyboardTurn();
});
function showKeyboardTurn() {
  if (driver) return;
  const value = controls().steer;
  stick.style.setProperty("--throw", value * 33 + "%");
  stick.setAttribute("aria-valuenow", value * 100);
}
window.onkeyup = (e) => {
  keys.delete(e.code);
  showKeyboardTurn();
};
window.onblur = resetControls;
document.onvisibilitychange = () => {
  if (document.hidden) {
    pause();
    audio?.suspend();
  } else {
    audio?.resume();
    last = performance.now();
  }
};
function controls() {
  const down = (...names) => names.some((n) => keys.has(n));
  return {
    steer: driver
      ? Math.sign(analog) *
        Math.abs(analog) ** (100 / (save.sensitivity || 100))
      : Number(down("KeyD", "ArrowRight")) - Number(down("KeyA", "ArrowLeft")),
    boost: down("Space"),
    use,
    aim: aim || 0.65 * (Number(down("KeyL")) - Number(down("KeyJ"))),
    fire: down("KeyF"),
    drift: down("ShiftLeft", "ShiftRight"),
    brake: down("ArrowDown", "KeyS"),
  };
}
const path = Array.from({ length: 180 }, (_, i) => point((i * length) / 180));
function display() {
  const c = sim.cars[id],
    t = sim.t;
  $("#place").textContent = sim.race
    ? rank(sim).indexOf(c) + 1 + "/8"
    : c.kills + "/10";
  $("#lap").textContent = sim.race
    ? "LAP " +
      Math.min(laps, Math.max(1, 1 + Math.floor(c.d / length))) +
      "/" +
      laps
    : new Date(Math.max(0, 150 - t) * 1000).toISOString().slice(14, 19);
  $("#speed").textContent = Math.round(Math.abs(c.v) * 3.6) + " KM/H";
  $("#lap").classList.toggle("final", sim.race && c.d >= (laps - 1) * length);
  $("#speed").dataset.gear = c.v < 0 ? "R" : c.gear;
  const rev = Math.max(
    0,
    Math.min(1, (Math.abs(c.v) - (c.gear - 1) * 11) / 11),
  );
  $("#rev").style.transform = "scaleX(" + rev + ")";
  $("#rev").classList.toggle("limit", rev > 0.88);
  $("#nitro").style.transform = "scaleX(" + c.nitro / 100 + ")";
  $("#health").style.transform = "scaleX(" + c.hp / c.maxHp + ")";
  const release =
    c.drift &&
    c.chain >= driftWindow[0] &&
    c.chain <= driftWindow[1] &&
    c.grace > 0.3;
  $("#meters").classList.toggle("release", release);
  $("#meters").style.setProperty(
    "--tier",
    c.chain > 1.8
      ? "#d484ff"
      : c.chain > 1.12
        ? "#63caff"
        : c.chain > 0.42
          ? "#ff8229"
          : "#ffe345",
  );
  $("#timing").hidden = !c.drift || !c.chain;
  $("#timing").value = Math.min(1, c.chain / driftWindow[0]);
  ctx.clearRect(0, 0, 150, 108);
  ctx.save();
  ctx.translate(75, 54);
  if (sim.race) {
    ctx.scale(0.29, 0.29);
    ctx.translate(0, -160);
    ctx.beginPath();
    for (const p of path) ctx.lineTo(p.x, p.z);
    ctx.closePath();
    ctx.strokeStyle = "#ddd";
    ctx.lineWidth = 8;
    ctx.stroke();
    for (const route of [jump, ridge]) {
      const p = point(route.start, route.lane);
      ctx.fillStyle = "#37faff";
      ctx.fillRect(p.x - 8, p.z - 8, 16, 16);
    }
  } else {
    ctx.scale(0.28, 0.28);
    ctx.fillStyle = "#8a7972";
    for (const b of buildings) ctx.fillRect(b.x - 11, b.z - 11, 22, 22);
  }
  ctx.fillStyle = "#ffda11";
  for (const pickup of sim.drops)
    if (!pickup.wait) ctx.fillRect(pickup.x - 5, pickup.z - 5, 10, 10);
  for (const a of [...sim.cars, c]) {
    if (a.dead || a.finished) continue;
    ctx.beginPath();
    ctx.arc(a.x, a.z, a === c ? 19 : 11, 0, 7);
    ctx.fillStyle = a === c ? "#ffda11" : "#ff3345";
    ctx.fill();
  }
  ctx.restore();
  $("#reticle").dataset.hit = sim.events.some(
    (e) => e.id === id && e.type === "spark" && t - e.t < 0.13,
  )
    ? "1"
    : "0";
  for (const e of sim.events)
    if (e.t > lastEffect && (e.id === id || e.to === id)) {
      if (e.type === "final") {
        message = "FINAL LAP";
        until = t + 1.6;
        tone(360, 890, 0.36);
        continue;
      }
      if (e.type === "close") {
        message = "CLOSE PASS +6";
        until = t + 0.58;
        continue;
      }
      if (e.type === "crate") {
        message = powers[c.weapon] || "POWER";
        until = t + 0.8;
        tone(650, 1200, 0.15);
        continue;
      }
      if (e.type === "spark") {
        if (e.id === id) {
          $("#reticle").dataset.hit = "1";
          buzz(10);
          tone(1320, 730, 0.045);
        } else tone(142, 67, 0.09);
        continue;
      }
      if (["landing", "perfect", "kill"].includes(e.type)) {
        if (e.id === id) {
          message =
            e.type === "landing"
              ? "CLEAN LANDING +18"
              : e.type === "perfect"
                ? "PERFECT DRIFT +9"
                : "TAKEDOWN +24";
          tone(470, 1050, 0.19);
          until = t + 0.86;
          buzz(26);
        }
        continue;
      }
      if (e.type === "ram") {
        if (e.id === id) {
          message = "TAKEDOWN +24";
          until = t + 1.25;
          buzz(55);
        }
        continue;
      }
      if (["mine", "rocket", "emp", "detonate"].includes(e.type)) {
        if (e.type === "detonate" && audio && !muted)
          weaponReport(audio, noise.buffer, true);
        tone(e.type === "emp" ? 920 : 152, 38, 0.4);
        buzz(24);
        continue;
      }
      if (
        e.type === "impact" ||
        e.type === "blast" ||
        (e.type === "shot" && e.to === id)
      )
        buzz(42);
      if (e.type === "shot") {
        tone(162, 47, 0.085);
        if (!muted && audio) weaponReport(audio, noise.buffer, false);
      } else {
        tone(
          e.type === "nitro" || e.type === "repair" ? 660 : 120,
          e.type === "nitro" || e.type === "repair" ? 930 : 19,
          0.32,
        );
        if (e.type !== "impact") {
          message =
            e.type === "repair"
              ? "SHIELD +"
              : e.type === "nitro"
                ? "NITRO +"
                : "WRECKED";
          until = t + 0.7;
        }
      }
    }
  lastEffect = t;
  const title = $("#gridTitle");
  title.hidden = t >= -0.58;
  if (!title.hidden) {
    title.textContent = sim.race ? "SKULL PASS" : "DUST CITY";
    title.style.setProperty(
      "--grid",
      reduce.matches ? 1 : Math.max(0, (t + 3) / 2.42),
    );
  }
  const threat = $("#threat");
  let nearest = Infinity,
    bearing = "";
  if (!c.dead)
    for (const missile of sim.ordnance) {
      if (missile.mine || missile.id === id || missile.aim !== id) continue;
      const x = missile.x - c.x,
        z = missile.z - c.z;
      const distance = Math.hypot(x, z);
      if (distance >= nearest) continue;
      nearest = distance;
      const side = z * Math.cos(c.h) - x * Math.sin(c.h);
      const forward = x * Math.cos(c.h) + z * Math.sin(c.h);
      bearing =
        Math.abs(side) > Math.abs(forward)
          ? side > 0
            ? "RIGHT"
            : "LEFT"
          : forward > 0
            ? "AHEAD"
            : "BEHIND";
    }
  threat.hidden = !bearing;
  if (bearing && threat.dataset.direction !== bearing) {
    threat.dataset.direction = bearing;
    threat.textContent = "MISSILE · " + bearing;
  }
  const route = $("#route");
  let hint = "";
  if (sim.race && t > 0 && !c.dead && !c.finished) {
    const at = c.d % length;
    const final = c.d >= (laps - 1) * length;
    if (final)
      for (const [i, gate] of gates.entries()) {
        if (!sim.broken[i] && gate.d > at && gate.d - at < 92)
          hint =
            gate.lane < 0 ? "BARRIER · KEEP RIGHT ›" : "‹ KEEP LEFT · BARRIER";
      }
    for (const ramp of [jump, ridge])
      if (ramp.start > at && ramp.start - at < 80)
        hint = ramp === ridge ? "HIGH JUMP ›" : "‹ RAMP";
    if (c.lift > 0.3 && !c.onRamp) hint = "AIR · " + c.lift.toFixed(1) + " M";
  }
  route.hidden = !hint;
  if (hint !== route.textContent) route.textContent = hint;
  route.classList.toggle("warning", hint.includes("BARRIER"));
  hud.style.setProperty(
    "--rush",
    Math.min(1, Math.max(0, (c.v - 43) / 36) + (c.boost ? 0.28 : 0)),
  );
  const notice = $("#notice");
  notice.classList.toggle("counting", t < 0);
  if (t < 0) notice.dataset.lights = Math.ceil(-t);
  notice.textContent =
    t < 0
      ? Math.ceil(-t)
      : t < 0.7
        ? "GO!"
        : c.finished
          ? "FINISHED"
          : c.dead
            ? "RESPAWNING"
            : until > t
              ? message
              : "";
  hud.classList.toggle("boost", c.boost && !c.dead);
  hud.classList.toggle("danger", c.hp < c.maxHp * 0.3);
  hud.classList.toggle(
    "drifting",
    !!(c.chain || c.stage || c.kick || c.draft) && !c.dead,
  );
  $("#meters").dataset.chain = release
    ? "RELEASE!"
    : c.stage
      ? "NITRO " + ["", "I", "II", "III"][c.stage]
      : c.kick
        ? "DRIFT BOOST"
        : c.draft && !c.chain
          ? "SLIPSTREAM"
          : "DRIFT ×" + (1 + Math.floor(c.chain));
  const wait = Math.ceil((sim.race ? 8 : 2) - t);
  const status = c.jam
    ? "EMP"
    : c.overheat
      ? "COOL"
      : wait > 0
        ? "SAFE " + Math.min(sim.race ? 8 : 2, wait)
        : "FIRE";
  $("#fireLabel").textContent = status;
  $("#armor").textContent = Math.ceil(c.hp) + " HP";
  $("#armor").style.setProperty("--life", (100 * c.hp) / c.maxHp + "%");
  $("#gunHeat").style.transform = "scaleX(" + c.warm + ")";
  const label = c.ammo ? powers[c.weapon] + " ×" + c.ammo : "◇  Collect";
  if (selector.textContent !== label) selector.textContent = label;
  selector.disabled =
    !c.ammo ||
    !!c.jam ||
    wait > 0 ||
    !!c.timers[1] ||
    (c.weapon === 4 && c.aim < 0);
  selector.style.setProperty(
    "--ready",
    c.weapon === 4
      ? Math.min(100, (c.lockTime * 100) / 0.65) + "%"
      : c.ammo
        ? "100%"
        : "0%",
  );
  const activePower = [
    ["Shield", c.shield],
    ["Assist", c.assist],
    ["Overdrive", c.drive],
    ["Smoke", c.smoke],
  ].find((a) => a[1] > 0);
  $("#effect").textContent = activePower
    ? activePower[0] + " " + Math.ceil(activePower[1])
    : "";
  const incoming = $("#incoming");
  incoming.hidden =
    c.incoming == null || t - c.lastDamage > 0.55 || c.dead > 0 || sim.pure;
  if (!incoming.hidden) {
    incoming.style.transform =
      "translate(-50%,-50%) rotate(" + (c.incoming - c.h) + "rad)";
    incoming.style.opacity = Math.min(1, (0.55 - t + c.lastDamage) * 3);
  }
  hud.classList.toggle("hit", c.hit > 0 || !incoming.hidden);
  if (gain && !muted) {
    const rev =
      45 +
      Math.abs(c.v) * 1.21 +
      Math.max(0, Math.abs(c.v) - (c.gear - 1) * 11) * 3.8 +
      7 * c.stage -
      125 * c.shift;
    engine.frequency.setTargetAtTime(rev, audio.currentTime, 0.048);
    exhaust.frequency.setTargetAtTime(rev * 0.503, audio.currentTime, 0.031);
    induction.frequency.setTargetAtTime(
      240 + rev * 3 + c.stage * 460 + (c.drift ? 490 : 0),
      audio.currentTime,
      0.06,
    );
  }
}
let lastSend = 0,
  lastEffect = 0,
  previousView = "",
  orbit = 0.24;
function endReplay() {
  replayStart = null;
  screen.classList.remove("watching");
  $("#exitReplay").hidden = true;
  screen.querySelector("[data-action=replay]")?.focus();
  previousView = "";
}
$("#exitReplay").onclick = endReplay;
function loop(now) {
  const dt = Math.min(0.12, Math.max(0, (now - last) * 0.001));
  last = now;
  const active = playing && !paused;
  if (scoreAudio)
    scoreAudio(active ? sim : null, active ? sim.cars[id] : null, muted);
  if (roadGain) {
    const c = active ? sim.cars[id] : null;
    roadGain.gain.setTargetAtTime(
      !muted && c && !c.dead && c.lift < 0.15
        ? Math.min(1, Math.abs(c.v) / 24) *
            (c.drift ? 0.19 : c.dirt ? 0.11 : 0.023)
        : 0,
      audio.currentTime,
      0.05,
    );
    noise.playbackRate.setTargetAtTime(
      c?.dirt ? 0.46 : c?.drift ? 1.26 : 0.83,
      audio.currentTime,
      0.06,
    );
  }
  if (gain)
    gain.gain.setTargetAtTime(
      active && !muted ? 0.065 : 0,
      audio.currentTime,
      0.08,
    );
  if (active) {
    if (online) {
      if (now - lastSend > 32) {
        send({ keys: controls() });
        lastSend = now;
      }
    } else {
      acc += dt;
      while (acc >= step) {
        poses.capture(sim);
        tick(sim, { 0: controls() });
        replay.record(sim);
        acc -= step;
      }
    }
    display();
    if (sim.over) results();
  }
  const palette =
    sim?.cars.map((c) => colors[c.paint ?? c.id]) ?? colors.slice();
  palette[id] = colors[save.paint];
  const targetAngle = rotation + (page === "garage" ? 0.47 : 0);
  orbit =
    reduce.matches || drag !== null || Math.abs(targetAngle - orbit) < 0.001
      ? targetAngle
      : orbit + (targetAngle - orbit) * (1 - Math.exp(-dt * 7));
  const close = page === "garage" && inspect ? 1 : 0;
  zoom =
    reduce.matches || Math.abs(close - zoom) < 0.001
      ? close
      : zoom + (close - zoom) * (1 - Math.exp(-dt * 7));
  const view = [
    zoom,
    orbit,
    save.paint,
    save.kit,
    innerWidth,
    innerHeight,
  ].join(",");
  if (replayStart !== null) {
    const elapsed = (now - replayStart) * 0.001 * (reduce.matches ? 1 : 0.75);
    const snap = replay.sample(elapsed);
    if (!snap) endReplay();
    else
      render(
        snap,
        id,
        orbit,
        palette,
        dt,
        reduce.matches,
        save.kit,
        zoom,
        save.graphics,
        elapsed / replay.duration,
      );
  }
  if (replayStart === null && !paused && (playing || previousView !== view))
    render(
      online ? sim : poses.read(sim, acc / step),
      id,
      orbit,
      palette,
      dt,
      reduce.matches,
      save.kit,
      zoom,
      save.graphics,
    );
  previousView = playing ? "" : view;
  frame = requestAnimationFrame(loop);
}
canvas.addEventListener("webglcontextlost", () => {
  cancelAnimationFrame(frame);
  pause();
  modal("Graphics interrupted", btn("reload", "Reload"));
  screen.onclick = () => location.reload();
});
world(canvas)
  .then((draw) => {
    render = draw;
    menu(
      new URLSearchParams(location.search).get("garage") === "1"
        ? "garage"
        : "home",
    );
    loop(performance.now());
  })
  .catch((err) => {
    console.error(err);
    modal(
      "Could not load 3D",
      "<p>Check WebGL 2 and reload.</p>" + btn("reload", "Retry"),
    );
    screen.onclick = () => location.reload();
  });
