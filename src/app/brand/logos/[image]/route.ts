import { z } from "zod";
import { db } from "@/server/db";

export async function GET(_request: Request, context: RouteContext<"/brand/logos/[image]">) {
  const { image } = await context.params;
  const id = z.uuid().safeParse(image.endsWith(".png") ? image.slice(0, -4) : "");
  if (!id.success) return new Response(null, { status: 404 });
  const [row] = await db().$queryRaw<{png: Uint8Array | null}[]>`
    SELECT public.program_logo(${id.data}::uuid) AS png`;
  if (!row?.png) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.png), { headers: {
    "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, immutable",
  } });
}
