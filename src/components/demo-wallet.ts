import { snapshotSchema, type DemoRequest, type DemoResponse, type Snapshot } from "@/modules/demo/model";

const storageKey = "cliyan-demo-v1";

export function rememberDemo(snapshot?: Snapshot) {
  try {
    if (snapshot) sessionStorage.setItem(storageKey, JSON.stringify(snapshot));
    else sessionStorage.removeItem(storageKey);
    return true;
  } catch { return false; }
}

export function savedDemo() {
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(sessionStorage.getItem(storageKey) ?? "null"));
    if (parsed.success && Date.parse(parsed.data.expires) > Date.now()) return parsed.data;
    rememberDemo();
  } catch { /* Stockage facultatif */ }
}

export async function sendDemo(input: DemoRequest, apple = false): Promise<DemoResponse> {
  const response = await fetch(apple ? "/api/demo?wallet=apple" : "/api/demo", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input), cache: "no-store", signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.code);
  if (result.ended) return { ended: true };
  return { state: snapshotSchema.parse({ ...result.state, apple }), stale: result.stale,
    url: /^https:\/\/pay\.google\.com\/gp\/v\/save\/[\w.-]+$/.test(result.url) ? result.url : undefined };
}
