import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type DB = DatabaseSync;

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, base_url TEXT NOT NULL, environment TEXT NOT NULL,
  created_at TEXT NOT NULL, authorisation_confirmed_at TEXT NOT NULL, authorisation_confirmed_by TEXT NOT NULL,
  scan_config TEXT NOT NULL, ingest_key_hash TEXT NOT NULL, ingest_key_prefix TEXT NOT NULL,
  target_kind TEXT NOT NULL DEFAULT 'real', retention_days INTEGER NOT NULL DEFAULT 30
);
CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  status TEXT NOT NULL, started_at TEXT, finished_at TEXT, requested_by TEXT NOT NULL, config TEXT NOT NULL,
  coverage TEXT, limitations TEXT NOT NULL DEFAULT '[]', error TEXT, scanner_version TEXT NOT NULL, browser_version TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scan_pages (
  id TEXT PRIMARY KEY, scan_id TEXT NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  url TEXT NOT NULL, route TEXT NOT NULL, depth INTEGER NOT NULL, status INTEGER, title TEXT, visited_at TEXT NOT NULL,
  load_ms INTEGER, error TEXT
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, scan_id TEXT REFERENCES scans(id) ON DELETE CASCADE,
  source TEXT NOT NULL, category TEXT NOT NULL, rule_id TEXT NOT NULL, timestamp TEXT NOT NULL, environment TEXT NOT NULL,
  route TEXT NOT NULL, url TEXT, fingerprint TEXT NOT NULL, message TEXT NOT NULL, detection TEXT NOT NULL,
  trace_id TEXT, session_id TEXT, metadata TEXT NOT NULL DEFAULT '{}', issue_id TEXT, grouping_reason TEXT
);
CREATE INDEX IF NOT EXISTS events_project_fp ON events(project_id, fingerprint);
CREATE INDEX IF NOT EXISTS events_issue ON events(issue_id);
CREATE TABLE IF NOT EXISTS evidence (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, scan_id TEXT REFERENCES scans(id) ON DELETE CASCADE,
  event_id TEXT REFERENCES events(id) ON DELETE CASCADE, kind TEXT NOT NULL, source TEXT NOT NULL, method TEXT NOT NULL,
  captured_at TEXT NOT NULL, url TEXT, title TEXT NOT NULL, mime_type TEXT NOT NULL, data TEXT, storage_ref TEXT, sha256 TEXT,
  redaction_state TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS evidence_event ON evidence(event_id);
CREATE TABLE IF NOT EXISTS issues (
  id TEXT PRIMARY KEY, short_id TEXT NOT NULL, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  fingerprint TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL, rule_id TEXT NOT NULL,
  severity TEXT NOT NULL, severity_factors TEXT NOT NULL, confidence TEXT NOT NULL, confidence_factors TEXT NOT NULL,
  verification TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', owner TEXT, description TEXT NOT NULL,
  observed_behaviour TEXT NOT NULL, expected_behaviour TEXT, affected_routes TEXT NOT NULL,
  first_seen_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, event_count INTEGER NOT NULL,
  affected_user_count INTEGER, affected_session_count INTEGER,
  reproduction_steps TEXT NOT NULL, missing_information TEXT NOT NULL, suggestions TEXT NOT NULL,
  grouping_reason TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(project_id, fingerprint)
);
CREATE TABLE IF NOT EXISTS issue_links (
  issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE, related_issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  relation TEXT NOT NULL, reason TEXT NOT NULL, PRIMARY KEY (issue_id, related_issue_id)
);
CREATE TABLE IF NOT EXISTS fingerprint_aliases (
  project_id TEXT NOT NULL, fingerprint TEXT NOT NULL, issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE, PRIMARY KEY (project_id, fingerprint)
);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY, issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE, project_id TEXT NOT NULL,
  generated_at TEXT NOT NULL, view_model TEXT NOT NULL, checks TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY, issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE, kind TEXT NOT NULL, author TEXT NOT NULL,
  decision TEXT NOT NULL, created_at TEXT NOT NULL, html TEXT NOT NULL, text TEXT NOT NULL, template TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, subject TEXT, detail TEXT
);
`;

export function openDb(path: string): DB {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  return db;
}

export const json = <T>(s: string | null | undefined, fallback: T): T => {
  if (s == null) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
};
