import { stampImage } from "@/modules/cards/stamp-art";
import { stampPath } from "@/modules/cards/display";

let rendering = 0;

export async function GET(_request: Request, context: RouteContext<"/brand/stamps/[asset]">) {
  const { asset } = await context.params;
  const parsed = /^v1-([0-9a-f]{6})-(\d{1,3})-(\d{1,3})\.png$/.exec(asset);
  if (!parsed) return new Response(null,{status:404});
  const [, hex, total, count] = parsed;
  const color = "#" + hex, threshold = Number(total), filled = Number(count);
  if (threshold < 2 || threshold > 100 || filled > threshold || !stampPath(color,threshold,filled).endsWith("/"+asset))
    return new Response(null,{status:404});
  if (rendering >= 8) return new Response(null, {status:503, headers:{"Retry-After":"1","Cache-Control":"no-store"}});
  rendering++;
  try {
    const bytes = await stampImage(color, threshold, filled, "hero");
    return new Response(new Uint8Array(bytes), {headers:{
      "Content-Type":"image/png", "Cache-Control":"public, max-age=31536000, immutable"
    }});
  } finally { rendering--; }
}
