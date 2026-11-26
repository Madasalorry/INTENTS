/**
 * Picks the e2e specs affected by the files changed since `base` (default origin/main), using e2e/affected.json.
 * Returns { all: true } (run everything), or { all: false, specs: [...] } (spec paths relative to e2e/specs;
 * an empty list means nothing to run). A spec entry may be a folder ("browser") meaning every spec in it.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

export function changedFiles(repoRoot, base) {
  const run = (a) => spawnSync("git", a, { cwd: repoRoot, encoding: "utf8" });
  const diff = run(["diff", "--name-only", `${base}...HEAD`]);
  if (diff.status !== 0) throw new Error(`git diff against ${base} failed: ${diff.stderr.trim()}`);
  const local = run(["diff", "--name-only", "HEAD"]); // uncommitted work counts too
  const untracked = run(["ls-files", "--others", "--exclude-standard"]);
  return [...new Set([diff.stdout, local.stdout, untracked.stdout].join("\n").split("\n").filter(Boolean))];
}

function expand(specsDir, entry) {
  const p = join(specsDir, entry);
  if (existsSync(p) && !entry.endsWith(".ts")) {
    return readdirSync(p).filter((f) => f.endsWith(".spec.ts")).map((f) => `${entry}/${f}`);
  }
  return [entry];
}

export function affectedSpecs(appRoot, files) {
  const { rules } = JSON.parse(readFileSync(join(appRoot, "e2e/affected.json"), "utf8"));
  const compiled = rules.map((r) => ({ re: new RegExp(r.match), specs: r.specs }));
  const specsDir = join(appRoot, "e2e/specs");
  const picked = new Set();
  const why = [];
  for (const file of files) {
    const rule = compiled.find((r) => r.re.test(file));
    if (!rule) {
      if (file.startsWith("app/")) return { all: true, why: [`${file} (no rule, safe default)`] };
      continue;
    }
    if (rule.specs === "all") return { all: true, why: [`${file}`] };
    if (rule.specs === "self") {
      const rel = file.replace(/^app\/e2e\/specs\//, "");
      if (existsSync(join(specsDir, rel)) && rel.endsWith(".spec.ts")) picked.add(rel);
      else return { all: true, why: [`${file} (spec helper)`] };
      why.push(`${file} -> itself`);
      continue;
    }
    for (const s of rule.specs) for (const x of expand(specsDir, s)) picked.add(x);
    if (rule.specs.length) why.push(`${file} -> ${rule.specs.join(", ")}`);
  }
  return { all: false, specs: [...picked].sort(), why };
}
