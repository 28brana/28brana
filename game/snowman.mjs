// Community snowman for the profile README.
//
//   node game/snowman.mjs render         redraw the SVGs and README section from state.json
//   node game/snowman.mjs play <login>   add the next piece for a GitHub user, then redraw
//
// "play" writes the bot's reply to game/reply.md for the workflow to post.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, "..");
const STATE = join(DIR, "state.json");
const README = join(ROOT, "README.md");
const REPO = process.env.GITHUB_REPOSITORY || "28brana/28brana";

const PIECES = [
  "bottom snowball",
  "middle snowball",
  "head",
  "coal eyes and smile",
  "carrot nose",
  "stick arms",
  "red scarf",
  "top hat",
];
const TOTAL = PIECES.length;
const RECENT = 8;

const THEMES = {
  dark: {
    sky: ["#0B1A30", "#24476B"], moon: "#EAF5FD", hill: "#1B3654", ground: "#2B5178",
    text: "#F4FAFF", sub: "#BFD8EC", accent: "#8FD0F7", flake: "#FFFFFF",
    body: "#EAF5FD", edge: "#9FC3DF", coal: "#10151C", carrot: "#F08A3C",
    stick: "#8A5A44", scarf: "#E0605A", hat: "#141A22", hatEdge: "#5F8DB3",
  },
  light: {
    sky: ["#E2F0FA", "#A9D0EC"], moon: "#FFF6DC", hill: "#C3DDEF", ground: "#FFFFFF",
    text: "#0E2C47", sub: "#1F4A6B", accent: "#1F78B4", flake: "#FFFFFF",
    body: "#FFFFFF", edge: "#6FA3C9", coal: "#1A1F27", carrot: "#E8772A",
    stick: "#6B4636", scarf: "#D0453F", hat: "#1A1F27", hatEdge: "#1A1F27",
  },
};

const load = () => JSON.parse(readFileSync(STATE, "utf8"));
const save = (s) => writeFileSync(STATE, JSON.stringify(s, null, 2) + "\n");

// ---------- game ----------

function play(state, login) {
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})(?:\[bot\])?$/.test(login)) {
    throw new Error(`not a GitHub login: ${login}`);
  }
  // A finished snowman stays up until the next visitor starts a new one.
  if (state.stage === TOTAL) {
    state.stage = 0;
    state.current = [];
  }
  const piece = PIECES[state.stage];
  state.stage += 1;
  state.current.push(login);
  state.recent = [{ login, piece }, ...state.recent].slice(0, RECENT);
  state.builders[login] = (state.builders[login] || 0) + 1;
  state.pieces += 1;

  const number = state.built + 1;
  let reply = `Thanks, @${login}! You added the **${piece}** to snowman #${number}.`;
  if (state.stage === TOTAL) {
    state.built += 1;
    const crew = [...new Set(state.current)].map((u) => `@${u}`).join(", ");
    reply += `\n\nThat was the last piece: snowman #${number} is finished. Built by ${crew}.`;
  } else {
    reply += ` Next up is the ${PIECES[state.stage]}.`;
  }
  reply += `\n\nSee it on the profile: https://github.com/${REPO.split("/")[0]}`;
  return reply;
}

// ---------- drawing ----------

// Every part is drawn with the snowman's base at (0, 0).
function part(i, t, ghost) {
  const g = ghost
    ? `fill="none" stroke="${t.accent}" stroke-width="2.5" stroke-dasharray="6 5"`
    : null;
  const solid = (fill, stroke = "none", w = 0) =>
    `fill="${fill}" stroke="${stroke}" stroke-width="${w}"`;
  switch (i) {
    case 0: return `<circle cy="-50" r="50" ${g || solid(t.body, t.edge, 2)}/>`;
    case 1: return `<circle cy="-125" r="37" ${g || solid(t.body, t.edge, 2)}/>`;
    case 2: return `<circle cy="-183" r="26" ${g || solid(t.body, t.edge, 2)}/>`;
    case 3: {
      const dots = [[-9, -190, 3.4], [9, -190, 3.4], [-10, -175, 2], [-5, -172, 2], [0, -171, 2], [5, -172, 2], [10, -175, 2],
        [0, -140, 3.4], [0, -125, 3.4], [0, -110, 3.4]];
      return dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${g || solid(t.coal)}/>`).join("");
    }
    case 4: return `<path d="M0 -186L30 -181L0 -177Z" ${g || solid(t.carrot)} stroke-linejoin="round"/>`;
    case 5: {
      const w = ghost ? 'stroke-width="3"' : 'stroke-width="5"';
      const s = `fill="none" stroke="${ghost ? t.accent : t.stick}" ${w} stroke-linecap="round"${ghost ? ' stroke-dasharray="6 5"' : ""}`;
      return `<path d="M-33 -135L-88 -168M-70 -157L-80 -180M-70 -157L-95 -152" ${s}/>` +
        `<path d="M33 -135L88 -170M71 -159L77 -184M71 -159L96 -157" ${s}/>`;
    }
    case 6: return `<path d="M-25 -164Q0 -154 25 -164L26 -152Q0 -142 -26 -152Z" ${g || solid(t.scarf)}/>` +
      `<path d="M10 -153L22 -153L26 -120L13 -118Z" ${g || solid(t.scarf)}/>`;
    case 7: return `<rect x="-30" y="-212" width="60" height="8" rx="3" ${g || solid(t.hat, t.hatEdge, 1.5)}/>` +
      `<rect x="-19" y="-250" width="38" height="40" rx="2" ${g || solid(t.hat, t.hatEdge, 1.5)}/>` +
      (ghost ? "" : `<rect x="-19" y="-220" width="38" height="7" fill="${t.scarf}"/>`);
  }
  return "";
}

const snowman = (stage, t, ghostNext) => {
  let out = "";
  for (let i = 0; i < stage; i++) out += part(i, t, false);
  if (ghostNext && stage < TOTAL) out += `<g class="pulse">${part(stage, t, true)}</g>`;
  return out;
};

function svg(state, theme) {
  const t = THEMES[theme];
  const W = 900, H = 440, GY = 400;
  const number = state.stage === TOTAL ? state.built : state.built + 1;
  const done = state.stage === TOTAL;

  // Finished snowmen stand in the distance, up to eight of them.
  const spots = [[95, 372], [190, 368], [705, 368], [800, 372], [275, 366], [625, 366], [40, 378], [860, 378]];
  const minis = spots.slice(0, Math.min(state.built - (done ? 1 : 0), spots.length))
    .map(([x, y]) => `<g transform="translate(${x} ${y}) scale(.3)">${snowman(TOTAL, t, false)}</g>`).join("");

  // Snowflakes drift down; positions are fixed so the file only changes when the game does.
  const flakes = Array.from({ length: 28 }, (_, i) => {
    const x = (i * 137) % W, y = ((i * 89) % H) - H, s = 0.5 + ((i * 7) % 5) / 8;
    const dur = 12 + ((i * 5) % 9);
    return `<use href="#fl" class="d" style="animation-duration:${dur}s" transform="translate(${x} ${y}) scale(${s})" stroke="${t.flake}" opacity=".75"/>`;
  }).join("");

  const status = done
    ? `Snowman #${number} is finished. The next click starts #${number + 1}.`
    : state.stage === 0
      ? `Nothing built yet. First up: the ${PIECES[0]}.`
      : `Piece ${state.stage} of ${TOTAL}. Next: the ${PIECES[state.stage]}.`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">Build a snowman together</title>
<desc id="d">A shared snowman built one piece at a time by GitHub visitors. ${status} ${state.built} snowmen built so far.</desc>
<style>
text{font-family:'Avenir Next',Avenir,'Segoe UI Variable Display','Segoe UI',Ubuntu,'Helvetica Neue',Arial,sans-serif;fill:${t.text}}
.h{font-size:30px;font-weight:700;letter-spacing:-.5px}
.s{font-size:18px;fill:${t.sub}}
.n{font-size:44px;font-weight:700;fill:${t.accent}}
.d{animation:fall 16s linear infinite}
.pulse{animation:pulse 1.6s ease-in-out infinite alternate}
@keyframes fall{to{transform:translateY(${H * 2}px)}}
@keyframes pulse{from{opacity:.35}to{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs><g id="fl" stroke-linecap="round" fill="none" stroke-width="1.6">${[0, 60, 120, 180, 240, 300].map((r) => `<path transform="rotate(${r})" d="M0 0V-10M0 -5.5L-3 -8.5M0 -5.5L3 -8.5"/>`).join("")}</g>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${t.sky[0]}"/><stop offset="1" stop-color="${t.sky[1]}"/></linearGradient>
<clipPath id="c"><rect width="${W}" height="${H}" rx="14"/></clipPath></defs>
<g clip-path="url(#c)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="820" cy="70" r="30" fill="${t.moon}"/>
<path d="M0 340L110 290L230 325L340 285L470 320L600 280L720 322L830 290L900 310V${H}H0Z" fill="${t.hill}"/>
<path d="M0 ${GY - 22}Q450 ${GY - 52} ${W} ${GY - 22}V${H}H0Z" fill="${t.ground}"/>
${minis}
<g transform="translate(450 ${GY - 32})">${snowman(state.stage, t, true)}</g>
${flakes}
<text x="34" y="56" class="h">Build a snowman together</text>
<text x="34" y="86" class="s">Snowman #${number}. ${done ? "Finished!" : status}</text>
<text x="${W - 34}" y="${H - 52}" class="n" text-anchor="end">${state.built}</text>
<text x="${W - 34}" y="${H - 26}" class="s" text-anchor="end">snowmen built</text>
<text x="34" y="${H - 26}" class="s">${state.pieces} pieces placed by ${Object.keys(state.builders).length} people</text>
</g>
</svg>
`;
}

// ---------- README ----------

function readmeSection(state) {
  const next = state.stage === TOTAL ? PIECES[0] : PIECES[state.stage];
  const label = state.stage === TOTAL ? "Start the next snowman" : `Add the ${next}`;
  const badge = encodeURIComponent(label.replace(/-/g, "--").replace(/ /g, "_"));
  const issue = `https://github.com/${REPO}/issues/new?` + new URLSearchParams({
    title: `snowman: add the ${next}`,
    body: "Just press **Create** (or **Submit new issue**). You don't need to write anything.\n\nA bot adds your piece to the snowman on the profile within a minute or two, then closes this issue.",
  }).toString();

  const user = (u) => `<a href="https://github.com/${u}">${u}</a>`;
  const recent = state.recent.length
    ? state.recent.map((r) => `${user(r.login)} (${r.piece})`).join(", ")
    : "nobody yet. Be the first!";
  const top = Object.entries(state.builders).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);

  return `<!-- snowman:start (generated by game/snowman.mjs, do not edit by hand) -->
<p align="center">
  <a href="${issue}">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./game/snowman-dark.svg">
    <img alt="A shared snowman built by visitors, piece ${state.stage} of ${TOTAL}. ${state.built} snowmen built so far." src="./game/snowman-light.svg" width="100%">
  </picture>
  </a>
</p>

<p align="center">
  <a href="${issue}"><img alt="${label}" src="https://img.shields.io/badge/${badge}-2A6F9E?style=for-the-badge"></a>
</p>

Anyone with a GitHub account can add a piece. Press the button above, then **Create** on the issue that opens; you don't need to type anything. A bot adds your piece within a minute or two and closes the issue. Eight pieces make a snowman.

<sub>**Latest builders:** ${recent}${top.length ? `<br>**Most pieces placed:** ${top.map(([u, n]) => `${user(u)} (${n})`).join(", ")}` : ""}</sub>
<!-- snowman:end -->`;
}

function render(state) {
  writeFileSync(join(DIR, "snowman-dark.svg"), svg(state, "dark"));
  writeFileSync(join(DIR, "snowman-light.svg"), svg(state, "light"));
  const readme = readFileSync(README, "utf8");
  const re = /<!-- snowman:start[\s\S]*?<!-- snowman:end -->/;
  if (!re.test(readme)) throw new Error("README has no snowman:start / snowman:end markers");
  writeFileSync(README, readme.replace(re, () => readmeSection(state)));
}

const [cmd, login] = process.argv.slice(2);
const state = load();
if (cmd === "play") {
  const reply = play(state, login);
  save(state);
  writeFileSync(join(DIR, "reply.md"), reply + "\n");
  console.log(reply);
} else if (cmd !== "render") {
  console.error("usage: node game/snowman.mjs render | play <login>");
  process.exit(2);
}
render(state);
