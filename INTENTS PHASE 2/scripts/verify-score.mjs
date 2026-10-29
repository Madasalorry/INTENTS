import { compatibility, inboxKey } from "../src/lib/intents-score.ts";

const viewer = {
  age: 30,
  distanceKm: 10,
  intent: "serious",
  activeAt: "2026-10-18T12:00:00Z",
  ageMin: 25,
  ageMax: 40,
  maxDistanceKm: 50,
};
const now = new Date("2026-10-18T12:00:00Z");

function person(compatibilityScore, level, created) {
  return { compatibilityScore, level, created };
}

const cases = [
  [person(80, "standard", "2026-10-01"), person(74, "strong", "2026-10-02"), "strong"],
  [person(80, "standard", "2026-10-01"), person(75, "high", "2026-10-02"), "newer-high"],
  [person(80, "standard", "2026-10-02"), person(75, "high", "2026-10-01"), "newer-standard"],
  [person(80, "standard", "2026-10-01"), person(72, "strong", "2026-10-02"), "standard"],
  [person(80, "high", "2026-10-01"), person(78, "strong", "2026-10-02"), "newer-strong"],
];

function winner(a, b) {
  const ka = inboxKey(a.compatibilityScore, a.level);
  const kb = inboxKey(b.compatibilityScore, b.level);
  if (ka === kb) return a.created > b.created ? "a" : "b";
  return ka > kb ? "a" : "b";
}

const first = winner(cases[0][0], cases[0][1]);
const gap = winner(cases[3][0], cases[3][1]);
const tie = inboxKey(80, "standard") === inboxKey(75, "high");
const clear = inboxKey(80, "standard") > inboxKey(72, "strong");
const close = inboxKey(74, "strong") > inboxKey(80, "standard");

const near = compatibility(
  viewer,
  { ...viewer, age: 32, distanceKm: 0, intent: "serious", activeAt: now },
  now,
);
const far = compatibility(
  viewer,
  { ...viewer, age: 40, distanceKm: 50, intent: "open", activeAt: "2026-09-01T00:00:00Z" },
  now,
);

const report = { first, gap, tie, clear, close, near, far, boost: [inboxKey(0, "standard"), inboxKey(0, "high"), inboxKey(0, "strong")] };
console.log(JSON.stringify(report, null, 2));
if (first !== "b" || gap !== "a" || !tie || !clear || !close || near <= far || report.boost.join() !== "0,5,7") {
  process.exit(1);
}
