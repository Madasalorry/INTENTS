import { cleanPhotos } from "../src/lib/intents-profile.ts";

const ok = cleanPhotos(["data:image/jpeg;base64,abc"]);
const seven = cleanPhotos(Array.from({ length: 7 }, () => "data:image/jpeg;base64,a"));
const plain = cleanPhotos(["https://example.com/a.jpg"]);
const stored = cleanPhotos(["/uploads/sample.svg"]);
const report = { ok: ok.ok && ok.data.length === 1, seven: seven.error, plain: plain.error, stored: stored.ok };
console.log(JSON.stringify(report, null, 2));
if (!report.ok || report.seven !== "photos" || report.plain !== "photos" || !report.stored) process.exit(1);
