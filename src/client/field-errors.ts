import services from "../shared/services.json" with { type: "json" };
import { OPENING_SERVICES } from "../domain/opening-balances";

// The API reports field errors under JSON paths ("input.received", "balances[3].opening.field",
// "startDate"). These helpers translate them to the keys the forms use.

export function normalizeFieldErrors(
  errors?: Record<string, string> | null,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(errors ?? {}))
    out[key.replace(/^input\./, "")] = message;
  return out;
}

// The server counts its rows over the whole service master; the screen lists only the services with a queue. A row
// the screen does not list has no box to point at.
export function setupErrorTarget(key: string): "date" | `pending.${number}` | null {
  if (key === "startDate") return "date";
  const match = /^balances\[(\d+)\]\.opening\.service$/.exec(key);
  const id = match && services[Number(match[1])]?.id;
  const row = OPENING_SERVICES.findIndex((s) => s.id === id);
  return row < 0 ? null : `pending.${row}`;
}
