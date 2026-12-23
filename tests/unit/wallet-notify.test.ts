import { afterEach, expect, it, vi } from "vitest";
import { notifyWallet } from "../../src/server/wallet";

const mocks = vi.hoisted(() => ({ after: vi.fn(), sync: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("../../src/server/db", () => ({ db: () => "db" }));
vi.mock("../../src/server/env", () => ({ runtimeSettings: () => ({ CARD_QR_SIGNING_KEY: "test" }) }));
vi.mock("../../src/modules/wallet/google", () => ({ googleConfig: () => ({}), GoogleWallet: class {} }));
vi.mock("../../src/modules/wallet/service", () => ({ synchronizeTarget: mocks.sync }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("ne programme aucun rappel lorsque Google est désactivé", () => {
  vi.stubEnv("GOOGLE_WALLET_ENABLED", "false");
  notifyWallet({cardId: "test"});
  expect(mocks.after).not.toHaveBeenCalled();
});

it("diffère le travail et masque les détails en cas de panne", async () => {
  vi.stubEnv("GOOGLE_WALLET_ENABLED", "true");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.sync.mockRejectedValueOnce(new Error("secret"));
  notifyWallet({programId: "test"});
  expect(mocks.sync).not.toHaveBeenCalled();
  await mocks.after.mock.calls[0]![0]();
  expect(mocks.sync).toHaveBeenCalledWith("db", expect.anything(), "test", {programId: "test"});
  expect(log).toHaveBeenCalledWith({task:"wallet-design",code:"WALLET_IMMEDIATE_FAILED"});
});
