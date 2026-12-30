// The Engineering Section's works, as the server sends them. Amounts are in rupees.
export type WorkStage = "held" | "progress" | "agreement" | "tender" | "cancelled" | "completed";
export type EngineeringWork = {
  no: number;
  name: string;
  contractor: string | null;
  head: string | null;
  wards: number[];
  // Written "RMC" in the report's ward column.
  cityWide: boolean;
  stage: WorkStage;
  remark: string | null;
  physical: number;
  approvalNo: string | null;
  approvalDates: string[];
  approved: number;
  agreementDate: string | null;
  agreement: number | null;
  duration: string | null;
  due: string | null;
  spent: number;
};

// What needs a decision first; finished work last. The list is sorted this way too.
export const STAGES: WorkStage[] = ["held", "progress", "agreement", "tender", "cancelled", "completed"];

export type WorkCheck = "late" | "over";
export type WorkFilters = { search: string; ward: "" | "RMC" | number; stage: WorkStage | null; check: WorkCheck | null };

const DAY = 86_400_000;
export function daysLate(work: EngineeringWork, today: string): number {
  if (!work.due || work.stage === "completed" || work.stage === "cancelled") return 0;
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(work.due)) / DAY));
}
export const overAgreement = (work: EngineeringWork) =>
  work.agreement === null ? 0 : Math.max(0, work.spent - work.agreement);

const passes = (work: EngineeringWork, check: WorkCheck, today: string) =>
  check === "late" ? daysLate(work, today) > 0 : overAgreement(work) > 0;

export function filterWorks(works: EngineeringWork[], filters: WorkFilters, today: string): EngineeringWork[] {
  const words = filters.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return works
    .filter((work) => {
      if (filters.stage && work.stage !== filters.stage) return false;
      if (filters.check && !passes(work, filters.check, today)) return false;
      if (filters.ward === "RMC" ? !work.cityWide : filters.ward !== "" && !work.wards.includes(filters.ward)) return false;
      const text = `${work.no} ${work.name} ${work.contractor ?? ""} ${work.remark ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort(
      (a, b) =>
        STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || daysLate(b, today) - daysLate(a, today) || a.no - b.no,
    );
}

export function totals(works: EngineeringWork[]) {
  const sum = (value: (work: EngineeringWork) => number) => works.reduce((total, work) => total + value(work), 0);
  const spent = sum((work) => work.spent);
  return {
    approved: sum((work) => work.approved),
    agreement: sum((work) => work.agreement ?? 0),
    spent,
    // One work that is most of the money hides what the total says about the rest.
    dominant: works.length > 1 ? (works.find((work) => work.spent > spent / 2) ?? null) : null,
  };
}
