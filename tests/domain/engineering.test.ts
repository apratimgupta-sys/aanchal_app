import { describe, expect, it } from "vitest";
import { daysLate, filterWorks, overAgreement, totals, type EngineeringWork, type WorkFilters } from "../../src/domain/engineering";

const TODAY = "2026-12-30";
export const work = (over: Partial<EngineeringWork>): EngineeringWork => ({
  no: 1, name: "Paver block road", contractor: "Asha Construction", head: null, wards: [4], cityWide: false, stage: "progress",
  remark: "60% done", physical: 60, approvalNo: "5", approvalDates: ["2024-03-16"], approved: 1000, agreementDate: "2025-01-15",
  agreement: 900, duration: "90 Days", due: "2026-12-20", spent: 100, ...over,
});
const all: WorkFilters = { search: "", ward: "", stage: null, check: null };
const numbers = (works: EngineeringWork[], filters: Partial<WorkFilters>) => filterWorks(works, { ...all, ...filters }, TODAY).map((w) => w.no);

describe("engineering works", () => {
  it("counts days late only for work that is still to be finished", () => {
    expect(daysLate(work({}), TODAY)).toBe(10);
    expect(daysLate(work({ due: TODAY }), TODAY)).toBe(0);
    expect(daysLate(work({ due: null }), TODAY)).toBe(0);
    expect(daysLate(work({ stage: "completed" }), TODAY)).toBe(0);
    expect(daysLate(work({ stage: "cancelled" }), TODAY)).toBe(0);
  });

  it("says nothing is over an agreement that is not there", () => {
    expect(overAgreement(work({ agreement: null, spent: 50 }))).toBe(0);
    expect(overAgreement(work({ agreement: 900, spent: 950 }))).toBe(50);
  });

  it("puts what is held up first, then the most overdue, and completed work last", () => {
    expect(numbers([
      work({ no: 1, stage: "completed" }), work({ no: 2, due: "2026-12-01" }), work({ no: 3, due: "2025-12-01" }), work({ no: 4, stage: "held" }),
    ], {})).toEqual([4, 3, 2, 1]);
  });

  it("finds a work that spans wards under each of them, and not under a ward whose number it contains", () => {
    const works = [work({ no: 1, wards: [25, 26] }), work({ no: 2, wards: [2] }), work({ no: 3, wards: [], cityWide: true })];
    expect(numbers(works, { ward: 26 })).toEqual([1]);
    expect(numbers(works, { ward: 2 })).toEqual([2]);
    expect(numbers(works, { ward: "RMC" })).toEqual([3]);
  });

  it("searches name, contractor and remark together", () => {
    const works = [work({ no: 7 }), work({ no: 8, contractor: null, remark: "Land dispute" })];
    expect(numbers(works, { search: " asha PAVER " })).toEqual([7]);
    expect(numbers(works, { search: "dispute" })).toEqual([8]);
  });

  it("names the one work that is most of the spending, but not when it is the only one", () => {
    const big = work({ no: 207, spent: 5000 });
    expect(totals([big, work({})]).dominant?.no).toBe(207);
    expect(totals([big]).dominant).toBeNull();
    expect(totals([work({ spent: 0 }), work({ spent: 0 })]).dominant).toBeNull();
  });
});
