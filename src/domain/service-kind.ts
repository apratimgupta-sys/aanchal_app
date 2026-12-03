import services from "../shared/services.json" with { type: "json" };
import withdrawn from "../shared/daily-entry-withdrawn.json" with { type: "json" };

// What a service is actually counting, taken from the Service Master's
// Primary Monitoring Unit column rather than a hand-kept list of ids.
//
//   counter   — cases that arrive, queue and get disposed
//   counterRevenue — cases that arrive, queue and get disposed AND money taken
//               on them (an application with a fee): a queue and money together
//   revenue   — payments taken; nothing queues
//   fieldwork — work done on the ground, often with no request behind it
//   grievance — complaint handling, which service 12 does record: a complaint
//               arrives, waits and is disposed of, so it takes the counter
//               shape and moves the pending balance like any other queue
//
// The kind says what a service counts; it does not say what the form asks for.
// Nothing downstream may be keyed on `kind` — use formShape below, which maps
// grievance onto counter. Keying the shape predicates on kind is what would
// quietly stop service 12's balance from moving.
export type ServiceKind = "counter" | "counterRevenue" | "revenue" | "fieldwork" | "grievance";

const KIND_BY_UNIT: Record<string, ServiceKind> = {
  Applications: "counter",
  "Applications / Licences": "counter",
  "Applications / Connections": "counter",
  Cases: "counter",
  Registrations: "counter",
  "Beneficiaries / Applications": "counter",
  "Beneficiaries / Licences": "counter",
  Bookings: "counter",
  "Applications / ₹": "counterRevenue",
  "Cases / ₹": "counterRevenue",
  "Transactions / ₹": "revenue",
  Complaints: "grievance",
  "Requests / Trips": "fieldwork",
  "Requests / Activities": "fieldwork",
  "Complaints / Repairs": "fieldwork",
  "Works / Complaints": "fieldwork",
  "Field Works": "fieldwork",
};

export const KNOWN_UNITS = Object.keys(KIND_BY_UNIT);

const KIND_BY_ID = new Map<number, ServiceKind>(
  services.map((s) => [s.id, KIND_BY_UNIT[s.unit] ?? "counter"]),
);

// A service that is reported in parts names its parts in the service master: each part carries
// `parent`, the id of the heading. The heading is not reported itself. TWIN: MonitoringRules.GroupHeadings in
// the backend repo and "groupHeadings" in shape-twin.fixture.json.
const PARENT = new Map<number, number>(
  services.flatMap((s) => ("parent" in s ? [[s.id, s.parent as number] as [number, number]] : [])),
);
export const parentOf = (serviceId: number): number | undefined => PARENT.get(serviceId);
export const childrenOf = (serviceId: number): readonly number[] =>
  services.filter((s) => PARENT.get(s.id) === serviceId).map((s) => s.id);
export const isHeading = (serviceId: number): boolean => childrenOf(serviceId).length > 0;

// What the dropdown over a heading's parts is labelled, in both languages. It is data on the heading in the
// service master (`partLabel`), so a new heading brings its own wording and the form spells none out.
export type PartLabel = { en: string; hi: string };
const PART_LABEL = new Map<number, PartLabel>(
  services.flatMap((s) => ("partLabel" in s ? [[s.id, s.partLabel as PartLabel] as [number, PartLabel]] : [])),
);
export const partLabelOf = (headingId: number): PartLabel => {
  const label = PART_LABEL.get(headingId);
  if (label === undefined) throw new Error(`Service ${headingId} has no part label`);
  return label;
};

// How a service is named where it stands alone, on the dashboard: a part carries its heading's group name in
// front ("Data Correction Application: Holding Application (SAF)"), so a row reads on its own and cannot be
// mistaken for the plain service of the same name. The group name is data on the heading (`groupName`).
const GROUP_NAME = new Map<number, PartLabel>(
  services.flatMap((s) => ("groupName" in s ? [[s.id, s.groupName as PartLabel] as [number, PartLabel]] : [])),
);
export function dashboardName(serviceId: number, lang: "en" | "hi"): string {
  const own = services.find((s) => s.id === serviceId);
  if (own === undefined) return String(serviceId);
  const name = lang === "hi" ? own.name : own.en;
  const heading = parentOf(serviceId);
  if (heading === undefined) return name;
  const group = GROUP_NAME.get(heading);
  if (group === undefined) throw new Error(`Service ${heading} has no group name`);
  return `${lang === "hi" ? group.hi : group.en}: ${name}`;
}

// An id or unit we do not recognise falls back to counter work, which keeps
// the stricter rules rather than quietly dropping them.
export function serviceKind(serviceId: number): ServiceKind {
  return KIND_BY_ID.get(serviceId) ?? "counter";
}

// The four shapes the daily entry form takes. Grievance handling is a queue
// of cases like any other, so it takes the counter shape. counterRevenue is
// the one shape where a queue and money coexist (services 1, 3, 4 and 7;
// 7's four parts, 26 to 29, take no money and are counter services).
//
// TWIN: MonitoringRules.FormShape in the backend repo
// (src/Anchal.Domain/CommissionerMonitoring/Rules/MonitoringRules.cs), which
// hardcodes the same four sets because the backend has no service master.
// This side derives them from services.json's `unit` column, so the two agree
// only by hand. An edit to either must be made in both, in the same change: a
// service that validates and derives under one shape and renders under another
// re-derives its whole closing history on the next read. Changing a `unit`
// string is an edit to both. The order of the collected fields is part of the
// twin: tests/domain/shape-twin.fixture.json holds the golden table, and the
// backend repo carries the identical file.
export type FormShape = "counter" | "counterRevenue" | "revenue" | "fieldwork";

export function formShape(serviceId: number): FormShape {
  const kind = serviceKind(serviceId);
  return kind === "grievance" ? "counter" : kind;
}

// Only the shapes with a queue move the pending balance: counter, and
// counterRevenue, whose services were counter services with opening balances
// already locked in.
export function movesPendingBalance(serviceId: number): boolean {
  const shape = formShape(serviceId);
  return shape === "counter" || shape === "counterRevenue";
}

// Services taken off the daily entry by the client's decision rather than by
// shape: six hidden (they may return) and one removed. There is nothing to
// derive them from, so they are data, kept in one file and never spelled out in
// code. Mirrors MonitoringRules.HiddenFromDailyEntry / RemovedFromDailyEntry on
// the server; both sides are asserted against "dailyEntryWithdrawn" in
// tests/domain/shape-twin.fixture.json.
const WITHDRAWN: ReadonlySet<number> = new Set<number>([...withdrawn.hidden, ...withdrawn.removed]);

// Whether the daily entry collects this service at all. The field-work services
// are reported by field officers as visits (derived from the shape, never from
// a list of ids), the withdrawn services above are off the entry by decision,
// and a heading is not reported itself: its parts are reported instead.
// Mirrors MonitoringRules.DailyEntryCollects on the server. Every service stays
// in the master and keeps its shape, so entries already filed stay readable;
// this narrows what the entry form offers and nothing else.
export function dailyEntryCollects(serviceId: number): boolean {
  return formShape(serviceId) !== "fieldwork" && !WITHDRAWN.has(serviceId) && !isHeading(serviceId);
}

// Whether the clerk's list shows this service as an item: every service the daily entry collects that is not
// a part, and every heading whose parts it collects. A part is reached through its heading's dropdown.
export const listedOnEntry = (serviceId: number): boolean =>
  (dailyEntryCollects(serviceId) && parentOf(serviceId) === undefined) ||
  (isHeading(serviceId) && childrenOf(serviceId).some(dailyEntryCollects));

// Whether a service is reported as a field visit. The mirror image of the
// daily entry: field work is filed by officers as visits and nothing else is.
// Derived from the shape. Mirrors MonitoringRules.IsFieldWork on the server.
export function reportedAsVisit(serviceId: number): boolean {
  return formShape(serviceId) === "fieldwork";
}

// What the daily form actually asks a service for, by shape: two numbers
// instead of nine. Everything else in the record is retired — kept for the
// entries already filed with it, collected from nobody.
// Mirrors MonitoringRules.CollectedFields on the server.
const COLLECTED: Record<FormShape, readonly string[]> = {
  counter: ["received", "completed"],
  counterRevenue: ["received", "completed", "amountPaise"],
  revenue: ["received", "amountPaise"],
  fieldwork: ["completed"],
};

export function collectedFields(serviceId: number): readonly string[] {
  return COLLECTED[formShape(serviceId)];
}

// A cross-field rule can only be acted on if the office is asked for BOTH of
// its operands. Keyed to anything else, the message names a field the form
// does not render, so the office sees "Please correct the highlighted fields"
// with nothing highlighted and no way to save. The retired fields keep their
// stored values through a correction, so their consistency holds by
// construction.
export function collects(serviceId: number, ...fields: string[]): boolean {
  const collected = collectedFields(serviceId);
  return fields.every((f) => collected.includes(f));
}
