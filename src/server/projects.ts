import { createHash, randomBytes } from "node:crypto";
import type { DB } from "./db.js";
import { json } from "./db.js";
import type { Project, ScanConfig } from "../shared/types.js";
import { newId } from "./issues/store.js";
import { clampConfig } from "./scanner/scan.js";
import { validateTarget, type GuardOptions } from "./security/ssrf.js";
import { audit } from "./issues/engine.js";

export const hashKey = (k: string) => createHash("sha256").update(k).digest("hex");

export const rowToProject = (r: any): Project => ({
  id: r.id,
  name: r.name,
  baseUrl: r.base_url,
  environment: r.environment,
  createdAt: r.created_at,
  authorisationConfirmedAt: r.authorisation_confirmed_at,
  authorisationConfirmedBy: r.authorisation_confirmed_by,
  scanConfig: json(r.scan_config, {} as ScanConfig),
  ingestKeyPrefix: r.ingest_key_prefix,
  targetKind: r.target_kind,
});

export class ValidationError extends Error {}

export async function createProject(
  db: DB,
  input: { name: string; baseUrl: string; environment?: string; authorisationConfirmed: boolean; targetKind?: "real" | "test-fixture"; scanConfig?: Partial<ScanConfig> },
  actor: string,
  guard: GuardOptions,
): Promise<{ project: Project; ingestKey: string }> {
  if (!input.name?.trim()) throw new ValidationError("Project name is required.");
  if (input.authorisationConfirmed !== true) throw new ValidationError("You must confirm you own this application or have explicit permission to test it.");
  try {
    await validateTarget(input.baseUrl, guard);
  } catch (e) {
    throw new ValidationError(`Target not allowed: ${(e as Error).message}`);
  }
  const url = new URL(input.baseUrl);
  const baseUrl = `${url.origin}${url.pathname === "/" ? "" : url.pathname}`;
  const id = newId("prj");
  const ingestKey = `rpk_${randomBytes(24).toString("base64url")}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO projects (id, name, base_url, environment, created_at, authorisation_confirmed_at, authorisation_confirmed_by, scan_config, ingest_key_hash, ingest_key_prefix, target_kind)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(id, input.name.trim().slice(0, 80), baseUrl || url.origin, (input.environment ?? "production").slice(0, 40), now, now, actor, JSON.stringify(clampConfig(input.scanConfig)), hashKey(ingestKey), ingestKey.slice(0, 8), input.targetKind ?? "real");
  audit(db, actor, "project.create", id, `Authorisation to scan ${url.origin} confirmed by the user.`);
  return { project: rowToProject(db.prepare("SELECT * FROM projects WHERE id = ?").get(id)), ingestKey };
}

export function startScan(db: DB, projectId: string, requestedBy: string): string {
  const p = db.prepare("SELECT scan_config FROM projects WHERE id = ?").get(projectId) as { scan_config: string } | undefined;
  if (!p) throw new ValidationError("Project not found.");
  const running = db.prepare("SELECT 1 FROM scans WHERE project_id = ? AND status IN ('queued','running')").get(projectId);
  if (running) throw new ValidationError("A scan is already running for this project.");
  const id = newId("scn");
  const now = new Date().toISOString();
  db.prepare("INSERT INTO scans (id, project_id, status, requested_by, config, scanner_version, created_at) VALUES (?,?,?,?,?,?,?)").run(id, projectId, "queued", requestedBy, p.scan_config, "0.1.0", now);
  audit(db, requestedBy, "scan.start", id, null);
  return id;
}
