import { apiMessage, ary } from "@/i18n/ary";

export class ManagementError extends Error {
  constructor(readonly code: string) { super(apiMessage(code)); }
}
export const errorText = (cause: unknown) => cause instanceof ManagementError ? cause.message : ary.unavailable;

export async function requestData<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, {
    signal: AbortSignal.timeout(15000), cache: "no-store", redirect: "error",
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) throw new ManagementError(data.code);
  return data;
}
