import { useContext, useState } from "react";
import { CalendarDays, MapPin, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import services from "../../shared/services.json";
import type { FieldVisitView } from "../../shared/types";
import { listVisits } from "../field-visits";
import { indiaToday } from "../lib/dates";
import { myVisitsQueryKey } from "../session-caches";
import { Language, useText } from "../i18n";
import { activityIcon } from "../activity-icon";
import { brandPrimary } from "../brand";
import PageHead from "../components/PageHead";
import PageSections, { goTo } from "../components/PageSections";
import Pager, { VISITS_PER_PAGE } from "../components/Pager";
import SectionCard from "./dashboard/SectionCard";
import { rangeLabel } from "./dashboard/format";
import VisitLocation from "../components/VisitLocation";
import VisitDetails from "../components/VisitDetails";
import { Button, leadingBody, leadingHeading, leadingHelp } from "../ui";

const DAYS_SHOWN = 30;

function daysBefore(date: string, days: number): string {
  const start = new Date(`${date}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - days);
  return start.toISOString().slice(0, 10);
}

function firstLine(text: string): string {
  return text.split("\n")[0];
}

// The visits under the day they were made, days and visits both in the order the server sent them.
function byDay(rows: FieldVisitView[]): [day: string, visits: FieldVisitView[]][] {
  const days = new Map<string, FieldVisitView[]>();
  for (const row of rows) days.set(row.visitDate, [...(days.get(row.visitDate) ?? []), row]);
  return [...days];
}

export default function MyVisits({ officerId, onRecord }: { officerId: string; onRecord?: () => void }) {
  const text = useText();
  const lang = useContext(Language);
  const to = indiaToday();
  const from = daysBefore(to, DAYS_SHOWN);
  const [page, setPage] = useState(1);
  const { data, isPending, isError } = useQuery({
    queryKey: [...myVisitsQueryKey(officerId, from, to), String(page)],
    queryFn: () => listVisits({ from, to, page }),
  });

  const serviceName = (id: number) => {
    const service = services.find((entry) => entry.id === id);
    return service ? text(service.en, service.name) : String(id);
  };

  const first = (page - 1) * VISITS_PER_PAGE + 1;
  const days = byDay(data?.rows ?? []);
  const dayName = (day: string) => rangeLabel({ from: day, to: day }, lang);
  const visitCount = (count: number) => text(`${count} ${count === 1 ? "visit" : "visits"}`, `${count} निरीक्षण`);
  const note = `m-0 font-label text-[14px] ${leadingBody} text-brand-muted`;

  return (
    <div className="grid min-w-0 gap-6">
      {days.length > 0 && (
        <PageSections sections={days.map(([day, rows]) => ({ id: `day-${day}`, label: dayName(day), icon: CalendarDays, count: rows.length }))} />
      )}
      <PageHead title={text("My visits", "मेरे निरीक्षण")}>
        {/* Without a sidebar the page tabs, one of them this same link, are right above. */}
        {onRecord && (
          <Button type="button" className={`${brandPrimary} max-lg:hidden`} onClick={onRecord}>
            <Plus aria-hidden="true" className="size-4" />
            {text("Record a visit", "निरीक्षण दर्ज करें")}
          </Button>
        )}
      </PageHead>
      <SectionCard
        id="visit-history"
        eyebrow={text("FIELD OFFICER", "क्षेत्रीय अधिकारी")}
        title={text("Visit history", "निरीक्षण का इतिहास")}
        range={{ from, to }}
        badge={
          <span className={`rounded-full bg-brand-chip px-3 py-1 font-label text-[12.5px] font-semibold ${leadingHelp} text-brand`}>
            {text(`Last ${DAYS_SHOWN} days`, `पिछले ${DAYS_SHOWN} दिन`)}
          </span>
        }
        error={isError ? text("Could not load your visits. Try again.", "आपके निरीक्षण लोड नहीं हो सके। पुनः प्रयास करें।") : null}
      >
        {isPending && <p className={note}>{text("Loading…", "लोड हो रहा है…")}</p>}
        {data && data.rows.length === 0 && (
          <p className={`${note} flex items-center gap-3 rounded-[12px] bg-brand-tint px-5 py-4 text-brand-ink`}>
            <MapPin aria-hidden="true" className="size-[18px] shrink-0 text-brand" />
            {text("No visits recorded yet.", "अभी कोई निरीक्षण दर्ज नहीं है।")}
          </p>
        )}
        {/* The server sends one page of visits; when there are more, the list must not pass for all of them. */}
        {data && data.rows.length > 0 && data.total > data.rows.length && (
          <p className={note}>
            {text(
              `Showing visits ${first} to ${first + data.rows.length - 1} of ${data.total}.`,
              `${data.total} में से निरीक्षण ${first} से ${first + data.rows.length - 1} दिखाए जा रहे हैं।`,
            )}
          </p>
        )}
        {days.map(([day, rows]) => (
          <section key={day} aria-labelledby={`day-${day}-heading`} className="grid min-w-0 scroll-mt-5 gap-3 pt-2">
            <div className="flex flex-wrap items-baseline gap-x-4">
              <h3
                id={`day-${day}-heading`}
                tabIndex={-1}
                className={`m-0 font-display text-[17px] font-bold ${leadingHeading} text-brand-ink focus:outline-none`}
              >
                <CalendarDays aria-hidden="true" className="mr-2.5 inline size-[18px] align-[-2px] text-brand" strokeWidth={1.75} />
                {dayName(day)}
              </h3>
              <span className={`font-label text-[13.5px] ${leadingBody} text-brand-muted`}>{visitCount(rows.length)}</span>
            </div>
            <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {rows.map((row) => {
                const Icon = activityIcon(row.serviceId);
                return (
                  <li
                    key={row.id}
                    data-testid={`visit-${row.id}`}
                    data-voided={row.voidedAt ? "" : undefined}
                    className={`flex min-w-0 flex-col overflow-hidden rounded-[16px] border border-brand-line bg-card font-label text-[14px] ${leadingBody} [overflow-wrap:anywhere] ${row.voidedAt ? "text-brand-muted line-through" : "text-brand-ink"}`}
                  >
                    <div className="grid flex-1 content-start gap-3 p-5">
                      <div className="flex items-start gap-3.5">
                        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-brand-chip text-brand">
                          <Icon className="size-5" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0">
                          <h4 className={`m-0 text-[15.5px] font-semibold ${leadingHelp}`}>{serviceName(row.serviceId)}</h4>
                          <p className={`m-0 mt-0.5 text-[13.5px] ${leadingHelp} text-brand-muted`}>
                            {row.visitTime} · {text("Anchal", "अंचल")} {row.officeId} · {text("Ward", "वार्ड")} {row.ward}
                          </p>
                        </div>
                      </div>
                      <p className="m-0 whitespace-pre-wrap">{firstLine(row.issueAction)}</p>
                      <VisitDetails serviceId={row.serviceId} details={row.details} className="sm:[&_dd]:text-right" />
                      {row.voidedAt && (
                        // Atomic inline: the row's strike-through does not run through the reason.
                        <p className="m-0">
                          <span className="inline-block font-medium text-destructive">
                            {text("Voided", "निरस्त")}: {row.voidReason}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 bg-brand-locked px-5 py-1">
                      <VisitLocation gps={row.gps} ward={row.ward} visitDate={row.visitDate} visitTime={row.visitTime} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {data && data.total > VISITS_PER_PAGE && (
          <div className="border-t border-brand-rule pt-4">
            {/* The pager is at the foot of a long list, so the next page starts back at the list's heading. */}
            <Pager
              page={page}
              total={data.total}
              onPage={(next) => {
                setPage(next);
                goTo("visit-history");
              }}
            />
          </div>
        )}
      </SectionCard>
    </div>
  );
}
