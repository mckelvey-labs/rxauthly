import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const svg = await readFile(new URL("../public/favicon.svg", import.meta.url));

async function png(size, filename) {
  const padding = Math.round(size * 0.08);
  const inner = size - padding * 2;
  const rendered = await sharp(svg).resize(inner, inner).png().toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: "#114743" },
  })
    .composite([{ input: rendered, left: padding, top: padding }])
    .png()
    .toFile(fileURLToPath(new URL(`../public/${filename}`, import.meta.url)));
}

await png(192, "icon-192.png");
await png(512, "icon-512.png");
await png(180, "apple-touch-icon.png");
