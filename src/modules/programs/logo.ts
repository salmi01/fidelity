import sharp from "sharp";
import { AccessError } from "../merchants/errors";
import { maxLogoBytes } from "./input";

const formats = { "image/png": "png", "image/jpeg": "jpeg", "image/webp": "webp" } as const;
const limitInputPixels = 16_000_000;

export async function normalizeLogo(value: string) {
  try {
    const header = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(value);
    if (!header || value.length > 4 * Math.ceil(maxLogoBytes / 3) + 24) throw new Error();
    const data = value.slice(header[0].length);
    const buffer = Buffer.from(data, "base64");
    if (!buffer.length || buffer.length > maxLogoBytes || buffer.toString("base64") !== data) throw new Error();
    const expected = formats[header[1] as keyof typeof formats];
    if (expected === "png" ? buffer.readUInt32BE() !== 0x89504e47 :
        expected === "jpeg" ? buffer.readUInt16BE() !== 0xffd8 :
        buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") throw new Error();
    const image = sharp(buffer, { limitInputPixels, failOn: "warning" });
    const meta = await image.metadata();
    if (meta.format !== expected || (meta.pages ?? 1) !== 1 ||
        meta.width * meta.height > limitInputPixels || Math.max(meta.width, meta.height) > 12000) throw new Error();
    const png = await image.rotate().resize(672, 672, { fit: "contain", background: "#ffffff" })
      .flatten({ background: "#ffffff" }).png({ palette: true, effort: 2 }).toBuffer();
    if (png.length > 524288) throw new Error();
    return png;
  } catch {
    throw new AccessError("INVALID_LOGO");
  }
}
