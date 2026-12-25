import sharp from "sharp";
import { contrast } from "../apple/fields";

type Size = "hero" | 1 | 2 | 3;
const cache = new Map<string, Promise<Buffer>>();
const gift = '<path d="M-9 -2h18v4H-9zm2 4v8H7V2M0 10V-3c-8 1-9-7-4-6 3 0 4 5 4 6 0-2 2-7 5-6 5 2 1 7-5 6" />';

function stampDrawing(threshold: number, filled: number, ink: string, color: string) {
  if (threshold > 18) {
    const width = 280 * filled / threshold;
    return '<rect x="47" y="65" width="280" height="14" rx="7" fill="none" stroke="'+ink+'"/>'+
      '<rect x="47" y="65" width="'+width+'" height="14" rx="7" fill="'+ink+'"/>';
  }
  const columns = threshold > 9 ? Math.ceil(threshold / 2) : threshold;
  const spacing = Math.min(34, 320 / columns);
  return Array.from({length:threshold}, (_, i) => {
    const x = 187.5 + ((columns - 1) / 2 - i % columns) * spacing;
    const y = threshold <= 9 ? 72 : i < columns ? 55 : 90;
    const acquired = i < filled;
    const stroke = acquired ? color : ink;
    return '<g transform="translate('+x+' '+y+')" stroke="'+ink+'" stroke-width="1.6">'+
      '<circle r="13" fill="'+(acquired ? ink : "none")+'" '+(acquired ? "" : 'stroke-dasharray="2 2"')+'/>'+
      '<g stroke="'+stroke+'" fill="none">'+(i === threshold - 1 ? gift : acquired ? '<path d="m-6 0 4 4 8-9"/>' : '')+'</g></g>';
  }).join("");
}

export function stampImage(color: string, threshold: number, filled: number, size: Size) {
  if (!/^#[a-f\d]{6}$/i.test(color) || !Number.isInteger(threshold) || threshold < 2 || threshold > 100 ||
    !Number.isInteger(filled) || filled < 0 || filled > threshold) throw new RangeError("STAMP_STATE");
  const key = [color.toLowerCase(), threshold, filled, size].join("/");
  const existing = cache.get(key);
  if (existing) return existing;
  const width = size === "hero" ? 1032 : 375 * size;
  const height = size === "hero" ? 336 : 144 * size;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 375 144">'+
    '<rect x="-100" width="575" height="144" fill="'+color+'"/>'+stampDrawing(threshold,filled,contrast(color),color)+'</svg>';
  const pending = sharp(Buffer.from(svg)).png({palette:true,effort:2}).toBuffer();
  cache.set(key,pending);
  if (cache.size > 64) cache.delete(cache.keys().next().value!);
  pending.catch(() => { if (cache.get(key) === pending) cache.delete(key); });
  return pending;
}
