import { Button, Field } from "../../ui";
import { brandFilter, brandFilterBox } from "../../brand";
import { useText } from "../../i18n";
import { todayIST } from "../../../domain/ledger";
import type { PeriodKind, PeriodValue } from "../../../domain/period";

export const ALL_PERIODS: readonly PeriodKind[] = ["today", "week", "month", "custom"];
export const CHART_PERIODS: readonly PeriodKind[] = ["week", "month", "custom"];

export default function PeriodPicker({
  name,
  value,
  onChange,
  kinds = ALL_PERIODS,
}: {
  name: string;
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
  kinds?: readonly PeriodKind[];
}) {
  const t = useText();
  const label: Record<PeriodKind, string> = {
    today: t("Today", "आज"),
    week: t("Past 7 days", "पिछले 7 दिन"),
    month: t("This month", "इस माह"),
    custom: t("Custom", "कस्टम"),
  };
  return (
    <>
      <div role="group" aria-label={t("Period", "अवधि")} className="flex flex-wrap items-center gap-1 rounded-[12px] bg-brand-chip/70 p-1">
        {kinds.map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            className="rounded-[9px] border-transparent bg-transparent px-3.5 py-2 font-label text-[13.5px] font-normal text-brand-muted focus-visible:outline-brand enabled:hover:bg-white/70 aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-brand aria-pressed:shadow-[0_1px_4px_rgb(37_84_150/0.18)] min-w-[44px] max-sm:px-1.5 max-sm:text-[13px]"
            aria-pressed={value.kind === kind}
            onClick={() => onChange({ ...value, kind })}
          >
            {label[kind]}
          </Button>
        ))}
      </div>
      {value.kind === "custom" && (
        <>
          <Field className={brandFilter}>
            {t("From date", "प्रारंभ तिथि")}
            <input
              id={`${name}-from`}
              type="date"
              className={brandFilterBox}
              max={todayIST()}
              value={value.from}
              onChange={(e) => onChange({ ...value, from: e.target.value })}
            />
          </Field>
          <Field className={brandFilter}>
            {t("To date", "अंतिम तिथि")}
            <input
              id={`${name}-to`}
              type="date"
              className={brandFilterBox}
              max={todayIST()}
              value={value.to}
              onChange={(e) => onChange({ ...value, to: e.target.value })}
            />
          </Field>
        </>
      )}
    </>
  );
}
