import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// 101 ressources publiques, sans identifiant de carte, de commerce ou de session.
export async function GET(_request: Request, { params }: RouteContext<"/brand/progress/[image]">) {
  const match = /^(100|[1-9]?\d)\.png$/.exec((await params).image);
  if (!match) return new Response(null, { status: 404 });
  const percent = Number(match[1]);
  const wave = await readFile(join(process.cwd(), "public/brand/aurora.png"));
  return new ImageResponse(
    <div style={{
      display: "flex", width: "100%", height: "100%", alignItems: "flex-end",
      padding: "0 100px 52px", backgroundColor: "#0E3E2E",
      backgroundImage: "url(data:image/png;base64," + wave.toString("base64") + ")",
      backgroundSize: "1440px 480px",
    }}>
      <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", height: 24,
        borderRadius: 12, backgroundColor: "#487864" }}>
        <div style={{ width: percent + "%", height: 24, backgroundColor: "#F7BA01", borderRadius: 12 }} />
      </div>
    </div>,
    { width: 1440, height: 480, headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } }
  );
}
