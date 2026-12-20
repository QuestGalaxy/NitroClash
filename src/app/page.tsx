"use client";

import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Flag,
  Gamepad2,
  Menu,
  Play,
  Plus,
  Skull,
  X,
  Send,
  Instagram,
  Monitor,
  Smartphone,
} from "lucide-react";
import "./arena.css";

const game = "https://play.nitroclash.net/";
const modes = [
  {
    name: "Nitro Race",
    track: "Skull Pass",
    art: "race",
    slug: "race",
    Icon: Flag,
    detail:
      "Three laps through a volcanic canyon. Drift to charge your nitro and blast past seven rivals.",
  },
  {
    name: "Deathmatch",
    track: "Dust City",
    art: "city",
    slug: "deathmatch",
    Icon: Skull,
    detail:
      "Hunt rivals across open streets and desert ramps. Get 10 knockouts or lead when time runs out.",
  },
];
const questions = [
  [
    "Is NitroClash free to play?",
    "Yes. Pick a mode and hit Play. No download, account, wallet or NFT is required.",
  ],
  [
    "How do I drive?",
    "Acceleration is automatic. On mobile, drag the left joystick to steer and use the buttons on the right to brake, drift, boost and shoot. Tap the weapon name to switch. On desktop, use A/D, S, Shift, Space, F and Q respectively.",
  ],
  [
    "Can I play against friends?",
    "The public beta is single-player. Both modes put you up against seven computer-controlled drivers.",
  ],
  [
    "Where is my progress saved?",
    "Your garage, coins and upgrades stay in this browser on this device. Clearing site data will reset them. In-game coins have no cash value.",
  ],
  [
    "What do I need to play?",
    "Use a browser with WebGL 2 and hardware acceleration. For more room to steer on mobile, turn your phone sideways.",
  ],
];
const nav = [
  ["Overview", "#overview"],
  ["Game modes", "#modes"],
  ["Garage", "#garage"],
  ["FAQ", "#faq"],
  ["Collection", "/club"],
];
function Brand() {
  return (
    <a className="brandmark" href="/" aria-label="NitroClash home">
      <img src="/img/favicon.png" alt="" width="45" height="45" />{" "}
      <span>
        Nitro<b>Clash</b>
      </span>
    </a>
  );
}
function Launch() {
  return (
    <a href={game} className="launch">
      <Gamepad2 strokeWidth={2.6} />
      Play Free
      <ChevronRight strokeWidth={3} />
    </a>
  );
}
export default function Home() {
  const [open, setOpen] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  function watch() {
    modal.current?.showModal();
    video.current?.play().catch(() => {});
  }
  return (
    <main
      className="arena"
      id="overview"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <header className="mast">
        <Brand />
        <nav id="site-nav" className={open ? "expanded" : ""} aria-label="Main">
          {nav.map(([name, href]) => (
            <a key={href} onClick={() => setOpen(false)} href={href}>
              {name}
              {href === "/club" && <ArrowUpRight size={15} />}
            </a>
          ))}
        </nav>
        <Launch />
        <button
          className="toggleNav"
          aria-controls="site-nav"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </header>
      <section className="splash" onClick={() => setOpen(false)}>
        <img
          className="cover"
          src="/arena/havoc.webp"
          alt=""
          fetchPriority="high"
        />
        <div className="pitch">
          <div className="eyeline">
            <i /> Combat racing <span>/</span> Open beta
          </div>
          <h1 aria-label="NitroClash">
            Nitro
            <br />
            <em>Clash</em>
          </h1>
          <p>Race hard. Hit harder.</p>
          <div className="ctas">
            <Launch />
            <button className="watch" onClick={watch}>
              <Play size={18} fill="currentColor" /> Watch gameplay
            </button>
          </div>
          <div className="supported">
            <Monitor size={16} />
            <Smartphone size={14} /> Mobile &amp; desktop <span /> No download
          </div>
        </div>
        <a className="tagline" href="#garage">
          <span>01</span> Havoc <ArrowUpRight size={17} />
        </a>
      </section>
      <section id="modes" className="blockNC">
        <div className="cutTitle">
          <i />
          <h2>Game modes</h2>
          <div />
        </div>
        <div className="tracks">
          {modes.map(({ name, detail, slug, art, Icon, track }) => (
            <a key={name} href={game + "?mode=" + slug} className="track">
              <img loading="lazy" src={"/arena/" + art + ".webp"} alt="" />
              <div className="trackInfo">
                <small>
                  <Icon size={19} />
                  {track}
                </small>
                <h3>{name}</h3>
                <p>{detail}</p>
              </div>
              <ArrowRight className="enter" />
            </a>
          ))}
        </div>
      </section>
      <section className="rig blockNC" id="garage">
        <img
          loading="lazy"
          src="/arena/rig.webp"
          alt="Havoc with hood-mounted guns, roof rockets and pink wheels"
        />
        <div>
          <div className="eyeline">
            <i /> The garage
          </div>
          <h2>Meet Havoc</h2>
          <p>
            Switch from machine guns to guided rockets, drop a mine or fire an
            EMP to shut down nearby rivals. Spend race coins on paint and
            upgrades.
          </p>
          <a className="launch" href={game + "?garage=1"}>
            Open garage <ArrowRight />
          </a>
        </div>
      </section>
      <section id="faq" className="faq blockNC">
        <div className="cutTitle">
          <i />
          <h2>Driver FAQ</h2>
          <div />
        </div>
        {questions.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <footer>
        <Brand />
        <a href="/club">Collection</a>
        <a href="/privacy-protocol">Privacy</a>
        <a href="/security-log">Security</a>
        <div>
          <a href="https://twitter.com/nitroclashnet" aria-label="X">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.9 2H22l-7.4 8.5L23 22h-6.7l-5.2-6.9L5 22H2l7.7-8.8L1.5 2h6.9l4.7 6.2L18.9 2Zm-1.4 18h1.8L7.3 3.9H5.4Z" />
            </svg>
          </a>
          <a href="https://t.me/nitroclash" aria-label="Telegram">
            <Send size={21} />
          </a>
          <a href="https://instagram.com/nitroclashnet" aria-label="Instagram">
            <Instagram size={21} />
          </a>
        </div>
      </footer>
      <dialog
        ref={modal}
        onClose={() => video.current?.pause()}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
        aria-label="Skull Pass gameplay"
      >
        <div>
          <button
            aria-label="Close video"
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
          <video
            ref={video}
            controls
            playsInline
            muted
            preload="none"
            src="/arena/skull-pass.mp4"
          />
          <strong>Skull Pass · Unity gameplay</strong>{" "}
          <a href={game}>Play browser version ↗</a>
        </div>
      </dialog>
    </main>
  );
}
