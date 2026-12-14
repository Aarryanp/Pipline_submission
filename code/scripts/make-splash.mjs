// Makes the iPhone launch screens (public/splash/*.png): white, with Pip in
// the middle at the same size as the in-app splash, so opening the installed
// app flows straight into it. Run once with: node scripts/make-splash.mjs
// (uses the Playwright browser that is already on the machine; not an app library).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

// Phone screen sizes in CSS pixels and their pixel ratio (portrait).
export const SPLASH = [
  [375, 667, 2], [414, 896, 2], [375, 812, 3], [414, 896, 3], [390, 844, 3],
  [393, 852, 3], [428, 926, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3],
];

const svg = readFileSync(new URL("../app/icon.svg", import.meta.url), "utf8").replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*\}/, "") // light colours only;
const browser = await chromium.launch();
for (const [w, h, r] of SPLASH) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: r });
  await page.setContent(`<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#fff"><div style="width:96px">${svg.replace("<svg ", '<svg width="96" ')}</div></body>`);
  await page.screenshot({ path: `public/splash/${w * r}x${h * r}.png` });
  await page.close();
}
await browser.close();
