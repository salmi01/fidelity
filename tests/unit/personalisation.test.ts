import sharp from "sharp";
import { expect, it } from "vitest";
import { confirmation, maxLogoBytes, programPatch, sectors } from "../../src/modules/programs/input";
import { catalog, modelFields, presentation } from "../../src/modules/programs/presentation";
import { normalizeLogo } from "../../src/modules/programs/logo";

it("copie les dix modèles sans lier la présentation aux suggestions", () => {
  expect(sectors.map(id => catalog[id][2])).toEqual([9,7,8,5,6,6,10,5,5,10]);
  for (const sector of sectors) {
    const [color, icon, threshold] = catalog[sector];
    expect(modelFields(sector, false)).toEqual({ sector, color, icon });
    expect(modelFields(sector, true)).toMatchObject({ sector, color, icon, threshold: String(threshold),
      rewardLabel: expect.any(String) });
  }
  expect(modelFields("cafe", true)).toMatchObject({ color: "#673F2A", icon: "cup", rewardLabel: "قهوة فابور" });
  expect(presentation({ sector: "cafe", color: "#ffddFF", icon: null, threshold: 100 }))
    .toMatchObject({ color: "#ffddFF", icon: null, threshold: 100, logoId: null });
});

it("exige une révision, des champs stricts et des identifiants locaux", () => {
  const rules = { title: "Café قهوة", threshold: 9, rewardLabel: "قهوة", color: "#123456" };
  expect(confirmation.safeParse(rules).success).toBe(false);
  expect(programPatch.safeParse(rules).success).toBe(false);
  expect(confirmation.safeParse({ ...rules, revision: 0 }).success).toBe(true);
  for (const invalid of [{}, { title: " " }, { color: "#abcd" }, { threshold: 1.2 }, { sector: "other" },
    { icon: "icon.svg" }, { logoId: "https://example.org" }, { logo: "x", logoId: null }, { revision: -1, ...rules }]) {
    expect(programPatch.safeParse({ revision: 0, ...invalid }).success).toBe(false);
  }
});

it.each(["jpeg","png","webp"] as const)("réencode %s sans EXIF, dans un carré sans déformation", async format => {
  const data = await sharp({ create: { width: 60, height: 30, channels: 3, background: "#003399" } })
    .withMetadata().toFormat(format).toBuffer();
  const png = await normalizeLogo("data:image/" + format + ";base64," + data.toString("base64"));
  const meta = await sharp(png).metadata();
  expect(meta).toMatchObject({ width: 672, height: 672, format: "png" });
  expect(meta.exif).toBeUndefined();
  const {data: raw, info} = await sharp(png).raw().toBuffer({resolveWithObject:true});
  expect(raw[100 * info.width * info.channels]).toBe(255);
  expect(raw[200 * info.width * info.channels]).toBeLessThan(10);
});

it("refuse URL, SVG déguisé, type mensonger, corruption, poids et pixels excessifs", async () => {
  const png = "data:image/png;base64,";
  const jpeg = await sharp({create:{width:10,height:10,channels:3,background:"pink"}}).jpeg().toBuffer();
  const giant = await sharp({create:{width:4100,height:4000,channels:3,background:"blue"}}).png().toBuffer();
  for (const bad of ["https://example.org/logo.png", png + Buffer.from("<svg/>").toString("base64"),
    png + jpeg.toString("base64"), png + "iVBORw==", png + Buffer.alloc(maxLogoBytes + 1).toString("base64"),
    png + giant.toString("base64")]) {
    await expect(normalizeLogo(bad)).rejects.toThrow("INVALID_LOGO");
  }
});
