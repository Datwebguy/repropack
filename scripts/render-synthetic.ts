// Renders the four outputs from a SYNTHETIC fixture, for template development only.
import { mkdir, writeFile } from "node:fs/promises";
import { syntheticViewModel } from "../fixtures/syntheticReport.js";
import { renderCanvasReport, renderDocumentReport, renderEmailReport, renderPageReport } from "../src/server/reports/render.js";

const out = "out/synthetic";
await mkdir(out, { recursive: true });
for (const [name, vm] of [
  ["normal", syntheticViewModel()],
  ["stress", syntheticViewModel({ evidenceCount: 26, titleLength: "long", routes: 9, related: 4 })],
  ["minimal", syntheticViewModel({ evidenceCount: 0, reproduction: false, related: 0 })],
] as const) {
  const email = await renderEmailReport(vm);
  await writeFile(`${out}/${name}.email.html`, email.html);
  await writeFile(`${out}/${name}.email.txt`, email.text);
  const page = await renderPageReport(vm);
  await writeFile(`${out}/${name}.page.html`, page.html);
  const doc = await renderDocumentReport(vm, "a4");
  await writeFile(`${out}/${name}.a4.pdf`, doc.pdf);
  const card = await renderCanvasReport(vm);
  await writeFile(`${out}/${name}.card.png`, card.image);
  console.log(name, { email: email.checks, page: page.checks, doc: doc.checks, card: card.checks });
}
