import { type WalletCard, type WalletDesign, type WalletProvider, WalletError } from "../../src/modules/wallet/provider";

export class FakeWallet implements WalletProvider {
  readonly issuer = "123456789";
  readonly objects = new Map<string, { balance: number; qr: string; active: boolean }>();
  fail = false;
  readonly classes = new Map<string, WalletDesign>();
  designCalls = 0;
  async syncDesign(design: WalletDesign) {
    this.designCalls++;
    if (this.fail) throw new WalletError("REMOTE");
    this.classes.set(design.programId, design);
  }
  calls = 0;
  beforeSync?: () => Promise<void>;

  createSaveLink(id: string) {
    return "https://wallet.invalid/" + id;
  }

  async syncCard(card: WalletCard, qr: string) {
    this.calls++;
    await this.beforeSync?.();
    if (this.fail) throw new WalletError("REMOTE");
    this.objects.set(card.externalId, { balance: card.balance, qr, active: true });
  }

  async deactivate(id: string) {
    if (this.fail) throw new WalletError("REMOTE");
    const item = this.objects.get(id);
    if (item) item.active = false;
  }
}
