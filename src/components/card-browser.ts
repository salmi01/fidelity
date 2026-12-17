import { z } from "zod";
import { apiMessage, ary } from "@/i18n/ary";
import type { WebCard } from "@/modules/cards/service";

const index = (programId: string) => "dima:program:" + programId;

export function remembered(programId: string) {
  try { return z.uuid().safeParse(localStorage.getItem(index(programId))).data; }
  catch { return undefined; }
}

export function remember(programId: string, cardId: string) {
  try {
    localStorage.setItem(index(programId), cardId);
    return true;
  } catch { return false; }
}

export class CardError extends Error {
  constructor(readonly code: string) { super(apiMessage(code)); }
}

export function failure(error: unknown) {
  return error instanceof CardError ? error.message : ary.card.offline;
}

export async function requestCard<T>(path: string, body?: object): Promise<T> {
  const res = await fetch("/api/" + path, {
    cache: "no-store", redirect: "error", mode: "same-origin", signal: AbortSignal.timeout(15000),
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const result = await res.json();
  if (!res.ok) throw new CardError(result.code);
  return result;
}

export const getCard = (id: string) => requestCard<WebCard>("cards/" + id);
