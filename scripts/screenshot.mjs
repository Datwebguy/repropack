// Usage: node scripts/screenshot.mjs <html> <png> [width] [fullPage]
import { chromium } from "playwright-core";
const [html, png, width = "900", full = "1"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const p = await b.newPage({ viewport: { width: Number(width), height: 900 }, deviceScaleFactor: 1 });
await p.goto("file://" + new URL(html, "file://" + process.cwd() + "/").pathname);
await p.screenshot({ path: png, fullPage: full === "1" });
await b.close();
