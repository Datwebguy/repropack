/**
 * The README hero and social-preview images, drawn as a Hyper Elements <Canvas> from real
 * screenshots of one issue's four outputs (Page, Email, Document page 1, Canvas card).
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { Canvas, Column, Image, Row, Text } from "@hyper-elements/react";
import { renderImage } from "@hyper-elements/react/image";
import { COLORS } from "../../src/server/reports/brand.js";

const size = (b: Buffer) => ({ width: b.readUInt32BE(16), height: b.readUInt32BE(20) });
const font = (f: string) => new Uint8Array(readFileSync(`assets/fonts/${f}`));

export async function buildHero(dir: string, outDir: string, facts: { shortId: string; title: string; issues: number; outputs: number }) {
  mkdirSync(`${dir}/.shots`, { recursive: true });
  const b = await chromium.launch();
  // Captured at the hero column's aspect (about 0.58), so no screenshot is stretched.
  const page = await b.newPage({ viewport: { width: 1100, height: 1890 }, deviceScaleFactor: 1 });
  await page.goto(`file://${process.cwd()}/${dir}/page.html`);
  await page.screenshot({ path: `${dir}/.shots/page.png` });
  await page.setViewportSize({ width: 640, height: 1100 });
  await page.goto(`file://${process.cwd()}/${dir}/email.html`);
  await page.screenshot({ path: `${dir}/.shots/email.png` });
  await b.close();
  execFileSync("pdftoppm", ["-r", "110", "-f", "1", "-l", "1", "-png", "-singlefile", `${dir}/report.pdf`, `${dir}/.shots/doc`]);
  const files = { page: `${dir}/.shots/page.png`, email: `${dir}/.shots/email.png`, doc: `${dir}/.shots/doc.png`, card: `${dir}/card.png` };
  const bytes = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, readFileSync(f)])) as Record<string, Buffer>;
  const img = (k: string, w: number, h: number, alt: string) => {
    const s = size(bytes[k]!);
    return <Image src={{ src: `${k}.png`, width: s.width, height: s.height }} alt={alt} style={{ width: w, height: h, borderRadius: 6, border: `1px solid ${COLORS.rule}` }} />;
  };
  const label = (t: string, root: string) => (
    <Row stackOnMobile={false} style={{ gap: 8, alignItems: "end" }}>
      <Text style={{ fontSize: 17, color: COLORS.ink, fontWeight: 600, flex: "none" }}>{t}</Text>
      <Text style={{ fontSize: 15, color: COLORS.muted, fontFamily: "JetBrains Mono" }}>{root}</Text>
    </Row>
  );
  const crop = (w: number, h: number, k: string) => ({ w, h: Math.min(h, Math.round((size(bytes[k]!).height * w) / size(bytes[k]!).width)) });
  const design = (W: number, H: number, scale: number) => {
    const colW = Math.floor((W - 64 * scale - 3 * 20) / 4) - 18;
    const imgH = H - 210;
    return (
      <Canvas width={W} height={H} lang="en" title="ReproPack: one issue record, four Hyper Elements outputs" style={{ backgroundColor: COLORS.panel, fontFamily: "Inter", padding: [36, 32 * scale], gap: 18 }}>
        <Column style={{ gap: 4 }}>
          <Text style={{ fontSize: 34, fontWeight: 700, color: COLORS.ink }}>ReproPack</Text>
          <Text style={{ fontSize: 19, color: COLORS.body }}>A real browser scan becomes one issue record, rendered four ways by Hyper Elements. {facts.issues} real issues, {facts.outputs} outputs, 0 errors.</Text>
        </Column>
        <Row stackOnMobile={false} style={{ gap: 20, alignItems: "start" }}>
          {(
            [
              ["page", "Engineering report", "<Page>"],
              ["email", "Incident email", "<Email>"],
              ["doc", "Printable PDF", "<Document>"],
              ["card", "Issue card", "<Canvas>"],
            ] as const
          ).map(([k, t, root]) => {
            const c = crop(colW, imgH, k);
            return (
              <Column key={k} style={{ width: colW, gap: 8 }}>
                {label(t, root)}
                {img(k, c.w, c.h, `${t} for ${facts.shortId}`)}
              </Column>
            );
          })}
        </Row>
      </Canvas>
    );
  };
  const fonts = [
    { family: "Inter", src: font("Inter-400.woff"), weight: 400 },
    { family: "Inter", src: font("Inter-600.woff"), weight: 600 },
    { family: "Inter", src: font("Inter-700.woff"), weight: 700 },
    { family: "JetBrains Mono", src: font("JetBrainsMono-400.woff"), weight: 400 },
  ];
  const images = Object.fromEntries(Object.entries(bytes).map(([k, v]) => [`${k}.png`, new Uint8Array(v)]));
  const hero = await renderImage(design(1600, 900, 1), { fonts, images, scale: 1 });
  writeFileSync(`${outDir}/hero.png`, hero.image);
  const social = await renderImage(design(1280, 640, 0.75), { fonts, images, scale: 1 });
  writeFileSync(`${outDir}/social-preview.png`, social.image);
  for (const d of [...hero.diagnostics, ...social.diagnostics]) console.log(`hero: ${d.severity} ${d.code} ${d.message}`);
  return { hero: hero.diagnostics.length, social: social.diagnostics.length };
}
