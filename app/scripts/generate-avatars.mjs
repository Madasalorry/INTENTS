#!/usr/bin/env node
/**
 * Demo profile pictures (docs/demo/AVATARS.md).
 *
 *   npm run avatars:demo           write public/uploads/demo-<n>.svg for every demo profile
 *
 * Illustrated passport-style portraits (plain backdrop, head and shoulders, front on), drawn in code,
 * not photographs. One per profile in seed/demo.config.json. The look is chosen by a seeded random
 * generator from the profile number, so the same profile always gets the same picture and re-running
 * changes nothing. Hair styles follow the profile's gender; hair colour, hair length and style, eye
 * colour, face shape, skin tone, backdrop and clothes vary. Beard and glasses are occasional.
 *
 * Also writes src/lib/demo-avatars.json (the list the Playground preview pane reads).
 * Output is plain SVG, 480 x 600 (4:5), a few KB each. Uploads are never written to disk by the app;
 * these are repository files served from /uploads/, which profile validation already accepts.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const AVATAR_PATH = (n) => `/uploads/demo-${n}.svg`;

// ------------------------------------------------------------------ random

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

// ------------------------------------------------------------------ palettes

const SKIN = [
  { name: "porcelain", base: "#f6d9c4", shade: "#e3b79c" },
  { name: "fair", base: "#f0c7a6", shade: "#d9a582" },
  { name: "light", base: "#e5b38e", shade: "#c98f67" },
  { name: "olive", base: "#cf9a6c", shade: "#b27a4e" },
  { name: "tan", base: "#b57a4f", shade: "#966038" },
  { name: "brown", base: "#8d5a3a", shade: "#704327" },
  { name: "deep", base: "#6a4029", shade: "#512e1c" },
];
const HAIR = [
  { name: "black", c: "#16120f" },
  { name: "dark brown", c: "#3a2618" },
  { name: "brown", c: "#5b3a22" },
  { name: "chestnut", c: "#7a4a2a" },
  { name: "auburn", c: "#8c3b22" },
  { name: "ginger", c: "#b8561f" },
  { name: "blonde", c: "#d3a95a" },
  { name: "platinum", c: "#e6dcc0" },
  { name: "grey", c: "#a9a7a3" },
];
const EYES = [
  { name: "brown", c: "#5a3418" },
  { name: "dark brown", c: "#2e1b0e" },
  { name: "hazel", c: "#8a6a2c" },
  { name: "green", c: "#4d7a4a" },
  { name: "blue", c: "#4a78a8" },
  { name: "grey", c: "#7f8d96" },
];
const BACKDROP = ["#dde6ee", "#e7e1d6", "#d8e4dc", "#e5dcea", "#f0e4dc", "#d9e0ea"];
const CLOTHES = ["#3b4a63", "#5b4a52", "#46604f", "#7a5c3e", "#2f3640", "#6b7a8f", "#8a4a4a", "#4a5a7a", "#a8a39a"];

// ------------------------------------------------------------------ shapes

const FACES = ["oval", "round", "square", "long", "heart"];

/** Face outline and its half sizes. cx is always 240. */
function faceShape(kind) {
  const cx = 240;
  const set = {
    oval: { rx: 92, ry: 118, cy: 268, jaw: 0.5, lc: 0.5 },
    round: { rx: 104, ry: 108, cy: 272, jaw: 0.78, lc: 0.72 },
    long: { rx: 84, ry: 132, cy: 262, jaw: 0.55, lc: 0.5 },
    heart: { rx: 98, ry: 120, cy: 268, jaw: 0.3, lc: 0.28 },
    square: { rx: 98, ry: 112, cy: 270, jaw: 0, lc: 0 },
  }[kind];
  const { rx, ry, cy, jaw, lc } = set;
  let d;
  if (kind === "square") {
    d = `M${cx - rx},${cy - ry + 50} Q${cx - rx},${cy - ry} ${cx - rx + 50},${cy - ry} H${cx + rx - 50} Q${cx + rx},${cy - ry} ${cx + rx},${cy - ry + 50} V${cy + ry - 52} Q${cx + rx},${cy + ry} ${cx + rx - 56},${cy + ry} H${cx - rx + 56} Q${cx - rx},${cy + ry} ${cx - rx},${cy + ry - 52} Z`;
  } else {
    const t = cy - ry;
    d =
      `M${cx},${t} C${cx + rx * 0.62},${t} ${cx + rx},${cy - ry * 0.45} ${cx + rx},${cy - ry * 0.05} ` +
      `C${cx + rx},${cy + ry * lc} ${cx + rx * jaw},${cy + ry} ${cx},${cy + ry} ` +
      `C${cx - rx * jaw},${cy + ry} ${cx - rx},${cy + ry * lc} ${cx - rx},${cy - ry * 0.05} ` +
      `C${cx - rx},${cy - ry * 0.45} ${cx - rx * 0.62},${t} ${cx},${t} Z`;
  }
  return { cx, rx, ry, cy, d };
}

const STYLES = {
  woman: ["long_straight", "long_wavy", "bob", "pixie", "bun", "curly", "long_side"],
  man: ["crop", "side_part", "buzz", "curly_short", "medium", "bald", "quiff"],
  non_binary: ["crop", "side_part", "bob", "pixie", "curly_short", "long_straight", "medium"],
};
const LABEL = {
  long_straight: "long, straight",
  long_wavy: "long, wavy",
  long_side: "long, side parted",
  bob: "bob",
  pixie: "pixie cut",
  bun: "bun",
  curly: "curly, full",
  crop: "short crop",
  side_part: "side parted",
  buzz: "buzz cut",
  curly_short: "short, curly",
  medium: "medium length",
  bald: "bald",
  quiff: "quiff",
};

/** Hairline: left, middle and right heights as pixels down from the top of the head. */
const HAIRLINE = {
  long_straight: [44, 54, 66],
  long_wavy: [36, 56, 70],
  long_side: [28, 50, 74],
  bob: [48, 64, 48],
  pixie: [34, 56, 30],
  bun: [30, 46, 30],
  curly: [40, 52, 40],
  crop: [34, 50, 34],
  side_part: [26, 54, 68],
  buzz: [30, 44, 30],
  curly_short: [38, 52, 38],
  medium: [38, 58, 38],
  quiff: [20, 44, 52],
  bald: null,
};

function build(profile) {
  const r = rng(profile.n * 7919 + 13);
  const gender = ["man", "woman", "non_binary"].includes(profile.gender) ? profile.gender : "non_binary";
  const face = faceShape(pick(r, FACES));
  const faceKind = FACES.find((k) => faceShape(k).d === face.d);
  const skin = pick(r, SKIN);
  const eye = pick(r, EYES);
  const older = profile.age >= 52;
  let hair = older && r() < 0.7 ? HAIR[8] : pick(r, HAIR.slice(0, 8));
  const style = pick(r, STYLES[gender]);
  const bg = pick(r, BACKDROP);
  const clothes = pick(r, CLOTHES);
  const beard = gender === "man" && style !== "bald" ? pick(r, ["none", "none", "stubble", "short"]) : gender === "man" ? pick(r, ["none", "stubble", "short"]) : "none";
  const glasses = r() < 0.22;
  const lips = gender === "woman" ? "#b9585e" : gender === "non_binary" ? "#b06a62" : "#a5625a";
  return { n: profile.n, gender, face, faceKind, skin, eye, hair, style, bg, clothes, beard, glasses, lips, r };
}

// ------------------------------------------------------------------ drawing

const f = (v) => Math.round(v * 10) / 10;

function hairBack(a) {
  const { face: F, hair, style } = a;
  const c = hair.c;
  const top = F.cy - F.ry;
  const out = [];
  const longBack = (w, bottom, wavy) => {
    const l = F.cx - F.rx - w;
    const rr = F.cx + F.rx + w;
    const topY = top - 14;
    let bottomEdge;
    if (wavy) {
      bottomEdge = `L${rr},${bottom - 18} Q${rr - 26},${bottom + 14} ${rr - 52},${bottom - 12} T${l + 52},${bottom - 12} T${l},${bottom - 18}`;
    } else {
      bottomEdge = `L${rr},${bottom} L${l},${bottom}`;
    }
    return `<path d="M${l},${F.cy} C${l},${topY - 6} ${l + 40},${topY} ${F.cx},${topY} C${rr - 40},${topY} ${rr},${topY - 6} ${rr},${F.cy} ${bottomEdge} Z" fill="${c}"/>`;
  };
  if (style === "long_straight") out.push(longBack(24, 520, false));
  if (style === "long_side") out.push(longBack(22, 510, false));
  if (style === "long_wavy") out.push(longBack(30, 520, true));
  if (style === "bob") out.push(longBack(20, F.cy + F.ry * 0.62, false));
  if (style === "medium") out.push(longBack(14, F.cy + F.ry * 0.3, false));
  if (style === "pixie") out.push(`<ellipse cx="${F.cx}" cy="${f(F.cy - F.ry * 0.1)}" rx="${F.rx + 10}" ry="${F.ry + 8}" fill="${c}"/>`);
  if (style === "bun") out.push(`<circle cx="${F.cx}" cy="${top - 22}" r="36" fill="${c}"/>`);
  if (style === "curly") out.push(`<circle cx="${F.cx}" cy="${F.cy - 22}" r="${Math.max(F.rx, F.ry) + 40}" fill="${c}"/>`);
  return out.join("");
}

function hairFront(a) {
  const { face: F, hair, style } = a;
  const c = hair.c;
  const line = HAIRLINE[style];
  if (!line) return "";
  const top = F.cy - F.ry;
  // The hairline curves from the temples (low, so the hair wraps the head) up to the middle of the
  // forehead. The left and right numbers set how far the parting is off-centre.
  const mid = top + line[1];
  const temple = Math.min(F.ry * (style === "buzz" ? 0.55 : 0.64), line[1] + (style === "bob" || style === "long_straight" ? -4 : 30));
  const tilt = (line[0] - line[2]) / 2;
  const sL = top + temple + tilt;
  const sR = top + temple - tilt;
  const ctl = (4 * mid - sL - sR) / 2;
  const ex = F.rx * 0.94;
  const clip = `<clipPath id="hc"><path d="M0,0 H480 V${f(sR)} H${f(F.cx + F.rx + 30)} L${f(F.cx + ex)},${f(sR)} Q${F.cx},${f(ctl)} ${f(F.cx - ex)},${f(sL)} L${f(F.cx - F.rx - 30)},${f(sL)} H0 Z"/></clipPath>`;
  const parts = [];
  const bump = style === "curly" || style === "curly_short";
  const grow = style === "quiff" ? 24 : style === "buzz" ? 11 : style === "bob" || style === "pixie" ? 18 : 14;
  const wide = style === "buzz" ? 12 : bump ? 18 : 14;
  parts.push(
    `<g clip-path="url(#hc)"><ellipse cx="${F.cx}" cy="${f(F.cy - F.ry * 0.05 - (style === "quiff" ? 8 : 0))}" rx="${F.rx + wide}" ry="${F.ry + grow}" fill="${c}"/></g>`,
  );
  if (bump) {
    const n = style === "curly" ? 11 : 9;
    for (let i = 0; i < n; i++) {
      const t = Math.PI * (0.06 + (0.88 * i) / (n - 1));
      const x = F.cx - Math.cos(t) * (F.rx + 14);
      const y = F.cy - F.ry * 0.12 - Math.sin(t) * (F.ry + 10);
      parts.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${style === "curly" ? 27 : 22}" fill="${c}"/>`);
    }
  }
  // Hair framing the face: down the sides to about cheek height.
  const side = (len, w) => {
    const y0 = top + 30;
    const y1 = F.cy + F.ry * len;
    return (
      `<path d="M${F.cx - F.rx - 6},${y0} L${F.cx - F.rx + w},${y0 + 30} L${F.cx - F.rx + w * 0.6},${y1} L${F.cx - F.rx - 10},${y1} Z" fill="${c}"/>` +
      `<path d="M${F.cx + F.rx + 6},${y0} L${F.cx + F.rx - w},${y0 + 30} L${F.cx + F.rx - w * 0.6},${y1} L${F.cx + F.rx + 10},${y1} Z" fill="${c}"/>`
    );
  };
  if (style === "long_straight" || style === "long_wavy" || style === "long_side") parts.push(side(0.75, 22));
  if (style === "bob") parts.push(side(0.5, 26));
  if (style === "medium") parts.push(side(0.18, 16));
  // Soft highlight.
  parts.push(
    `<path d="M${F.cx - F.rx * 0.55},${f(top + 16)} Q${F.cx - F.rx * 0.1},${f(top - 6)} ${F.cx + F.rx * 0.45},${f(top + 10)}" stroke="#fff" stroke-opacity="0.16" stroke-width="9" stroke-linecap="round" fill="none"/>`,
  );
  return clip + parts.join("");
}

function features(a) {
  const { face: F, eye, hair, skin, lips, gender } = a;
  const ey = F.cy - F.ry * 0.08;
  const dx = F.rx * 0.43;
  const brow = gender === "woman" ? 2.6 : gender === "man" ? 4.2 : 3.4;
  const browC = hair.name === "platinum" || hair.name === "blonde" ? "#8a7048" : hair.name === "grey" ? "#7f7d79" : hair.c;
  const out = [];
  for (const s of [-1, 1]) {
    const x = F.cx + s * dx;
    out.push(
      `<ellipse cx="${f(x)}" cy="${f(ey)}" rx="17.5" ry="9.5" fill="#fbf8f4"/>` +
        `<circle cx="${f(x)}" cy="${f(ey)}" r="8.8" fill="${eye.c}"/>` +
        `<circle cx="${f(x)}" cy="${f(ey)}" r="4" fill="#120d0a"/>` +
        `<circle cx="${f(x - 2.6)}" cy="${f(ey - 2.8)}" r="1.9" fill="#fff"/>` +
        `<path d="M${f(x - 17)},${f(ey)} Q${f(x)},${f(ey - 13)} ${f(x + 17)},${f(ey)}" stroke="#2a1d16" stroke-opacity="0.75" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
        `<path d="M${f(x - 20)},${f(ey - 21)} Q${f(x)},${f(ey - 29 + (gender === "man" ? 3 : 0))} ${f(x + 20)},${f(ey - 21 + s * -2)}" stroke="${browC}" stroke-width="${brow}" stroke-linecap="round" fill="none"/>`,
    );
  }
  // Nose and mouth.
  const ny = F.cy + F.ry * 0.28;
  out.push(
    `<path d="M${F.cx - 2},${f(ey + 14)} Q${F.cx - 8},${f(ny - 4)} ${F.cx - 11},${f(ny)} Q${F.cx},${f(ny + 8)} ${F.cx + 11},${f(ny)}" stroke="${skin.shade}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
  const my = F.cy + F.ry * 0.56;
  const mw = gender === "woman" ? 22 : 24;
  out.push(
    `<path d="M${F.cx - mw},${f(my)} Q${F.cx},${f(my + 12)} ${F.cx + mw},${f(my)}" stroke="${lips}" stroke-width="${gender === "woman" ? 5.5 : 4}" fill="none" stroke-linecap="round"/>`,
  );
  return out.join("");
}

function beardLayer(a) {
  const { face: F, beard, hair } = a;
  if (beard === "none") return "";
  const c = hair.name === "platinum" || hair.name === "blonde" ? "#b89a62" : hair.c;
  const y0 = F.cy + F.ry * 0.3;
  const clip = `<clipPath id="bc"><path d="${F.d}"/></clipPath>`;
  if (beard === "stubble") {
    return `${clip}<g clip-path="url(#bc)"><rect x="0" y="${f(y0)}" width="480" height="300" fill="${c}" fill-opacity="0.28"/></g>`;
  }
  const my = F.cy + F.ry * 0.56;
  // Short beard: covers the jaw and chin, leaves the mouth area clear.
  return (
    `${clip}<g clip-path="url(#bc)"><path d="M${F.cx - F.rx - 4},${f(y0 - 18)} L${F.cx - F.rx * 0.6},${f(y0 + 8)} Q${F.cx - 34},${f(my - 16)} ${F.cx},${f(my - 12)} Q${F.cx + 34},${f(my - 16)} ${F.cx + F.rx * 0.6},${f(y0 + 8)} L${F.cx + F.rx + 4},${f(y0 - 18)} V${F.cy + F.ry + 10} H${F.cx - F.rx - 4} Z" fill="${c}"/>` +
    `<ellipse cx="${F.cx}" cy="${f(my - 4)}" rx="30" ry="12" fill="${a.skin.base}" fill-opacity="0.0"/></g>` +
    `<path d="M${F.cx - 24},${f(my)} Q${F.cx},${f(my + 12)} ${F.cx + 24},${f(my)}" stroke="${a.lips}" stroke-width="4" fill="none" stroke-linecap="round"/>`
  );
}

function glassesLayer(a) {
  if (!a.glasses) return "";
  const { face: F } = a;
  const ey = F.cy - F.ry * 0.08;
  const dx = F.rx * 0.43;
  const col = a.r() < 0.5 ? "#2a2a2e" : "#7b4a2a";
  return (
    `<g fill="none" stroke="${col}" stroke-width="4">` +
    `<rect x="${f(F.cx - dx - 26)}" y="${f(ey - 17)}" width="52" height="34" rx="12"/>` +
    `<rect x="${f(F.cx + dx - 26)}" y="${f(ey - 17)}" width="52" height="34" rx="12"/>` +
    `<path d="M${f(F.cx - dx + 26)},${f(ey - 4)} Q${F.cx},${f(ey - 10)} ${f(F.cx + dx - 26)},${f(ey - 4)}"/>` +
    `<path d="M${f(F.cx - dx - 26)},${f(ey - 4)} L${F.cx - F.rx - 6},${f(ey - 8)} M${f(F.cx + dx + 26)},${f(ey - 4)} L${F.cx + F.rx + 6},${f(ey - 8)}"/></g>`
  );
}

export function renderAvatar(profile) {
  const a = build(profile);
  const { face: F, skin } = a;
  const cx = F.cx;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="600" viewBox="50 62 380 475" role="img" aria-label="Illustrated portrait of ${profile.name}">` +
    `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skin.base}"/><stop offset="1" stop-color="${skin.base}"/></linearGradient>` +
    `<radialGradient id="bgl" cx="0.5" cy="0.4" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="480" height="600" fill="${a.bg}"/><rect width="480" height="600" fill="url(#bgl)"/>` +
    hairBack(a) +
    `<rect x="${cx - 36}" y="${F.cy + F.ry * 0.55}" width="72" height="${540 - F.cy - F.ry * 0.55}" fill="${skin.shade}"/>` +
    `<path d="M30,600 C50,505 140,478 ${cx - 44},466 Q${cx},534 ${cx + 44},466 C340,478 430,505 450,600 Z" fill="${a.clothes}"/>` +
    `<path d="M${cx - 44},466 Q${cx},534 ${cx + 44},466" stroke="#000" stroke-opacity="0.12" stroke-width="3" fill="none"/>` +
    `<ellipse cx="${cx}" cy="${F.cy + F.ry + 6}" rx="${F.rx * 0.62}" ry="16" fill="#000" fill-opacity="0.12"/>` +
    `<ellipse cx="${cx - F.rx}" cy="${F.cy + 4}" rx="12" ry="21" fill="${skin.base}"/><ellipse cx="${cx + F.rx}" cy="${F.cy + 4}" rx="12" ry="21" fill="${skin.base}"/>` +
    `<path d="${F.d}" fill="url(#sk)"/>` +
    `<ellipse cx="${cx - F.rx * 0.6}" cy="${F.cy + F.ry * 0.3}" rx="22" ry="12" fill="#e88"/><ellipse cx="${cx + F.rx * 0.6}" cy="${F.cy + F.ry * 0.3}" rx="22" ry="12" fill="#e88"/>`.replace(/fill="#e88"/g, 'fill="#d9776f" fill-opacity="0.16"') +
    features(a) +
    beardLayer(a) +
    hairFront(a) +
    glassesLayer(a) +
    `</svg>`;
  const traits = {
    n: profile.n,
    name: profile.name,
    gender: profile.gender,
    age: profile.age,
    hair: `${a.hair.name}, ${LABEL[a.style]}`,
    eyes: a.eye.name,
    face: a.faceKind,
    skin: a.skin.name,
    extras: [a.beard !== "none" ? `${a.beard} beard`.replace("stubble beard", "stubble") : "", a.glasses ? "glasses" : ""].filter(Boolean).join(", "),
    file: AVATAR_PATH(profile.n),
  };
  return { svg, traits };
}

// ------------------------------------------------------------------ main

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const config = JSON.parse(readFileSync(join(ROOT, "seed", "demo.config.json"), "utf8"));
  mkdirSync(join(ROOT, "public", "uploads"), { recursive: true });
  const list = [];
  for (const profile of config.profiles) {
    const { svg, traits } = renderAvatar(profile);
    writeFileSync(join(ROOT, "public", "uploads", `demo-${profile.n}.svg`), svg + "\n");
    list.push(traits);
  }
  writeFileSync(join(ROOT, "src", "lib", "demo-avatars.json"), JSON.stringify(list, null, 2) + "\n");
  console.log(`[avatars] wrote ${list.length} portraits to public/uploads/ and src/lib/demo-avatars.json`);
}
