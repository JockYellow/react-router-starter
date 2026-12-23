import { migrate } from "./trip-guide-migration-plan.mjs";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const columns = JSON.parse(readFileSync(new URL("../sql/trip-guide/columns.json", import.meta.url), "utf8"));
const remote = process.argv.includes("--remote");
if (remote && !process.argv.includes("--confirm-remote")) throw new Error("Remote requires --confirm-remote");
const target = remote ? "--remote" : "--local";
const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));
function execute(sql) {
  const r = spawnSync(process.execPath, [wrangler,"d1","execute","blog-db",target,"--json","--command",sql], {encoding:"utf8",maxBuffer: 10_000_000});
  if (r.status !== 0) throw new Error(r.stderr || r.stdout || "Wrangler failed");
  return JSON.parse(r.stdout);
}

migrate(execute, columns);
