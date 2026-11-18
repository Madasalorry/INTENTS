/**
 * penpot-import.mjs
 * Logs into local Penpot, creates an INTENTS project + Discovery screen file.
 *
 * Usage (from repo root):
 *   PENPOT_EMAIL=you@example.com PENPOT_PASSWORD=yourpassword node scripts/penpot-import.mjs
 *
 * Optional overrides:
 *   PENPOT_URL=http://localhost:9002   (default)
 */

const BASE   = process.env.PENPOT_URL      || "http://localhost:9002";
const EMAIL  = process.env.PENPOT_EMAIL;
const PASS   = process.env.PENPOT_PASSWORD;

if (!EMAIL || !PASS) {
  console.error("Set PENPOT_EMAIL and PENPOT_PASSWORD before running.");
  process.exit(1);
}

// ── Helpers ────────────────────────────────────────────────────────────────

let _cookie = "";

async function rpc(cmd, body = {}) {
  const res = await fetch(`${BASE}/api/rpc/command/${cmd}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ..._cookie ? { Cookie: _cookie } : {},
    },
    body: JSON.stringify(body),
  });
  const sc = res.headers.get("set-cookie");
  if (sc) _cookie = sc.split(";")[0];
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`${cmd} → ${res.status}: ${txt.slice(0, 200)}`);
  }
  return res.json();
}

// uuid v4 — no dependency needed
function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ── Colour tokens (from app/penpot-tokens.json) ────────────────────────────

const TOKENS = {
  "color/bg":           "#12141c",
  "color/surface":      "#1c202c",
  "color/ink":          "#eceef6",
  "color/muted":        "#a6adc2",
  "color/accent":       "#99a9f5",
  "color/line":         "#313849",
  "ring/distance":      "#4fae77",
  "ring/age":           "#4a93d9",
  "ring/intent":        "#9a63d6",
  "ring/active":        "#d9647b",
  "tier/low":           "#7cc7ff",
  "tier/medium":        "#8f8cff",
  "tier/high":          "#a96bff",
};

function hex(name) { return parseInt(TOKENS[name].slice(1), 16); }

// ── Build page shapes ───────────────────────────────────────────────────────

function makeRect({ id, name, x, y, w, h, fill, opacity = 1, rx = 0 }) {
  return {
    id: id || uuid(),
    type: "rect",
    name,
    x, y, width: w, height: h,
    rx, ry: rx,
    fills: [{ "fill-color": fill, "fill-opacity": opacity }],
    strokes: [],
    rotation: 0,
  };
}

function makeText({ id, name, x, y, text, size, weight = 400, color, align = "left" }) {
  return {
    id: id || uuid(),
    type: "text",
    name,
    x, y,
    width: 360, height: size + 8,
    content: {
      type: "root",
      children: [{
        type: "paragraph-set",
        children: [{
          type: "paragraph",
          children: [{ text, "font-size": String(size), "font-weight": String(weight), fills: [{ "fill-color": color }] }],
          "text-align": align,
        }],
      }],
    },
  };
}

function makeCircle({ id, name, cx, cy, r, fill, fillOpacity = 1, stroke, strokeWidth = 0 }) {
  return {
    id: id || uuid(),
    type: "circle",
    name,
    x: cx - r, y: cy - r,
    width: r * 2, height: r * 2,
    fills: fill ? [{ "fill-color": fill, "fill-opacity": fillOpacity }] : [],
    strokes: stroke ? [{ "stroke-color": stroke, "stroke-width": strokeWidth, "stroke-position": "center" }] : [],
  };
}

function makePath({ id, name, d, stroke, strokeWidth, strokeLinecap = "round", fill = "none" }) {
  return {
    id: id || uuid(),
    type: "path",
    name,
    content: d,
    fills: fill !== "none" ? [{ "fill-color": fill }] : [],
    strokes: [{ "stroke-color": stroke, "stroke-width": strokeWidth, "stroke-linecap": strokeLinecap, "stroke-position": "center" }],
  };
}

// SVG arc path helper
function arcPath(cx, cy, r, startDeg, endDeg) {
  const rad = d => (d - 90) * Math.PI / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const large = (endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

// ── Assemble the Discovery page ─────────────────────────────────────────────

const CX = 196.5, CY = 290, R = 118;

const pageShapes = [
  // Background
  makeRect({ name: "bg", x: 0, y: 0, w: 393, h: 852, fill: TOKENS["color/bg"] }),

  // Topbar text
  makeText({ name: "wordmark", x: 20, y: 36, text: "INTENTS", size: 11, weight: 700, color: TOKENS["color/ink"] }),
  makeText({ name: "user-name", x: 20, y: 52, text: "Alex", size: 28, weight: 700, color: TOKENS["color/ink"] }),
  makeText({ name: "balance", x: 20, y: 36, text: "10 INTENTS today", size: 12, color: TOKENS["color/muted"] }),

  // Ring track
  makeCircle({ name: "ring-track", cx: CX, cy: CY, r: R, fill: "none", stroke: TOKENS["color/line"], strokeWidth: 14 }),

  // Ring segments (arcs as paths)
  makePath({ name: "seg-distance", d: arcPath(CX, CY, R, 0, 90),   stroke: TOKENS["ring/distance"], strokeWidth: 14 }),
  makePath({ name: "seg-age",      d: arcPath(CX, CY, R, 90, 180),  stroke: TOKENS["ring/age"],      strokeWidth: 14 }),
  makePath({ name: "seg-intent",   d: arcPath(CX, CY, R, 180, 270), stroke: TOKENS["ring/intent"],   strokeWidth: 14 }),
  makePath({ name: "seg-active",   d: arcPath(CX, CY, R, 270, 360), stroke: TOKENS["ring/active"],   strokeWidth: 14 }),

  // Photo circle
  makeCircle({ name: "photo-bg", cx: CX, cy: CY, r: 90, fill: TOKENS["color/surface"] }),

  // Segment labels
  makeText({ name: "label-distance", x: 155, y: 150, text: "Distance", size: 11, weight: 600, color: TOKENS["ring/distance"] }),
  makeText({ name: "label-age",      x: 340, y: 294, text: "Age",      size: 11, weight: 600, color: TOKENS["ring/age"] }),
  makeText({ name: "label-intent",   x: 162, y: 432, text: "Intent",   size: 11, weight: 600, color: TOKENS["ring/intent"] }),
  makeText({ name: "label-active",   x: 20,  y: 294, text: "Active",   size: 11, weight: 600, color: TOKENS["ring/active"] }),

  // Info card
  makeRect({ name: "info-card", x: 16, y: 450, w: 361, h: 250, rx: 12, fill: TOKENS["color/surface"] }),

  // Badge pill
  makeRect({ name: "badge-pill", x: 32, y: 468, w: 140, h: 24, rx: 12, fill: TOKENS["color/accent"], opacity: 0.1 }),
  makeText({ name: "badge-text", x: 50, y: 468, text: "Serious Relationship", size: 11, color: TOKENS["color/muted"] }),

  // Card text
  makeText({ name: "card-name", x: 32, y: 500, text: "Jordan, 31", size: 26, weight: 700, color: TOKENS["color/ink"] }),
  makeText({ name: "card-bio",  x: 32, y: 536, text: "Serious about meeting, not about collecting matches.", size: 13, color: TOKENS["color/muted"] }),
  makeText({ name: "card-loc",  x: 32, y: 572, text: "📍 London · 8 km", size: 12, color: TOKENS["color/muted"] }),

  // Express interest button
  makeRect({ name: "btn-express", x: 32, y: 596, w: 329, h: 44, rx: 22, fill: TOKENS["color/accent"], opacity: 0.2 }),
  makeText({ name: "btn-express-label", x: 150, y: 614, text: "Express interest", size: 14, weight: 600, color: TOKENS["color/accent"] }),

  // Not for me
  makeText({ name: "not-for-me", x: 160, y: 654, text: "Not for me", size: 13, color: TOKENS["color/muted"] }),

  // Nav bar background
  makeRect({ name: "nav-bg", x: 0, y: 790, w: 393, h: 62, fill: TOKENS["color/bg"] }),

  // Nav active pill
  makeRect({ name: "nav-discover-pill", x: 12, y: 796, w: 90, h: 38, rx: 19, fill: TOKENS["color/surface"] }),

  // Nav labels
  makeText({ name: "nav-discover", x: 28,  y: 810, text: "Discover", size: 12, weight: 500, color: TOKENS["color/ink"] }),
  makeText({ name: "nav-inbox",    x: 110, y: 810, text: "Inbox",    size: 12, color: TOKENS["color/muted"] }),
  makeText({ name: "nav-chat",     x: 196, y: 810, text: "Chat",     size: 12, color: TOKENS["color/muted"] }),
  makeText({ name: "nav-you",      x: 280, y: 810, text: "You",      size: 12, color: TOKENS["color/muted"] }),
];

// ── Main ───────────────────────────────────────────────────────────────────

(async () => {
  console.log("→ Logging in to", BASE);
  await rpc("login-with-password", { email: EMAIL, password: PASS });
  console.log("✓ Logged in");

  // Get default team-id from profile
  const profile = await rpc("get-profile");
  const teamId = profile["default-team-id"];

  // Get or create project
  const projectsData = await rpc("get-projects", { "team-id": teamId });
  const projects = Array.isArray(projectsData) ? projectsData : (projectsData.data || Object.values(projectsData));
  let project = projects.find(p => p.name === "INTENTS");
  if (!project) {
    project = await rpc("create-project", { "team-id": teamId, name: "INTENTS" });
    console.log("✓ Created project INTENTS");
  } else {
    console.log("✓ Found existing project INTENTS");
  }

  // Create file
  const file = await rpc("create-file", {
    "project-id": project.id,
    name: "Discovery screen",
    "is-shared": false,
  });
  console.log("✓ Created file:", file.name, "(id:", file.id + ")");

  // Build shape changes
  const changes = pageShapes.map(shape => ({
    type: "add-obj",
    id: shape.id,
    "page-id": file["revn"] ?? file.data?.pages?.[0] ?? file.id,
    obj: shape,
  }));

  // Get the page id from the created file data
  const fileData = await rpc("get-file", { id: file.id, features: [] });
  const pageId = Object.keys(fileData.data.pages)[0];

  await rpc("update-file", {
    id: file.id,
    "session-id": uuid(),
    revn: fileData.revn,
    changes: pageShapes.map(shape => ({
      type: "add-obj",
      id: shape.id,
      "page-id": pageId,
      obj: { ...shape, "frame-id": uuid() },
    })),
    features: [],
  });

  console.log("✓ Discovery screen imported");
  console.log(`\nOpen Penpot → INTENTS project → "Discovery screen"\n${BASE}`);
})().catch(e => { console.error("✗", e.message); process.exit(1); });
