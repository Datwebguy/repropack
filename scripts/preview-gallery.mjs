// Screenshots docs/index.html as GitHub Pages would serve it, mapping the Pages URL to the local docs/ folder.
import { chromium } from "playwright-core";
import { readFileSync, existsSync } from "node:fs";
import { extname } from "node:path";
const PAGES = "https://datwebguy.github.io/repropack/";
const [out = "docs/screenshots/gallery.png", path = ""] = process.argv.slice(2);
const types = { ".html": "text/html", ".png": "image/png", ".pdf": "application/pdf", ".txt": "text/plain", ".json": "application/json", ".md": "text/plain" };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
await ctx.route(PAGES + "**", (route) => {
  let p = "docs/" + decodeURIComponent(new URL(route.request().url()).pathname.replace("/repropack/", ""));
  if (p.endsWith("/")) p += "index.html";
  return existsSync(p) ? route.fulfill({ status: 200, contentType: types[extname(p)] ?? "application/octet-stream", body: readFileSync(p) }) : route.fulfill({ status: 404, body: "not found" });
});
const page = await ctx.newPage();
await page.goto(PAGES + path, { waitUntil: "networkidle" });
await page.screenshot({ path: out, fullPage: true });
await b.close();
