// Makes every Pip picture file the phone and browser use (7 Dec), straight
// from the vector drawing in app/icon.svg, so they are sharp at every size:
//   public/icon-{192,512,768,1024}.png           app icon + Android launch screen
//   public/icon-maskable-{192,512,768,1024}.png  same, with room for round/squircle crops
//   app/apple-icon.png (180)                     iPhone home screen
//   app/favicon.ico (16, 32, 48, see-through)    browser tab
// Android shows the installed app's launch screen from the biggest icon it
// likes; with only a 512 picture it stretched it and Pip looked blurry.
// Run with: node scripts/make-icons.mjs (uses the Playwright browser that is
// already on the machine; not an app library).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

// Light colours only (the dark-mode block would make Pip white on white).
const svg = readFileSync(new URL("../app/icon.svg", import.meta.url), "utf8").replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*\}/, "");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });

// Pip's width as a share of the square: 0.66 for normal icons, 0.5 for
// maskable ones (Android may crop to a circle; Pip must stay in the middle 80%).
async function render(size, share, clear = false) {
  await page.setViewportSize({ width: size, height: size });
  const w = Math.round(size * share);
  await page.setContent(
    `<body style="margin:0;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;background:${clear ? "transparent" : "#fff"}">${svg.replace("<svg ", `<svg width="${w}" height="${Math.round((w * 92) / 84)}" `)}</body>`,
  );
  return page.screenshot({ clip: { x: 0, y: 0, width: size, height: size }, omitBackground: clear });
}

for (const size of [192, 512, 768, 1024]) {
  writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), await render(size, 0.66));
  writeFileSync(new URL(`../public/icon-maskable-${size}.png`, import.meta.url), await render(size, 0.5));
}
writeFileSync(new URL("../app/apple-icon.png", import.meta.url), await render(180, 0.66));

// favicon.ico = a small header plus one PNG per size.
const pngs = [];
for (const size of [16, 32, 48]) pngs.push([size, await render(size, 0.84, true)]);
const head = Buffer.alloc(6 + 16 * pngs.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
let offset = head.length;
pngs.forEach(([size, png], i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(size, at); head.writeUInt8(size, at + 1);
  head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(png.length, at + 8); head.writeUInt32LE(offset, at + 12);
  offset += png.length;
});
writeFileSync(new URL("../app/favicon.ico", import.meta.url), Buffer.concat([head, ...pngs.map(([, p]) => p)]));

await browser.close();
console.log("Icons made.");
