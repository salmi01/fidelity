// Source des tracés Cliyan. Régénérer les exports avec node scripts/brand.mjs.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));
const dir = "public/brand/";
const green = "#003F36", cream = "#FFF8E9", gold = "#FFCA38", mint = "#BDEBCB";
const awning = "M232 164H594Q630 164 645 196L734 382C768 450 710 530 636 530Q548 530 527 434C500 562 326 562 300 434Q273 530 185 530C110 530 56 450 87 384L184 194Q198 164 232 164Z";
const star = "M416 212Q429 295 511 308Q429 318 416 403Q403 318 322 308Q404 295 416 212Z";
const word = [
  "M1060 198Q1068 204 1063 213L1036 265Q1031 276 1022 269C955 216 861 241 861 337C861 428 953 466 1025 405Q1034 397 1040 407L1070 461Q1074 468 1066 475C958 572 767 516 767 343C767 171 952 112 1060 198Z",
  "M1090 153Q1090 145 1098 145H1165Q1173 145 1173 153V419Q1173 450 1198 440Q1207 437 1207 446V506Q1207 513 1200 515C1136 537 1090 508 1090 448Z",
  "M1226 255Q1226 247 1234 247H1303Q1311 247 1311 255V507Q1311 515 1303 515H1234Q1226 515 1226 507Z",
  "M1328 256Q1325 247 1335 247H1405Q1413 247 1415 254L1466 390L1520 254Q1522 247 1530 247H1597Q1607 247 1603 257L1502 517Q1451 646 1330 594Q1322 591 1326 583L1345 524Q1347 516 1355 520Q1410 545 1421 493Z",
  "M1616 277Q1614 269 1622 265C1701 222 1826 237 1826 348V507Q1826 515 1818 515H1752Q1744 515 1744 507V489C1701 543 1581 533 1581 440C1581 356 1658 342 1738 357Q1739 290 1635 327Q1627 330 1625 322ZM1740 411C1655 386 1647 460 1697 460Q1728 460 1740 433Z",
  "M1846 253Q1846 245 1854 245H1924Q1932 245 1932 253V280C1976 213 2095 238 2095 347V507Q2095 515 2087 515H2013Q2005 515 2005 507V365C2005 304 1932 309 1932 375V507Q1932 515 1924 515H1854Q1846 515 1846 507Z",
].join("");
const mark = (color, cutout) => `<path fill="${color}" fill-rule="evenodd" d="${awning}${cutout ? star : ""}"/>${cutout ? "" : `<path fill="${green}" d="${star}"/>`}`;
const logo = ink => mark(gold) + `<path fill="${ink}" fill-rule="evenodd" d="${word}"/><circle fill="${gold}" cx="1269" cy="187" r="45"/>`;
function svg(box, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">\n${body}\n</svg>\n`;
}
function save(name, image) {
  writeFileSync(dir + name + ".svg", image);
}
const exportPng = (name, image, size) => sharp(Buffer.from(image), { density: 144 }).resize(size).png().toFile(dir + name + ".png");
const horizontal = ink => svg("70 134 2033 484", logo(ink));
save("cliyan-logo", horizontal(green));
save("cliyan-logo-inverse", horizontal(cream));
save("cliyan-mark", svg("72 158 680 380", mark(gold)));
save("cliyan-mark-mono", svg("72 158 680 380", mark(green, true)));
const tile = `<g fill="#87D4A8" transform="scale(.1) translate(-66 -132)"><path d="${awning}"/></g>`;
save("cliyan-pattern", svg("0 0 70 44", tile));
await exportPng("cliyan-logo", horizontal(green), 2033);
const square = scale => svg("0 0 512 512", `<rect width="512" height="512" rx="${scale > .7 ? 96 : 0}" fill="${green}"/><g transform="translate(256 256) scale(${scale}) translate(-412 -347)">${mark(gold)}</g>`);
save("favicon", square(.704));
for (const size of [180, 192, 512]) await exportPng(size === 180 ? "apple-touch-icon" : "icon-" + size, square(.57), size);
await exportPng("social", svg("0 0 1200 630", `<defs><pattern id="stores" patternUnits="userSpaceOnUse" width="70" height="44">${tile}</pattern></defs>
<rect width="1200" height="630" fill="${green}"/>
<g transform="translate(600 285) scale(.45) translate(-1086 -376)">${logo(cream)}</g>
<rect y="542" width="1200" height="88" fill="${mint}"/><rect y="542" width="1200" height="88" fill="url(#stores)"/>`), 1200);
