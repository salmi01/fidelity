import "server-only";
import { AccessError, statuses } from "@/modules/merchants/errors";
import { runtimeSettings } from "./env";

export async function respond(action: () => Promise<unknown>, status = 200) {
  const requestId = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": requestId };
  try {
    return Response.json(await action(), { status, headers });
  } catch (error) {
    const code = error instanceof AccessError ? error.code : "UNEXPECTED";
    if (code === "UNEXPECTED") console.error({ code, requestId });
    return Response.json({ code, requestId }, { status: statuses[code], headers });
  }
}

export function requireOrigin(request: Request) {
  if (request.headers.get("origin") !== runtimeSettings().APP_ORIGIN) {
    throw new AccessError("INVALID_ORIGIN");
  }
}

export async function mutationBody(request: Request, maxBytes = 4096): Promise<unknown> {
  requireOrigin(request);
  return boundedJson(request, maxBytes);
}

export async function boundedJson(request: Request, maxBytes: number): Promise<unknown> {
  const invalid = new AccessError("INVALID_INPUT");
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json" ||
      !request.body) throw invalid;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "";
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw invalid;
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    throw invalid;
  }
}
