import { rmSync } from "node:fs";
import { join } from "node:path";
import type { DB } from "./db.js";

/** Deletes events and evidence older than each project's retention window (default 30 days), and their files. */
export function purgeExpired(db: DB, dataDir: string, now = Date.now()): { events: number; evidence: number } {
  let events = 0;
  let evidence = 0;
  for (const p of db.prepare("SELECT id, retention_days FROM projects").all() as { id: string; retention_days: number }[]) {
    const cutoff = new Date(now - p.retention_days * 86400_000).toISOString();
    const files = db.prepare("SELECT DISTINCT scan_id FROM evidence WHERE project_id = ? AND captured_at < ? AND storage_ref IS NOT NULL").all(p.id, cutoff) as { scan_id: string }[];
    evidence += db.prepare("DELETE FROM evidence WHERE project_id = ? AND captured_at < ?").run(p.id, cutoff).changes as number;
    events += db.prepare("DELETE FROM events WHERE project_id = ? AND timestamp < ?").run(p.id, cutoff).changes as number;
    for (const f of files) if (f.scan_id) rmSync(join(dataDir, "evidence", f.scan_id), { recursive: true, force: true });
    db.prepare("DELETE FROM issues WHERE project_id = ? AND id NOT IN (SELECT DISTINCT issue_id FROM events WHERE issue_id IS NOT NULL)").run(p.id);
  }
  return { events, evidence };
}
