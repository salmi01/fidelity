// Exports V2 depuis les deux originaux transparents, sans recomposer le lettrage.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));
const dir = "public/brand/";
const css = readFileSync("src/app/globals.css", "utf8");
function color(name) {
  const hex = css.match(new RegExp("--" + name + ":\\s*(#[0-9a-f]{6});", "i"))?.[1];
  if (!hex) throw new Error("Couleur manquante : " + name);
  return hex;
}
const ink = color("ink");
const action = color("action");
const source = variant => sharp("docs/brand/references/LOGO CLIYAN " + variant + " - WBG.png");

for (const [variant, file] of [["GREEN", "green"], ["CREEM", "cream"]]) {
  const logo = source(variant);
  const { width, height, hasAlpha } = await logo.metadata();
  if (width !== 3940 || height !== 1535 || !hasAlpha || (await logo.stats()).isOpaque) {
    throw new Error("Source incompatible : vérifier les proportions et la transparence de " + variant);
  }
  await logo.resize(788).webp({ lossless: true }).toFile(dir + file + ".webp");
}

// Silhouette de l’étoile du i, adaptée à la grille du favicon.
const star = `<path fill="${action}" d="M176 1C195 1 191 28 209 70Q234 140 334 164C358 170 357 193 334 199Q235 222 207 294C190 332 191 360 176 360S161 332 144 294Q116 222 17 199C-6 193 -6 170 17 164Q117 140 143 70C160 28 157 1 176 1Z"/>`;
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>\n`;
writeFileSync(dir + "star.svg", svg("0 0 352 360", star));
function square(rounded) {
  return svg("0 0 480 480", `<rect width="480" height="480" rx="${rounded ? 108 : 0}" fill="${ink}"/><g transform="translate(64 60)">${star}</g>`);
}
writeFileSync(dir + "favicon.svg", square(true));
for (const size of [180, 192, 512]) {
  const name = size === 180 ? "apple-touch-icon" : "icon-" + size;
  await sharp(Buffer.from(square(false)), { density: 144 }).resize(size).png().toFile(dir + name + ".png");
}
const logo = await source("CREEM").resize(680).png().toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: ink } })
  .composite([{ input: logo, gravity: "center" }]).png().toFile(dir + "social.png");
