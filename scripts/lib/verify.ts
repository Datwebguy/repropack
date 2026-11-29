/**
 * Independent verification of rendered outputs: the facts are read back with tools that are not
 * Hyper Elements (poppler's pdftotext for the PDF, plain string reads for HTML and text, the PNG
 * header for the card) and compared with the canonical record that produced them.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { ReportViewModel } from "../../src/server/reports/viewModel.js";

const hasPdftotext = spawnSync("pdftotext", ["-v"]).status !== null;
// Strip tags first, then decode entities, so escaped text such as "&lt;title&gt;" reads back as written.
const norm = (s: string) =>
  s.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;|&#xa0;/gi, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");

export interface VerifyResult {
  slug: string;
  checks: { what: string; ok: boolean }[];
}

export function verifyOutputs(dir: string, slug: string, vm: ReportViewModel): VerifyResult {
  const checks: { what: string; ok: boolean }[] = [];
  const title40 = vm.issue.title.slice(0, 40);
  const page = norm(readFileSync(`${dir}/page.html`, "utf8"));
  const email = norm(readFileSync(`${dir}/email.html`, "utf8"));
  const text = readFileSync(`${dir}/email.txt`, "utf8").replace(/\s+/g, " ");
  for (const [name, body] of [["page", page], ["email", email], ["email text", text]] as const) {
    checks.push({ what: `${name} has ${vm.issue.shortId}`, ok: body.includes(vm.issue.shortId) });
    // The plain-text email writes headings in capitals (Hyper Elements' text output), so compare case-insensitively.
    checks.push({ what: `${name} has the title`, ok: body.toLowerCase().includes(title40.toLowerCase()) });
    checks.push({ what: `${name} has the report id`, ok: body.includes(vm.reportId) });
  }
  checks.push({ what: "page lists every evidence id", ok: vm.evidence.every((e) => page.includes(e.id)) });
  checks.push({ what: "page says the user count is not measured when it is not", ok: vm.issue.affectedUsers !== "Not measured" || page.includes("Not measured") });
  if (hasPdftotext) {
    const pdf = execFileSync("pdftotext", ["-layout", `${dir}/report.pdf`, "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
    checks.push({ what: "PDF text (pdftotext) has the issue id", ok: pdf.includes(vm.issue.shortId) });
    checks.push({ what: "PDF text has the report id", ok: pdf.includes(vm.reportId) });
    checks.push({ what: "PDF text has the title", ok: pdf.includes(title40.slice(0, 30)) });
  }
  const png = readFileSync(`${dir}/card.png`);
  checks.push({ what: "card is a 2400x1260 PNG", ok: png.subarray(1, 4).toString() === "PNG" && png.readUInt32BE(16) === 2400 && png.readUInt32BE(20) === 1260 });
  return { slug, checks };
}
