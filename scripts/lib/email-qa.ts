/**
 * ReproPack email QA. Renders one email into every client preview Hyper Elements' email-client
 * models provide (light, plus dark where a client's dark mode was measured), opens each in
 * Chromium, reads the client's findings, and screenshots it. Fails on model diagnostics (for
 * example dark-mode contrast or clipping) and on Gmail's 102 KB clipping budget.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { PREVIEW_CLIENTS, renderInEmailClients } from "@hyper-elements/email-clients";

export interface ClientResult {
  id: string;
  client: string;
  dark: boolean;
  width: number;
  status: string;
  changed: string[];
  issues: { code: string; message: string }[];
  screenshot: string;
}

const GMAIL_CLIP_BYTES = 102 * 1024;

export async function emailQa(html: string, outDir: string, shotDir: string) {
  mkdirSync(outDir, { recursive: true });
  mkdirSync(shotDir, { recursive: true });
  const { previews } = await renderInEmailClients(html, { emailClients: PREVIEW_CLIENTS as any, dark: true, fonts: "inline" });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 1000 } });
  const results: ClientResult[] = [];
  for (const p of previews) {
    const file = join(outDir, p.filename);
    writeFileSync(file, p.html);
    await page.goto(`file://${process.cwd()}/${file}`);
    await page.waitForSelector("html[data-email-client-ready]", { timeout: 60_000 });
    const f = JSON.parse((await page.textContent("#email-client-findings")) ?? "{}");
    const frame = page.locator("#frames iframe").first();
    const box = await frame.boundingBox();
    const shot = `${p.id}.png`;
    if (box) await page.screenshot({ path: join(shotDir, shot), clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 1400) } });
    // Mac webmail previews draw with the fonts of the computer opening them; a font this build machine lacks
    // ("font" or "substituted") is a note about the machine, not a defect in the email.
    const onlyFonts = f.ready === "incomplete" && (f.missing ?? []).length > 0 && f.missing.every((m: any) => m.kind === "font" || m.kind === "substituted");
    results.push({
      id: p.id,
      client: p.client,
      dark: p.dark,
      width: p.width,
      status: f.ready === "ok" ? "ok" : onlyFonts ? `ok (drawn without ${f.missing.map((m: any) => m.family).join(", ")}, not installed on the build machine)` : f.ready ?? "unknown",
      changed: (f.removed ?? []).map((r: any) => `${r.what} ×${r.count}`),
      issues: (f.diagnostics ?? []).map((d: any) => ({ code: d.code, message: d.message })),
      screenshot: shot,
    });
  }
  await browser.close();
  const bytes = Buffer.byteLength(html, "utf8");
  const failed = results.filter((r) => r.issues.length > 0 || !r.status.startsWith("ok"));
  const report = [
    "# Email-client QA",
    "",
    `Email: ${bytes.toLocaleString("en-US")} bytes of HTML (Gmail clips above ${GMAIL_CLIP_BYTES.toLocaleString("en-US")}): ${bytes < GMAIL_CLIP_BYTES ? "within budget" : "OVER BUDGET"}.`,
    `Previews: ${results.length}, problems flagged by the client models: ${failed.length}. These are simulations by Hyper Elements' measured client models, not sends to real inboxes.`,
    "",
    "| Preview | Width | Status | Problems | What the client removed or changed |",
    "|---|---:|---|---:|---|",
    ...results.map((r) => `| ${r.id} | ${r.width}px | ${r.status} | ${r.issues.length} | ${r.changed.join("; ") || "nothing"} |`),
    "",
    ...failed.flatMap((r) => r.issues.map((i) => `- ${r.id}: \`${i.code}\` ${i.message}`)),
  ].join("\n");
  writeFileSync(join(shotDir, "REPORT.md"), report + "\n");
  return { results, bytes, ok: failed.length === 0 && bytes < GMAIL_CLIP_BYTES };
}
