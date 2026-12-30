import { Fragment, useContext, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban, ChevronDown, CircleCheck, FileSignature, Gavel, Hammer, ListChecks, MapPin, OctagonAlert, Search, type LucideIcon } from "lucide-react";
import { STAGES, daysLate, filterWorks, overAgreement, totals, type EngineeringWork, type WorkCheck, type WorkFilters, type WorkStage } from "../../domain/engineering";
import { getEngineeringWorks } from "../engineering-data";
import { RequestError } from "../api";
import { Language, useText } from "../i18n";
import { indiaToday } from "../lib/dates";
import { cn } from "../lib/utils";
import PageHead from "../components/PageHead";
import Pager, { VISITS_PER_PAGE } from "../components/Pager";
import { brandField, brandOutline, brandSelect, brandTable, brandTableWrap } from "../brand";
import SectionCard from "./dashboard/SectionCard";
import { compactRupees, currency, rangeLabel } from "./dashboard/format";
import { Button, Field, Table, Td, Th, cardStacked, cardTable, cardTableWrap, cardTitle, focusRing, leadingBody, leadingHeading, leadingHelp, useScrollRegion } from "../ui";

const EVERYTHING: WorkFilters = { search: "", ward: "", stage: null, check: null };
const STAGE_ICON: Record<WorkStage, LucideIcon> = {
  held: OctagonAlert,
  progress: Hammer,
  agreement: FileSignature,
  tender: Gavel,
  cancelled: Ban,
  completed: CircleCheck,
};
const STAGE_COLOUR: Record<WorkStage, string> = {
  held: "bg-destructive/10 text-destructive",
  progress: "bg-brand-chip text-brand",
  agreement: "bg-brand-wait-soft text-brand-wait",
  tender: "bg-brand-wait-soft text-brand-wait",
  cancelled: "bg-brand-locked text-brand-muted",
  completed: "bg-brand-ok-soft text-brand-ok",
};

export default function Engineering() {
  const t = useText();
  const lang = useContext(Language);
  const scrollRegion = useScrollRegion();
  const today = indiaToday();
  const [filters, setFilters] = useState<WorkFilters>(EVERYTHING);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const { data, isPending, error } = useQuery({ queryKey: ["engineering-works"], queryFn: getEngineeringWorks, staleTime: Infinity });

  const works = data ?? [];
  const shown = filterWorks(works, filters, today);
  const sums = totals(shown);
  // Each button counts what choosing it would show, so picking a ward turns the row into that ward's status.
  const count = (patch: Partial<WorkFilters>) => filterWorks(works, { ...filters, ...patch }, today).length;
  const wards = [...new Set(works.flatMap((work) => work.wards))].sort((a, b) => a - b);
  const filtered = filters.search.trim() !== "" || filters.ward !== "" || filters.stage !== null || filters.check !== null;

  function change(patch: Partial<WorkFilters>) {
    setPage(1);
    setOpen(null);
    setFilters((current) => ({ ...current, ...patch }));
  }

  function turnTo(next: number) {
    setPage(next);
    setOpen(null);
  }

  const stageName: Record<WorkStage, string> = {
    held: t("Held up", "रुका हुआ"),
    progress: t("In progress", "प्रगति पर"),
    agreement: t("Agreement", "अनुबंध"),
    tender: t("Tender", "निविदा"),
    cancelled: t("Cancelled", "रद्द"),
    completed: t("Completed", "पूर्ण"),
  };
  const checks: { key: WorkCheck; label: string }[] = [
    { key: "late", label: t("Past due date", "नियत तिथि बीत चुकी") },
    { key: "over", label: t("Spent above agreement", "अनुबंध से अधिक व्यय") },
  ];
  const heads = [t("Work", "कार्य"), t("Ward", "वार्ड"), t("Status", "स्थिति"), t("Physical progress", "भौतिक प्रगति"), t("Spent", "व्यय"), t("Due date", "नियत तिथि")];
  const missing = t("Not recorded", "दर्ज नहीं");
  const day = (date: string) => rangeLabel({ from: date, to: date }, lang);
  // Under a lakh in full: the short form writes a thousand as "T".
  const short = (rupees: number) => (rupees < 100_000 ? currency(Math.round(rupees) * 100).replace(/\.00$/, "") : compactRupees(rupees * 100, lang));
  const place = (work: EngineeringWork) => (work.cityWide ? "RMC" : work.wards.join(", ") || missing);
  function late(days: number) {
    if (days < 60) return t(`${days} ${days === 1 ? "day" : "days"} late`, `${days} दिन विलंब`);
    if (days < 730) return t(`${Math.floor(days / 30.4)} months late`, `${Math.floor(days / 30.4)} माह विलंब`);
    return t(`${Math.floor(days / 365)} years late`, `${Math.floor(days / 365)} वर्ष विलंब`);
  }

  const note = `m-0 font-label text-[14px] ${leadingBody} text-brand-muted`;
  const problem = !error
    ? null
    : error instanceof RequestError && error.detail.code === "ENGINEERING_REPORT_MISSING"
      ? t("The engineering report has not been added to the server yet.", "अभियंत्रण प्रतिवेदन अभी सर्वर पर नहीं जोड़ा गया है।")
      : t("Could not load the engineering works. Try again.", "अभियंत्रण कार्य लोड नहीं हो सके। पुनः प्रयास करें।");

  return (
    <div className="grid min-w-0 gap-6">
      <PageHead title={t("Engineering works", "अभियंत्रण कार्य")}>
        <p className={note}>{t("From the Engineering Section report, which carries no date", "अभियंत्रण शाखा के प्रतिवेदन से, जिस पर तिथि अंकित नहीं है")}</p>
      </PageHead>

      {isPending && <p className={note}>{t("Loading…", "लोड हो रहा है…")}</p>}
      {data && (
        <div role="group" aria-label={t("Show works by status", "स्थिति के अनुसार कार्य देखें")} className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
          <StageButton
            className="max-xl:col-span-2"
            icon={ListChecks}
            colour="bg-brand-chip text-brand"
            label={t("All works", "सभी कार्य")}
            count={count({ stage: null })}
            pressed={filters.stage === null}
            onClick={() => change({ stage: null })}
          />
          {STAGES.map((stage) => (
            <StageButton
              key={stage}
              icon={STAGE_ICON[stage]}
              colour={STAGE_COLOUR[stage]}
              label={stageName[stage]}
              count={count({ stage })}
              pressed={filters.stage === stage}
              onClick={() => change({ stage: filters.stage === stage ? null : stage })}
            />
          ))}
        </div>
      )}

      {(data || problem) && (
        <SectionCard
          id="engineering-works"
          title={filters.stage ? stageName[filters.stage] : t("All works", "सभी कार्य")}
          badge={
            data && (
              <span role="status" className={`rounded-full bg-brand-chip px-3 py-1 font-label text-[12.5px] font-semibold ${leadingHelp} text-brand`}>
                {t(`${shown.length} ${shown.length === 1 ? "work" : "works"}`, `${shown.length} कार्य`)}
              </span>
            )
          }
          aside={
            <div className="flex flex-wrap items-center gap-3">
              {filtered && (
                <Button type="button" variant="outline" className={cn(brandOutline, "min-h-[44px] px-4 text-[14px] text-brand")} onClick={() => change(EVERYTHING)}>
                  {t("Clear filters", "फ़िल्टर हटाएँ")}
                </Button>
              )}
              {shown.length > VISITS_PER_PAGE && <Pager page={page} total={shown.length} onPage={turnTo} />}
            </div>
          }
          error={problem}
        >
          {data && (
            <>
              <div className="grid items-end gap-x-[18px] gap-y-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_200px_auto]">
                <Field className={brandField} leading={<Search className="size-[18px] text-brand-muted" strokeWidth={1.75} />}>
                  {t("Search", "खोजें")}
                  <input
                    type="search"
                    className={`${brandSelect} pl-11`}
                    placeholder={t("Work, contractor or number", "कार्य, ठेकेदार या क्रमांक")}
                    value={filters.search}
                    onChange={(e) => change({ search: e.target.value })}
                  />
                </Field>
                <Field className={brandField} leading={<MapPin className="size-[18px] text-brand-muted" strokeWidth={1.75} />}>
                  {t("Ward", "वार्ड")}
                  <select
                    className={`${brandSelect} pl-11`}
                    value={filters.ward}
                    onChange={(e) => change({ ward: e.target.value === "" || e.target.value === "RMC" ? e.target.value : Number(e.target.value) })}
                  >
                    <option value="">{t("All wards", "सभी वार्ड")}</option>
                    <option value="RMC">RMC</option>
                    {wards.map((ward) => (
                      <option key={ward} value={ward}>{ward}</option>
                    ))}
                  </select>
                </Field>
                <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-1">
                  {checks.map(({ key, label }) => (
                    <Button
                      key={key}
                      type="button"
                      variant="outline"
                      aria-pressed={filters.check === key}
                      className={cn(brandOutline, "min-h-[48px] px-4 text-[14px]", filters.check === key && "border-brand bg-brand-chip text-brand")}
                      onClick={() => change({ check: filters.check === key ? null : key })}
                    >
                      {label}
                      <span className="rounded-full bg-brand-wait-soft px-2 text-[12.5px] text-brand-wait">{count({ check: key })}</span>
                    </Button>
                  ))}
                </div>
              </div>

              {shown.length === 0 ? (
                <p className={`${note} rounded-[12px] bg-brand-tint px-5 py-4 text-brand-ink`}>{t("No works match these filters.", "इन फ़िल्टरों से कोई कार्य नहीं मिला।")}</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-[12px] bg-brand-tint px-5 py-3">
                    <dl className="m-0 flex flex-wrap gap-x-8 gap-y-2">
                      <Sum label={t("Approved", "स्वीकृत")}>{short(sums.approved)}</Sum>
                      <Sum label={t("Agreements", "अनुबंध राशि")}>{short(sums.agreement)}</Sum>
                      <Sum label={t("Spent", "व्यय")}>{short(sums.spent)}</Sum>
                    </dl>
                    {sums.dominant && (
                      <p className={note}>
                        {t(
                          `Work no. ${sums.dominant.no} alone is ${short(sums.dominant.spent)} of the amount spent`,
                          `कुल व्यय में से ${short(sums.dominant.spent)} केवल कार्य क्रमांक ${sums.dominant.no} का है`,
                        )}
                      </p>
                    )}
                  </div>
                  <Table
                    role="table"
                    className={`${cardTable} ${brandTable} lg:max-xl:text-[13px] lg:max-xl:[&_td]:px-1.5 lg:max-xl:[&_th]:px-1.5`}
                    containerClassName={`${cardTableWrap} ${brandTableWrap}`}
                    containerProps={scrollRegion(t("Engineering works table", "अभियंत्रण कार्य तालिका"))}
                  >
                    <thead role="rowgroup">
                      <tr role="row">{heads.map((head) => <Th key={head}>{head}</Th>)}</tr>
                    </thead>
                    <tbody role="rowgroup">
                      {shown.slice((page - 1) * VISITS_PER_PAGE, page * VISITS_PER_PAGE).map((work) => {
                        const expanded = open === work.no;
                        const over = overAgreement(work);
                        const behind = daysLate(work, today);
                        const Icon = STAGE_ICON[work.stage];
                        return (
                          <Fragment key={work.no}>
                            <tr role="row" data-testid={`work-${work.no}`} className={expanded ? "max-lg:!rounded-b-none max-lg:!border-b-0" : undefined}>
                              <Td label={heads[0]} className={`${cardTitle} font-normal lg:w-[34%]`}>
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  aria-controls={expanded ? `work-${work.no}-details` : undefined}
                                  className={`flex min-h-[44px] w-full cursor-pointer items-start gap-2 border-0 bg-transparent p-0 text-left text-[14px] font-semibold ${leadingBody} text-brand ${focusRing}`}
                                  onClick={() => setOpen(expanded ? null : work.no)}
                                >
                                  <span className="min-w-0 flex-1">
                                    <span className={expanded ? "block" : "line-clamp-2"}>{work.no}. {work.name}</span>{" "}
                                    <span className="mt-1 block text-[13px] font-normal text-brand-muted">{work.contractor ?? t("No contractor yet", "अभी कोई ठेकेदार नहीं")}</span>
                                  </span>
                                  <ChevronDown aria-hidden="true" className={cn("mt-1 size-4 shrink-0", expanded && "rotate-180")} />
                                </button>
                              </Td>
                              <Td label={heads[1]}>{place(work)}</Td>
                              <Td label={heads[2]} className={`${cardStacked} lg:w-[24%]`}>
                                <span>
                                  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${STAGE_COLOUR[work.stage]}`}>
                                    <Icon aria-hidden="true" className="size-3.5" />
                                    {stageName[work.stage]}
                                  </span>
                                </span>
                                {work.remark && <span className={cn("mt-1 block text-[13px] text-brand-muted", !expanded && "line-clamp-2")}>{work.remark}</span>}
                              </Td>
                              <Td label={heads[3]}>
                                <span className="flex items-center gap-2.5 tabular-nums">
                                  <span aria-hidden="true" className="h-2 w-16 overflow-hidden rounded-full bg-brand-rule lg:max-xl:hidden">
                                    <span className="block h-full rounded-full bg-brand" style={{ width: `${work.physical}%` }} />
                                  </span>
                                  {work.physical}%
                                </span>
                              </Td>
                              <Td label={heads[4]} className="tabular-nums xl:whitespace-nowrap">
                                <span className="max-lg:text-right">
                                  <span className="block font-semibold">{short(work.spent)}</span>
                                  <span className="block text-[13px] text-brand-muted">
                                    {work.agreement === null ? t("No agreement yet", "अभी अनुबंध नहीं") : t(`of ${short(work.agreement)}`, `${short(work.agreement)} में से`)}
                                  </span>
                                  {over > 0 && <span className="block text-[13px] font-semibold text-brand-wait">{t(`${short(over)} over`, `${short(over)} अधिक`)}</span>}
                                </span>
                              </Td>
                              <Td label={heads[5]} className="lg:whitespace-nowrap">
                                <span className="max-lg:text-right">
                                  <span className={cn("block", !work.due && "text-brand-muted")}>{work.due ? day(work.due) : missing}</span>
                                  {behind > 0 && <span className="block text-[13px] font-semibold text-destructive">{late(behind)}</span>}
                                </span>
                              </Td>
                            </tr>
                            {expanded && (
                              // On a phone the row above is a card, and this is its lower half.
                              <tr role="row" id={`work-${work.no}-details`} className="!border-t-0 max-lg:-mt-3 max-lg:!rounded-t-none max-lg:!pt-0">
                                <td role="cell" colSpan={heads.length} className="lg:pt-0">
                                  <dl className="m-0 grid gap-x-8 gap-y-3 rounded-[12px] bg-brand-tint px-5 py-4 sm:grid-cols-2 xl:grid-cols-4">
                                    <Fact label={t("Administrative approval", "प्रशासनिक स्वीकृति")} value={currency(work.approved * 100)}>
                                      {work.approvalNo && t(`Letter ${work.approvalNo}`, `पत्र संख्या ${work.approvalNo}`)}
                                      {work.approvalNo && work.approvalDates.length > 0 && " · "}
                                      {work.approvalDates.map(day).join(", ")}
                                    </Fact>
                                    <Fact label={t("Agreement", "अनुबंध")} value={work.agreement === null ? missing : currency(work.agreement * 100)}>
                                      {[work.agreementDate && day(work.agreementDate), work.duration].filter(Boolean).join(" · ")}
                                    </Fact>
                                    <Fact label={t("Spent till date", "अब तक व्यय")} value={currency(work.spent * 100)} />
                                    <Fact label={t("Funding head", "निधि शीर्ष")} value={work.head ?? missing} />
                                  </dl>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </Table>
                  {shown.length > VISITS_PER_PAGE && <Pager page={page} total={shown.length} onPage={(next) => { turnTo(next); document.getElementById("engineering-works-heading")?.focus(); }} />}
                </>
              )}
            </>
          )}
        </SectionCard>
      )}
    </div>
  );
}

function StageButton({ className, icon: Icon, colour, label, count, pressed, onClick }: { className?: string; icon: LucideIcon; colour: string; label: string; count: number; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        `grid cursor-pointer gap-1.5 rounded-[16px] border-2 bg-card p-4 text-left font-label max-sm:flex max-sm:items-center max-sm:gap-2.5 max-sm:px-4 max-sm:py-2 shadow-[0_6px_18px_rgb(37_84_150/0.1)] ${focusRing}`,
        pressed ? "border-brand" : "border-transparent hover:border-brand-box",
        className,
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className={`font-display text-[26px] font-bold tabular-nums ${leadingHeading} text-brand-ink`}>{count}</span>
        <span className={`grid size-8 place-items-center rounded-full max-sm:hidden ${colour}`}><Icon aria-hidden="true" className="size-4" /></span>
      </span>{" "}
      <span className={`text-[13.5px] ${leadingHelp} text-brand-muted`}>{label}</span>
    </button>
  );
}

function Sum({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={`flex items-baseline gap-2 font-label text-[14px] ${leadingBody}`}>
      <dt className="text-brand-muted">{label}</dt>
      <dd className="m-0 font-semibold tabular-nums text-brand-ink">{children}</dd>
    </div>
  );
}

function Fact({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className={`min-w-0 font-label text-[13px] ${leadingBody}`}>
      <dt className="text-brand-muted">{label}</dt>
      <dd className="m-0 text-[14px] font-semibold tabular-nums text-brand-ink">{value}</dd>
      {children && <dd className="m-0 text-brand-muted">{children}</dd>}
    </div>
  );
}
