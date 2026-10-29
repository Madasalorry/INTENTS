import { cleanPreferences } from "../src/lib/intents-profile.ts";

const ok = cleanPreferences({ ageMin: 25, ageMax: 40, maxDistanceKm: 50, intent: "serious", intentDealbreaker: "" });
const backwards = cleanPreferences({ ageMin: 40, ageMax: 25, maxDistanceKm: 50, intent: "serious", intentDealbreaker: null });
const deal = cleanPreferences({ ageMin: 25, ageMax: 40, maxDistanceKm: 20, intent: "open", intentDealbreaker: "serious" });
const report = {
  ok: ok.ok && ok.data.intentDealbreaker === null,
  backwards: backwards.error,
  deal: deal.ok && deal.data.intentDealbreaker === "serious",
};
console.log(JSON.stringify(report, null, 2));
if (!report.ok || report.backwards !== "age" || !report.deal) process.exit(1);
