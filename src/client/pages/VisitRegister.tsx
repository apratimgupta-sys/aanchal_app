import { useContext, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Brush, Building2, CalendarDays, ClipboardList, CloudFog, Construction, Lamp, ListFilter, MapPin, PawPrint, Table2, TreeDeciduous, Truck, UserRound, Waves, type LucideIcon } from "lucide-react";
import services from "../../shared/services.json";
import { reportedAsVisit } from "../../domain/service-kind";
import type { FieldVisitView } from "../../shared/types";
import { WARD_MAX, WARD_MIN } from "../../domain/visit";
import { listVisits, voidVisit, type VisitFilters } from "../field-visits";
import { listOfficers } from "../officers";
import { RequestError } from "../api";
import { indiaToday } from "../lib/dates";
import { Language, runtimeText, useText } from "../i18n";
import VisitLocation from "../components/VisitLocation";
import VisitDetails from "../components/VisitDetails";
import PageHead from "../components/PageHead";
import PageSections from "../components/PageSections";
import { brandField, brandOutline, brandPrimary, brandSelect, brandTable, brandTableWrap } from "../brand";
import { cn } from "../lib/utils";
import SectionCard from "./dashboard/SectionCard";
import { rangeLabel } from "./dashboard/format";
import { Button, Field, FieldError, Notice, Table, Td, Th, cardStacked, cardTable, cardTableWrap, cardTitle, confirmBar, leadingBody, leadingHelp, useScrollRegion } from "../ui";

// Only field work is filed as a visit. In list order; the number shown is the
// place in this list, not the service id, which is what is stored and sent.
const VISIT_SERVICES = services.filter((s) => reportedAsVisit(s.id));

// The picture beside an activity's name, by the `icon` its service carries. Anything else, such as a visit filed for a
// service the form no longer offers, takes the plain one.
const ICONS: Record<string, LucideIcon> = {
  truck: Truck, fog: CloudFog, paw: PawPrint, lamp: Lamp, road: Construction, grass: Brush, tree: TreeDeciduous, water: Waves,
};
const activityIcon = (id: number) => ICONS[services.find((s) => s.id === id)?.icon ?? ""] ?? ClipboardList;

const ANCHALS = [1, 2, 3, 4, 5, 6];
const WARDS = Array.from({ length: WARD_MAX - WARD_MIN + 1 }, (_, i) => WARD_MIN + i);
const DEFAULT_DAYS = 30;
const PAGE_SIZE = 50;

function daysBefore(date: string, days: number): string {
  const start = new Date(`${date}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - days);
  return start.toISOString().slice(0, 10);
}

export default function VisitRegister() {
  const text = useText();
  const lang = useContext(Language);
  const scrollRegion = useScrollRegion();
  const translate = (message: string) => runtimeText(message, lang);
  const queryClient = useQueryClient();
  const today = indiaToday();
  const [filters, setFilters] = useState<VisitFilters>({
    from: daysBefore(today, DEFAULT_DAYS),
    to: today,
  });
  const [page, setPage] = useState(1);
  const [voiding, setVoiding] = useState<FieldVisitView | null>(null);
  const [voidError, setVoidError] = useState<string | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement | null>(null);

  // The dialog renders below a long list, so move focus to it on open.
  useEffect(() => {
    if (voiding) reasonRef.current?.focus();
  }, [voiding]);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  const { data, isPending, isError } = useQuery({
    queryKey: ["field-visits", "register", filters, page],
    queryFn: () => listVisits({ ...filters, page }),
  });

  const officers = useQuery({ queryKey: ["officers"], queryFn: listOfficers });

  const voidMutation = useMutation({
    mutationFn: ({ id, why }: { id: string; why: string }) => voidVisit(id, why),
    onSuccess: () => {
      setVoiding(null);
      setReason("");
      setVoidError(null);
      void queryClient.invalidateQueries({ queryKey: ["field-visits"] });
    },
    onError: (error) =>
      setVoidError(
        error instanceof RequestError
          ? translate(error.detail.message)
          : text("Could not void this visit. Try again.", "यह निरीक्षण निरस्त नहीं हो सका। पुनः प्रयास करें।"),
      ),
  });

  const serviceName = (id: number) => {
    const service = services.find((entry) => entry.id === id);
    return service ? text(service.en, service.name) : String(id);
  };

  function setFilter(patch: Partial<VisitFilters>) {
    // Any change to the filters invalidates the page the reader was on.
    setPage(1);
    setFilters((current) => ({ ...current, ...patch }));
  }

  function confirmVoid() {
    if (!voiding) return;
    if (!reason.trim()) {
      setReasonError(text("Give a reason for voiding this visit", "इस निरीक्षण को निरस्त करने का कारण दें"));
      return;
    }
    setReasonError(null);
    setVoidError(null);
    if (voidMutation.isPending) return;
    voidMutation.mutate({ id: voiding.id, why: reason.trim() });
  }

  const heads = [
    text("Date and officer", "तिथि और अधिकारी"),
    text("Anchal and ward", "अंचल और वार्ड"),
    text("Activity and issue / action", "गतिविधि और समस्या / कार्रवाई"),
    text("Location", "स्थान"),
    text("Status", "स्थिति"),
  ];
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const day = (date: string) => rangeLabel({ from: date, to: date }, lang);
  // A date box can be emptied, and then there is no range to name.
  const range = filters.from && filters.to ? rangeLabel({ from: filters.from, to: filters.to }, lang) : "";
  const icon = (Icon: LucideIcon) => <Icon className="size-[18px] text-brand-muted" strokeWidth={1.75} />;
  const picker = `${brandSelect} pl-11`;
  const note = `m-0 font-label text-[14px] ${leadingBody} text-brand-muted`;
  const pager = `${brandOutline} min-h-[44px] px-4 text-[14px] text-brand`;
  return (
    <div className="grid min-w-0 gap-6">
      <PageSections
        sections={[
          { id: "visit-filters", label: text("Visit filters", "निरीक्षण फ़िल्टर"), icon: ListFilter },
          { id: "visit-records", label: text("Visit records", "निरीक्षण अभिलेख"), icon: Table2, count: data?.total },
        ]}
      />
      <PageHead title={text("Field visit register", "क्षेत्रीय निरीक्षण रजिस्टर")}>
        {range && (
          <p className={`m-0 flex min-h-[44px] items-center gap-2.5 rounded-[10px] bg-card px-5 font-label text-[14px] font-semibold ${leadingBody} text-brand-ink`}>
            <CalendarDays aria-hidden="true" className="size-4" />
            {range}
          </p>
        )}
      </PageHead>
      <SectionCard
        id="visit-filters"
        eyebrow={text("COMMISSIONER REVIEW", "आयुक्त समीक्षा")}
        title={text("Filter field visits", "क्षेत्रीय निरीक्षण छाँटें")}
      >
        <div className="grid gap-x-[18px] gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field className={brandField}>
            {text("From", "से")}
            <input type="date" className={brandSelect} value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} />
          </Field>
          <Field className={brandField}>
            {text("To", "तक")}
            <input type="date" className={brandSelect} value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} />
          </Field>
          <Field className={brandField} leading={icon(Building2)}>
            {text("Anchal", "अंचल")}
            <select
              className={picker}
              value={filters.officeId ?? ""}
              onChange={(e) => setFilter({ officeId: e.target.value === "" ? undefined : Number(e.target.value) })}
            >
              <option value="">{text("All Anchals", "सभी अंचल")}</option>
              {ANCHALS.map((id) => (
                <option key={id} value={id}>{`${text("Anchal", "अंचल")} ${id}`}</option>
              ))}
            </select>
          </Field>
          <Field className={brandField} leading={icon(MapPin)}>
            {text("Ward", "वार्ड")}
            <select
              className={picker}
              value={filters.ward ?? ""}
              onChange={(e) => setFilter({ ward: e.target.value === "" ? undefined : Number(e.target.value) })}
            >
              <option value="">{text("All wards", "सभी वार्ड")}</option>
              {WARDS.map((number) => (
                <option key={number} value={number}>{number}</option>
              ))}
            </select>
          </Field>
          <Field className={brandField} leading={icon(ClipboardList)}>
            {text("Activity", "गतिविधि")}
            <select
              className={picker}
              value={filters.serviceId ?? ""}
              onChange={(e) => setFilter({ serviceId: e.target.value === "" ? undefined : Number(e.target.value) })}
            >
              <option value="">{text("All activities", "सभी गतिविधियाँ")}</option>
              {VISIT_SERVICES.map((service, i) => (
                <option key={service.id} value={service.id}>
                  {`${String(i + 1).padStart(2, "0")} · ${text(service.en, service.name)}`}
                </option>
              ))}
            </select>
          </Field>
          <Field className={brandField} leading={icon(UserRound)}>
            {text("Officer", "अधिकारी")}
            <select
              className={picker}
              value={filters.officerId ?? ""}
              onChange={(e) => setFilter({ officerId: e.target.value === "" ? undefined : e.target.value })}
            >
              <option value="">{text("All officers", "सभी अधिकारी")}</option>
              {(officers.data ?? []).map((person) => (
                <option key={person.id} value={person.id}>
                  {`${person.name} · ${person.designation}`}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        id="visit-records"
        title={text("Visit records", "निरीक्षण अभिलेख")}
        badge={
          data && data.rows.length > 0 && (
            <span className={`rounded-full bg-brand-chip px-3 py-1 font-label text-[12.5px] font-semibold ${leadingHelp} text-brand`}>
              {text(`${data.total} ${data.total === 1 ? "visit" : "visits"}`, `${data.total} निरीक्षण`)}
            </span>
          )
        }
        aside={
          data && data.rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <span className={note}>{text(`Page ${page} of ${pages}`, `पृष्ठ ${page} / ${pages}`)}</span>
              {data.total > PAGE_SIZE && (
                <>
                  <Button type="button" variant="outline" className={pager} onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>
                    {text("Previous", "पिछला")}
                  </Button>
                  <Button type="button" variant="outline" className={pager} onClick={() => setPage((current) => current + 1)} disabled={page >= pages}>
                    {text("Next", "अगला")}
                  </Button>
                </>
              )}
            </div>
          )
        }
        error={isError ? text("Could not load the register. Try again.", "रजिस्टर लोड नहीं हो सका। पुनः प्रयास करें।") : null}
      >
        {isPending && <p className={note}>{text("Loading…", "लोड हो रहा है…")}</p>}
        {data && data.rows.length === 0 && (
          <p className={`${note} flex items-center gap-3 rounded-[12px] bg-brand-tint px-5 py-4 text-brand-ink`}>
            <MapPin aria-hidden="true" className="size-[18px] shrink-0 text-brand" />
            {text("No visits for these filters.", "इन फ़िल्टरों के लिए कोई निरीक्षण नहीं।")}
          </p>
        )}
        {data && data.rows.length > 0 && (
          <Table
            role="table"
            className={`${cardTable} ${brandTable}`}
            containerClassName={`${cardTableWrap} ${brandTableWrap}`}
            containerProps={scrollRegion(text("Field visit register table", "क्षेत्रीय निरीक्षण रजिस्टर तालिका"))}
          >
            <thead role="rowgroup">
              <tr role="row">
                {heads.map((h) => (
                  <Th key={h}>{h}</Th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {data.rows.map((row) => {
                const Icon = activityIcon(row.serviceId);
                return (
                  <tr
                    role="row"
                    key={row.id}
                    data-testid={`visit-${row.id}`}
                    data-voided={row.voidedAt ? "" : undefined}
                    className={row.voidedAt ? "text-brand-muted line-through" : undefined}
                  >
                    <Td label={heads[0]} className={`${cardTitle} font-normal`}>
                      <span className="block whitespace-nowrap font-semibold">{day(row.visitDate)}</span>
                      <span className="block text-brand-muted">{row.visitTime}</span>
                      <span className={`mt-1.5 block font-semibold ${row.voidedAt ? "" : "text-brand"}`}>{row.officerName}</span>
                      <span className="block text-[12.5px] text-brand-muted">{row.officerDesignation}</span>
                    </Td>
                    <Td label={heads[1]} className={`${cardStacked} lg:whitespace-nowrap`}>
                      <span className="lg:block">{text("Anchal", "अंचल")} {row.officeId}</span>
                      <span className="text-brand-muted lg:block">{text("Ward", "वार्ड")} {row.ward}</span>
                    </Td>
                    <Td label={heads[2]} className={`${cardStacked} lg:w-[42%]`}>
                      <span className="block font-semibold">
                        <Icon aria-hidden="true" className="mr-2.5 inline size-[18px] align-[-3px] text-brand" strokeWidth={1.75} />
                        <span>{serviceName(row.serviceId)}</span>
                      </span>
                      <span className="mt-1 block whitespace-pre-wrap [overflow-wrap:anywhere]">{row.issueAction}</span>
                      <VisitDetails
                        serviceId={row.serviceId}
                        details={row.details}
                        className="mt-2.5 rounded-[8px] bg-brand-tint px-3.5 py-2.5 [&_dd]:font-semibold [&_dt]:text-brand-muted sm:max-lg:[&_dd]:text-right lg:max-xl:block xl:[&_dd]:text-right"
                      />
                    </Td>
                    <Td
                      label={heads[3]}
                      className={`${cardStacked} [&>a]:font-semibold [&>a]:text-brand [&>a]:no-underline [&>a:hover]:underline [&>a]:outline-brand [&>span]:font-label [&>span]:text-[13px] [&>span]:text-brand-muted lg:[&>span]:whitespace-normal`}
                    >
                      <VisitLocation gps={row.gps} ward={row.ward} visitDate={row.visitDate} visitTime={row.visitTime} />
                    </Td>
                    <Td label={heads[4]} className={cardStacked}>
                      {row.voidedAt ? (
                        // Atomic inline: the row's strike-through does not run through the reason. The outer span keeps it
                        // inline on a phone too, where the cell is a grid and would make it a block.
                        <span>
                          <span className="inline-block font-medium text-destructive [overflow-wrap:anywhere]">{text("Voided", "निरस्त")}: {row.voidReason}</span>
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-[44px] justify-self-start rounded-[10px] border-destructive/40 px-5 font-label text-[14px] font-semibold text-destructive focus-visible:outline-brand"
                          onClick={() => {
                            setVoiding(row);
                            setReason("");
                            setReasonError(null);
                          }}
                        >
                          {text("Void", "निरस्त करें")}
                        </Button>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </SectionCard>

      {voiding && (
        <div className={cn(confirmBar, "rounded-[18px] border-brand p-5")} role="dialog" aria-label={text("Void visit", "निरीक्षण निरस्त करें")}>
          <p className={`m-0 font-label text-[14px] ${leadingBody} text-brand-ink`}>
            {text("Voiding keeps the record and marks it struck through.", "निरस्त करने पर अभिलेख बना रहता है और काटकर दिखाया जाता है।")}
          </p>
          <Field className={`${brandField} w-full max-w-xl`}>
            {text("Reason", "कारण")}
            <textarea ref={reasonRef} className={brandSelect} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
            {reasonError && <FieldError>{reasonError}</FieldError>}
          </Field>
          {voidError && <Notice>{voidError}</Notice>}
          <div className="grid gap-3 max-sm:w-full sm:flex">
            <Button type="button" className={brandPrimary} onClick={confirmVoid} disabled={voidMutation.isPending}>
              {text("Confirm void", "निरस्तीकरण पुष्टि करें")}
            </Button>
            <Button type="button" variant="outline" className={brandOutline} onClick={() => setVoiding(null)}>
              {text("Cancel", "रद्द करें")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
