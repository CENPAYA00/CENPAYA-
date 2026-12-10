// Fails when a source file in api-worker/src is byte-identical to one in workers/*/src (drift risk).
// Usage: node scripts/check-duplicates.mjs (exit 1 when duplicates exist; use --report to only print)
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const legacy = "api-worker/src";
if (!existsSync(legacy)) { console.log("api-worker/src not present: no legacy duplicates."); process.exit(0); }
const duplicates = [];
for (const file of readdirSync(legacy).filter(name => name.endsWith(".ts"))) {
  const digest = hash(join(legacy, file));
  for (const worker of readdirSync("workers", { withFileTypes: true }).filter(entry => entry.isDirectory())) {
    const candidate = join("workers", worker.name, "src", file);
    if (existsSync(candidate) && hash(candidate) === digest && readFileSync(candidate, "utf8").split("\n").length > 3) {
      duplicates.push(`${legacy}/${file} == ${candidate}`);
    }
  }
}
duplicates.forEach(value => console.log(value));
console.log(duplicates.length + " duplicate file(s)");
process.exit(duplicates.length && !process.argv.includes("--report") ? 1 : 0);
