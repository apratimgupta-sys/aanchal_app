import { describe, expect, it } from "vitest";
import { OPENING_SERVICES, PENDING_MESSAGES, fullBalances, parsePending } from "../../src/domain/opening-balances";
import { displayNumber } from "../../src/domain/daily-entry-order";
import { runtimeText } from "../../src/client/i18n";
import services from "../../src/shared/services.json";

describe("opening balances", () => {
  it("asks for the 12 queue services, in the daily form's order and numbering", () => {
    expect(OPENING_SERVICES.map((s) => s.id)).toEqual([1, 3, 4, 26, 27, 28, 29, 11, 12, 30, 31, 32]);
    expect(OPENING_SERVICES.map((s) => displayNumber(s.id))).toEqual(
      ["01", "02", "03", "04.1", "04.2", "04.3", "04.4", "05", "06", "07.1", "07.2", "07.3"]);
  });

  it("sends every service in the master, 0 wherever the screen does not ask", () => {
    const all = fullBalances(new Map([[1, 45], [26, 3]]));
    expect(all.map((b) => b.serviceId)).toEqual(services.map((s) => s.id));
    expect(all.filter((b) => b.opening.service > 0)).toEqual([
      { serviceId: 1, opening: { service: 45, complaints: 0, field: 0 } },
      { serviceId: 26, opening: { service: 3, complaints: 0, field: 0 } },
    ]);
  });

  it("refuses a balance for a service the screen does not ask for", () => {
    expect(() => fullBalances(new Map([[7, 1]]))).toThrow();
  });

  it.each([
    ["", PENDING_MESSAGES.empty], ["   ", PENDING_MESSAGES.empty],
    ["-4", PENDING_MESSAGES.digits], ["2.5", PENDING_MESSAGES.digits], ["1e5", PENDING_MESSAGES.digits],
    ["1,250", PENDING_MESSAGES.digits], ["१२", PENDING_MESSAGES.digits], ["abc", PENDING_MESSAGES.digits],
    ["1000000001", PENDING_MESSAGES.max],
  ])("refuses %j", (raw, error) => expect(parsePending(raw)).toEqual({ error }));

  it.each([["0", 0], [" 12 ", 12], ["007", 7], ["1000000000", 1_000_000_000]])(
    "accepts %j", (raw, value) => expect(parsePending(raw)).toEqual({ value }));

  it("has Hindi for every message", () => {
    for (const message of Object.values(PENDING_MESSAGES)) expect(runtimeText(message, "hi")).not.toBe(message);
  });
});
