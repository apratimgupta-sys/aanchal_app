import { useState } from "react";
import { useText } from "../../i18n";
import type { PeriodValue } from "../../../domain/period";
import { WARD_MAX, WARD_MIN } from "../../../domain/visit";
import { getVisitSummary } from "../../dashboard-data";
import PeriodPicker from "./PeriodPicker";
import SectionCard from "./SectionCard";
import { useSection } from "./useSection";

const SHADE = [
  "border border-brand-box bg-card text-brand-muted",
  "bg-ward-1 text-brand-ink",
  "bg-ward-2 text-brand-ink",
  "bg-ward-3 text-white",
] as const;
const shade = (visits: number) => SHADE[Math.min(visits, 3)];

export default function WardSection() {
  const t = useText();
  const [period, setPeriod] = useState<PeriodValue>({ kind: "today", from: "", to: "" });
  const { data, range, error } = useSection("wards", period, {}, getVisitSummary);

  const numbers = Array.from({ length: WARD_MAX - WARD_MIN + 1 }, (_, i) => WARD_MIN + i);
  const counts = new Map((data?.wards ?? []).map((w) => [w.ward, w.visits]));
  const none = numbers.filter((n) => !counts.get(n)).length;

  const legend: [string, string][] = [
    [t("None", "कोई नहीं"), SHADE[0]],
    ["1", SHADE[1]],
    ["2", SHADE[2]],
    [t("3 or more", "3 या अधिक"), SHADE[3]],
  ];

  return (
    <SectionCard
      id="wards"
      range={range}
      title={t("Where the visits were", "निरीक्षण कहाँ हुए")}
      subtitle={
        data
          ? t(
              `All ${WARD_MAX} wards. ${none} had no visit in this period.`,
              `सभी ${WARD_MAX} वार्ड। इस अवधि में ${none} वार्डों में कोई निरीक्षण नहीं हुआ।`,
            )
          : undefined
      }
      filters={
        <>
          <PeriodPicker name="wards" value={period} onChange={setPeriod} />
          <ul data-ward-legend className="m-0 flex list-none flex-wrap items-center gap-x-5 gap-y-1.5 p-0 font-label text-[13.5px]">
            {legend.map(([label, classes]) => (
              <li key={label} className="flex items-center gap-2 text-brand-muted">
                <span aria-hidden className={`inline-block size-3.5 rounded-sm ${classes}`} />
                {label}
              </li>
            ))}
          </ul>
        </>
      }
      error={error}
    >
      {data && (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-2 p-0 lg:grid-cols-[repeat(14,minmax(0,1fr))]">
          {numbers.map((n) => {
            const visits = counts.get(n) ?? 0;
            return (
              <li
                key={n}
                data-ward={n}
                className={`grid h-9 place-items-center rounded-[9px] font-label tabular-nums ${shade(visits)}`}
              >
                <span className="sr-only">
                  {t(
                    `Ward ${n}, ${visits === 0 ? "no visits" : visits === 1 ? "1 visit" : `${visits} visits`}`,
                    `वार्ड ${n}, ${visits === 0 ? "कोई निरीक्षण नहीं" : `${visits} निरीक्षण`}`,
                  )}
                </span>
                <span aria-hidden="true" data-ward-number className="text-[13.5px] leading-[1] [html[lang=hi]_&]:leading-[1]">
                  {n}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
