import { describe, expect, it } from "vitest";
import { balanceSchema } from "../../src/client/pages/InitialBalances";
import { OPENING_SERVICES } from "../../src/domain/opening-balances";
import { todayIST } from "../../src/domain/ledger";

const form = (over: Record<string, unknown> = {}) => ({ date: todayIST(), pending: OPENING_SERVICES.map(() => "0"), ...over });
const messages = (value: unknown) => {
  const parsed = balanceSchema.safeParse(value);
  return parsed.success ? [] : parsed.error.issues.map((i) => i.message);
};

describe("setup form schema", () => {
  it("accepts today and a past date", () => {
    expect(messages(form())).toEqual([]);
    expect(messages(form({ date: "2026-10-01" }))).toEqual([]);
  });
  it("rejects a future start date even when the input max is bypassed", () => {
    expect(messages(form({ date: "2999-01-01" }))).toContain("Reporting start date cannot be in the future");
  });
  it("rejects blank and impossible dates", () => {
    expect(messages(form({ date: "" }))).toEqual(["Reporting start date is required"]);
    expect(messages(form({ date: "2026-02-30" }))).toContain("Enter a valid date");
    expect(messages(form({ date: "2026-13-45" }))).toContain("Enter a valid date");
  });
  it("reports each bad box on its own", () => {
    const parsed = balanceSchema.safeParse(form({ pending: OPENING_SERVICES.map((_, i) => (i === 2 ? "" : i === 5 ? "-1" : "0")) }));
    expect(parsed.error!.issues.map((i) => i.path)).toEqual([["pending", 2], ["pending", 5]]);
  });
});
