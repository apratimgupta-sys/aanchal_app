import services from "../shared/services.json" with { type: "json" };
import type { Balances } from "../shared/types";
import { DAILY_SERVICES } from "./daily-entry-order";
import { movesPendingBalance } from "./service-kind";

// The services an office is asked an opening balance for: those the daily entry collects and that keep a queue.
// Payments have no queue, field work is reported by officers, and headings and withdrawn services are not
// reported, so a number typed for any of them would be read by no screen.
export const OPENING_SERVICES = DAILY_SERVICES.filter((s) => movesPendingBalance(s.id));

export type OpeningBalance = { serviceId: number; opening: Balances };

// The server takes every service in the master with three figures each. The ones the screen does not ask for go as 0.
export function fullBalances(pending: ReadonlyMap<number, number>): OpeningBalance[] {
  for (const id of pending.keys())
    if (!OPENING_SERVICES.some((s) => s.id === id)) throw new Error(`Service ${id} has no opening balance`);
  return services.map((s) => ({
    serviceId: s.id,
    opening: { service: pending.get(s.id) ?? 0, complaints: 0, field: 0 },
  }));
}

export const PENDING_MAX = 1_000_000_000;
export const PENDING_MESSAGES = {
  empty: "Enter a number. Type 0 if nothing is pending.",
  digits: "Use digits only, for example 25",
  max: "Enter a number up to 1,000,000,000",
} as const;

// What a clerk typed, read strictly: these numbers are saved once and cannot be changed, so nothing is guessed.
export function parsePending(raw: string): { value: number } | { error: string } {
  const text = raw.trim();
  if (text === "") return { error: PENDING_MESSAGES.empty };
  if (!/^[0-9]+$/.test(text)) return { error: PENDING_MESSAGES.digits };
  const value = Number(text);
  return value > PENDING_MAX ? { error: PENDING_MESSAGES.max } : { value };
}
