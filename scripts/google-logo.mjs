import sharp from "sharp";
import { readFile } from "node:fs/promises";

// Export du symbole Cliyan existant dans la zone centrale du masque circulaire.
const mark = await readFile("public/brand/star.svg");
const input = await sharp(mark, { density: 288 }).resize(800, 800, { fit: "inside" }).png().toBuffer();
await sharp({ create: { width: 1200, height: 1200, channels: 3, background: "#0E3E2E" } })
  .composite([{ input, gravity: "center" }]).png().toFile("public/brand/google-wallet.png");
