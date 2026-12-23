import { describe, expect, it } from "vitest";
import {
  normalizeFieldErrors,
  setupErrorTarget,
} from "../../src/client/field-errors";

describe("normalizeFieldErrors", () => {
  it("strips the server's input. prefix so errors land on the form fields", () => {
    expect(
      normalizeFieldErrors({
        "input.received": "Enter a valid value",
        ward: "Enter ward number/name (maximum 200 characters)",
      }),
    ).toEqual({
      received: "Enter a valid value",
      ward: "Enter ward number/name (maximum 200 characters)",
    });
  });

  it("returns an empty object when there are no field errors", () => {
    expect(normalizeFieldErrors(undefined)).toEqual({});
    expect(normalizeFieldErrors(null)).toEqual({});
  });
});

describe("setupErrorTarget", () => {
  it("maps the start date", () => {
    expect(setupErrorTarget("startDate")).toBe("date");
  });

  it("maps a row of the service master to the box the screen shows for it", () => {
    expect(setupErrorTarget("balances[0].opening.service")).toBe("pending.0");
    expect(setupErrorTarget("balances[3].opening.service")).toBe("pending.2");
    expect(setupErrorTarget("balances[25].opening.service")).toBe("pending.3");
  });

  it("returns null for a row or figure the screen does not show", () => {
    for (const key of ["balances[4].opening.service", "balances[0].opening.complaints", "balances[99].opening.service", "body", "balances"])
      expect(setupErrorTarget(key)).toBeNull();
  });
});
