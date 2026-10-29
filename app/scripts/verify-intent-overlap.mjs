import { intentCompatible, intentOverlap } from "../src/lib/intents-profile.ts";

const report = {
  same: intentOverlap("relationship", "relationship"),
  neighbor: intentOverlap("relationship", "dating"),
  two: intentOverlap("relationship", "drinks"),
  far: intentOverlap("relationship", "nsa"),
  unsure: intentOverlap("not_sure", "nsa"),
  window: intentCompatible("relationship", "relationship", "dating", null),
  outside: intentCompatible("relationship", "relationship", "nsa", null),
  bothWays: intentCompatible("dating", null, "relationship", "nsa"),
};
console.log(JSON.stringify(report, null, 2));
if (
  report.same !== 20 ||
  report.neighbor !== 14 ||
  report.two !== 7 ||
  report.far !== 0 ||
  report.unsure !== 10 ||
  !report.window ||
  report.outside ||
  report.bothWays
) {
  process.exit(1);
}
