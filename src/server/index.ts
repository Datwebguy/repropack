import { serve } from "@hono/node-server";
import { randomBytes } from "node:crypto";
import { openDb } from "./db.js";
import { createApp } from "./app.js";
import { guardOptionsFromEnv } from "./security/ssrf.js";
import { purgeExpired } from "./retention.js";

const dataDir = process.env.REPROPACK_DATA_DIR ?? "./data";
const db = openDb(`${dataDir}/repropack.db`);
let adminPassword = process.env.REPROPACK_ADMIN_PASSWORD;
if (!adminPassword) {
  if (process.env.NODE_ENV === "production") {
    console.error("REPROPACK_ADMIN_PASSWORD must be set in production.");
    process.exit(1);
  }
  adminPassword = randomBytes(9).toString("base64url");
  console.log(`\n  No REPROPACK_ADMIN_PASSWORD set. Generated a development password for this run:\n\n    ${adminPassword}\n`);
}
const guard = guardOptionsFromEnv();
if (guard.allowPrivate) console.warn("  WARNING: REPROPACK_ALLOW_PRIVATE_TARGETS=1: private/loopback scan targets are permitted. Use for local testing only.");
// A scan cannot survive a restart: mark any scan the previous process left unfinished as failed, honestly.
db.prepare("UPDATE scans SET status = 'failed', error = 'Interrupted: the server restarted while this scan was running.', finished_at = ? WHERE status IN ('queued','running')").run(new Date().toISOString());
purgeExpired(db, dataDir);
setInterval(() => purgeExpired(db, dataDir), 6 * 3600_000).unref();
const app = createApp({ db, dataDir, adminPassword, sessionSecret: process.env.REPROPACK_SESSION_SECRET, guard });
const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: process.env.HOST ?? "127.0.0.1" }, (i) => console.log(`  ReproPack API listening on http://${i.address}:${i.port}`));
