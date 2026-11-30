import services from "../shared/services.json" with { type: "json" };
import { childrenOf, dailyEntryCollects, formShape, listedOnEntry, parentOf } from "./service-kind";

// The clerk's list, in the order the entry form shows it: the services that keep a queue first, then the
// collections, each group in service-master order. A service that is reported in parts is one item here (its
// heading); its parts are reached through a dropdown. The dashboard lists and numbers services the same way, so
// the Commissioner and the clerk mean the same thing by "service 04".
//
// TWIN: the entry form groups and renders this list itself (GROUPS and the render order in
// src/client/pages/DailyEntry.tsx). Both are held against the hand-written oracle in tests/ui/service-position.ts.
const afterTheQueues = (serviceId: number) => (formShape(serviceId) === "revenue" ? 1 : 0);
// The place a service sorts at: its own, or its heading's when it is a part.
const anchor = (serviceId: number) => parentOf(serviceId) ?? serviceId;
const MASTER_INDEX = new Map<number, number>(services.map((s, i) => [s.id, i]));

export const ENTRY_LIST = services
  .filter((s) => listedOnEntry(s.id))
  .map((service, index) => ({ service, index }))
  .sort((a, b) => afterTheQueues(a.service.id) - afterTheQueues(b.service.id) || a.index - b.index)
  .map((x) => x.service);

// What the dashboard lists: every service the daily entry collects. A part sorts where its heading does.
export const DAILY_SERVICES = services
  .filter((s) => dailyEntryCollects(s.id))
  .map((service, index) => ({ service, index }))
  .sort(
    (a, b) =>
      afterTheQueues(anchor(a.service.id)) - afterTheQueues(anchor(b.service.id)) ||
      MASTER_INDEX.get(anchor(a.service.id))! - MASTER_INDEX.get(anchor(b.service.id))! ||
      a.index - b.index,
  )
  .map((x) => x.service);

const NUMBER = new Map<number, string>();
ENTRY_LIST.forEach((s, i) => NUMBER.set(s.id, String(i + 1).padStart(2, "0")));
for (const item of ENTRY_LIST)
  childrenOf(item.id)
    .filter(dailyEntryCollects)
    .forEach((id, i) => NUMBER.set(id, `${NUMBER.get(item.id)}.${i + 1}`));

// The service's place in the clerk's list as the form prints it ("01" to "10"), and a part's place under its
// heading ("04.1"). Display only: the id is what is stored and sent.
export function displayNumber(serviceId: number): string {
  const number = NUMBER.get(serviceId);
  if (number === undefined) throw new Error(`Service ${serviceId} is not on the daily entry`);
  return number;
}
