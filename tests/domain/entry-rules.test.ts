import { describe, expect, it } from "vitest";
import { entryCrossFieldErrors, isCanonicalWard, WARD_MESSAGE } from "../../src/domain/entry-rules";
import { runtimeText } from "../../src/client/i18n";
import { WARD_MAX } from "../../src/domain/visit";
import { applyActivity } from "../../src/domain/ledger";

const zero = {
  received: 0, completed: 0, slaWithinTime: 0,
  complaintsReceived: 0, complaintsResolved: 0,
  fieldReceived: 0, fieldCompleted: 0, amountPaise: 0,
};

describe("cross-field rules on a daily entry", () => {
  // Grass cutting (15) is work on the ground. Five sites can be cut without
  // five requests arriving first; the old rule made that unrecordable.
  it("lets work on the ground exceed what was requested", () => {
    expect(entryCrossFieldErrors(15, { ...zero, completed: 5 }, 0)).toEqual({});
  });

  // Applications take days to resolve: older pending work may be disposed today.
  it("lets counter work dispose of older pending work, up to all of it", () => {
    expect(entryCrossFieldErrors(1, { ...zero, received: 5, completed: 55 }, 50)).toEqual({});
  });

  it("stops counter work disposing more than was pending, and says the limit", () => {
    expect(entryCrossFieldErrors(1, { ...zero, received: 5, completed: 56 }, 50)).toEqual({
      completed: "Disposed can be at most 55 (opening pending 50 + received 5)",
    });
  });

  it.each([1, 3, 4, 7])("service %i: an amount does not raise the limit", (id) => {
    expect(entryCrossFieldErrors(id, { ...zero, completed: 5, amountPaise: 50_000 } as never, 4)).toHaveProperty("completed");
    expect(entryCrossFieldErrors(id, { ...zero, completed: 5, amountPaise: 50_000 } as never, 5)).toEqual({});
  });

  it("the limit and the later-day refusal read plainly in both languages", () => {
    const limit = "Disposed can be at most 55 (opening pending 50 + received 5)";
    expect(runtimeText(limit, "en")).toBe(limit);
    expect(runtimeText(limit, "hi")).toBe("निस्तारित अधिकतम 55 हो सकता है (प्रारंभिक लंबित 50 + प्राप्त 5)");
    const later = "Invalid pending balance on 2026-10-03 (service 26)";
    expect(runtimeText(later, "en")).toContain("below zero on 03-10-2026");
    expect(runtimeText(later, "hi")).toContain("03-10-2026");
  });

  // Deleted with the rules they asserted, not weakened:
  //   "keeps the within-SLA rule everywhere, since it compares like with like"
  //     — its premise is the one the review overturned. No shape collects
  //       slaWithinTime, so the rule can only refuse an entry on a field the
  //       office cannot see.
  //   "reports every broken rule at once, not just the first"
  //     — three of the four cross-field rules are gone, so there is no longer a
  //       plural to report. The surviving rule is covered above, and the form
  //       still aggregates ward and figure errors together (daily-entry tests).

  // A rule applies only where the shape collects both operands, so a
  // pre-cutover entry's retired figures can never block a correction to the
  // figure the office can see. Mirrors MonitoringRules.Collects on the server.
  it.each([1, 2, 15])("a rule on a field no shape collects: service %i", (serviceId) => {
    expect(
      entryCrossFieldErrors(serviceId, {
        ...zero,
        received: 7,
        completed: 1,
        slaWithinTime: 9,
        complaintsReceived: 2,
        complaintsResolved: 5,
        fieldReceived: 1,
        fieldCompleted: 4,
      }, 0),
    ).toEqual({});
  });
});

describe("the pending balance", () => {
  // applyActivity is the frontend's copy of MonitoringRules.Derive. Field work
  // must not move the service balance there either, or the form shows a
  // negative closing figure the server would reject.
  it("does not move for work on the ground", () => {
    const after = applyActivity(
      { service: 0, complaints: 0, field: 0 },
      { ...zero, serviceId: 15, completed: 5 },
    );
    expect(after.service).toBe(0);
  });

  it("leaves an existing balance untouched for work on the ground", () => {
    const after = applyActivity(
      { service: 7, complaints: 0, field: 0 },
      { ...zero, serviceId: 15, received: 2, completed: 5 },
    );
    expect(after.service).toBe(7);
  });

  it("still moves for counter work", () => {
    const after = applyActivity(
      { service: 0, complaints: 0, field: 0 },
      { ...zero, serviceId: 1, received: 5, completed: 2 },
    );
    expect(after.service).toBe(3);
  });
});

describe("revenue services and the pending balance", () => {
  const open = { service: 7, complaints: 0, field: 0 };

  it.each([2, 5, 6])("service %i: payments received leave the balance unchanged", (serviceId) => {
    const after = applyActivity(open, { ...zero, serviceId, received: 40 });
    expect(after.service).toBe(7);
  });

  it.each([1, 12, 25])("service %i: counter closing balance is unaffected", (serviceId) => {
    const after = applyActivity(open, { ...zero, serviceId, received: 40, completed: 15 });
    expect(after.service).toBe(32);
  });

  it("still moves for the grievance service (counter shape)", () => {
    const after = applyActivity(
      { service: 0, complaints: 0, field: 0 },
      { ...zero, serviceId: 12, received: 5, completed: 2 },
    );
    expect(after.service).toBe(3);
  });
});

// Break caught: the stored ward drifting from `Ward N` (one space, no leading
// zero, 1 to 53). The server enforces the same format; neither side keeps a list.
describe("counterRevenue services and the pending balance", () => {
  // Money beside a queue: the amount is collected but is not a case, so the
  // balance moves by received minus completed exactly as on counter.
  it.each([1, 3, 4, 7])("service %i moves its balance and ignores the amount", (serviceId) => {
    const after = applyActivity(
      { service: 7, complaints: 0, field: 0 },
      { ...zero, serviceId, received: 40, completed: 15, amountPaise: 123_400 },
    );
    expect(after.service).toBe(32);
  });
});

describe("the canonical ward", () => {
  // Break caught: two constants for one municipal fact. Daily entry and field visits must
  // read the same bound, so the last ward is accepted by both and the next by neither.
  it("shares its bound with the field-visit form", () => {
    expect(isCanonicalWard(`Ward ${WARD_MAX}`)).toBe(true);
    expect(isCanonicalWard(`Ward ${WARD_MAX + 1}`)).toBe(false);
  });

  // Break caught: the bound changing while the message (an exact i18n key) still says 53.
  it("names the bound in its message", () =>
    expect(WARD_MESSAGE).toBe(`Select a ward from 1 to ${WARD_MAX}`));

  // Surrounding whitespace is tolerated because the server trims before it stores.
  it.each(["Ward 1", "Ward 11", "Ward 53", " Ward 11 ", "Ward 11 ", "\tWard 11"])("accepts %s", (ward) =>
    expect(isCanonicalWard(ward)).toBe(true),
  );

  it.each([
    "Ward 0", "Ward 54", "ward 11", "Ward 011", "Ward 11, Konka",
    "Ward  11", "11", "Ward", "", " ", "Ward  ", "Ward 1.5", "Ward ٣", "Ward ११",
  ])("rejects %j", (ward) => expect(isCanonicalWard(ward)).toBe(false));

  it("rejects what is not a string", () => {
    expect(isCanonicalWard(undefined)).toBe(false);
    expect(isCanonicalWard(11)).toBe(false);
  });
});
