// Generates the PWA icons, native source icons and splash image from the
// existing Pacefern app icon. Run with: bun scripts/generate-brand-assets.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "public", "icon-512.png");
const brandDir = path.join(root, "resources", "brand");

// Colour of the dark tile in the source artwork. Used to fill the full square
// so no white rounded-corner frame leaks into any icon size.
const BG = "#191d34";
// Centre region that lies fully inside the rounded tile of the 512px source.
const TILE_EXTRACT = { left: 46, top: 46, width: 420, height: 420 };

/** Full-bleed dark tile with the cap artwork centred. */
async function squareIcon(size) {
  const tile = await sharp(source)
    .extract(TILE_EXTRACT)
    .resize(size, size, { fit: "cover" })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: BG } })
    .composite([{ input: tile, left: 0, top: 0 }])
    .png()
    .toBuffer();
}

/** Full-bleed tile with the cap artwork kept inside the maskable safe zone. */
async function maskable(size) {
  const inner = Math.round(size * 0.82);
  const inset = Math.round((size - inner) / 2);
  const artwork = await sharp(source)
    .extract(TILE_EXTRACT)
    .resize(inner, inner, { fit: "cover" })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: BG } })
    .composite([{ input: artwork, left: inset, top: inset }])
    .png()
    .toBuffer();
}

await mkdir(brandDir, { recursive: true });

await sharp(await squareIcon(32)).toFile(path.join(root, "public", "favicon-32.png"));
await sharp(await squareIcon(180)).toFile(path.join(root, "public", "icon-180.png"));
await sharp(await squareIcon(192)).toFile(path.join(root, "public", "icon-192.png"));
await sharp(await squareIcon(512)).toFile(path.join(root, "public", "icon-512.png"));
await sharp(await maskable(192)).toFile(path.join(root, "public", "icon-maskable-192.png"));
await sharp(await maskable(512)).toFile(path.join(root, "public", "icon-maskable-512.png"));

// High-resolution square sources for Android (adaptive) and Windows (.ico).
const icon1024 = await squareIcon(1024);
await sharp(icon1024).toFile(path.join(brandDir, "icon-1024.png"));
await sharp(icon1024).toFile(path.join(root, "resources", "icon.png"));
await sharp(await squareIcon(512)).toFile(path.join(brandDir, "icon-512.png"));

const splashArt = await sharp(await squareIcon(360)).png().toBuffer();
const splash = await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: "#08090d" },
})
  .composite([{ input: splashArt, left: Math.round((2732 - 360) / 2), top: Math.round((2732 - 360) / 2) }])
  .png()
  .toBuffer();
await sharp(splash).toFile(path.join(brandDir, "splash-2732.png"));
await sharp(splash).toFile(path.join(root, "resources", "splash.png"));

console.log("Generated favicon, PWA icons, maskable icons, native icon sources and splash image.");
