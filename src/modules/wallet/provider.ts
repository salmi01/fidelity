import type { PublicProfile } from "../merchants/profile";

export type WalletDesign = {
  profile?: PublicProfile; ruleThreshold?: number; ruleReward?: string;
  programId: string; merchantName: string; title: string; color: string; logoId: string | null;
};

export type WalletCard = {
  memberId?: string; firstName?: string | null;
  merchantId: string; cardId: string; programId: string; merchantName: string;
  title: string; color: string; rewardLabel: string; threshold: number;
  balance: number; version: number; qrVersion: number; externalId: string;
  pending: boolean; lookupCode: string;
};

export interface WalletProvider {
  readonly issuer: string;
  createSaveLink(externalId: string): string;
  syncDesign(design: WalletDesign, signal: AbortSignal): Promise<void>;
  syncCard(card: WalletCard, qr: string, signal: AbortSignal): Promise<void>;
  deactivate(externalId: string, signal: AbortSignal): Promise<void>;
}

export class WalletError extends Error {
  constructor(readonly code: "AUTH" | "NETWORK" | "REMOTE" | "CONFIG" | "INVALID") {
    super(code);
  }
}
