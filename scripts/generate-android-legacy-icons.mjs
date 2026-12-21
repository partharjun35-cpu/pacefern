// Rewrites the legacy launcher mipmaps as full-bleed PACEFERN icons without a
// white frame. Adaptive icons (API 26+) use the XML in mipmap-anydpi-v26.
// Run after @capacitor/assets: bun scripts/generate-android-legacy-icons.mjs
import sharp from "sharp";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "resources", "brand", "icon-1024.png");
const res = path.join(root, "android", "app", "src", "main", "res");
const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

function circleMask(size) {
  const r = size / 2;
  return Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><circle cx="${r}" cy="${r}" r="${r - 0.5}" fill="#fff"/></svg>`,
  );
}

for (const [density, size] of Object.entries(sizes)) {
  const dir = path.join(res, `mipmap-${density}`);
  const square = await sharp(source).resize(size, size).png().toBuffer();
  await sharp(square).toFile(path.join(dir, "ic_launcher.png"));

  const round = await sharp(square)
    .composite([{ input: circleMask(size), blend: "dest-in" }])
    .png()
    .toBuffer();
  await sharp(round).toFile(path.join(dir, "ic_launcher_round.png"));
}

console.log("Updated legacy launcher icons.");
