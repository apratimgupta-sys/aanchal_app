import {
  Button,
  Field,
  FieldError,
  Input,
  Notice,
  Select,
  focusRing,
  leadingBody,
  leadingHeading,
  leadingHelp,
} from "../ui";
import { cn } from "../lib/utils";
import { useContext, useEffect, useId, useState, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Building2,
  CalendarDays,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Droplet,
  FilePlus2,
  House,
  Lock,
  MapPin,
  MessageSquareText,
  ReceiptIndianRupee,
  Droplets,
  SquarePen,
  Store,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { OfficeFrame } from "../components/OfficeShell";
import { brandBox, brandCard, brandField, brandOutline, brandPrimary, brandSelect } from "../brand";
import { z } from "zod";
import { toast } from "sonner";
import type {
  Balances,
  EntryInput,
  EntryView,
  Setup,
} from "../../shared/types";
import services from "../../shared/services.json";
import { todayIST, parseMoney, applyActivity } from "../../domain/ledger";
import { api, RequestError } from "../api";
import { normalizeFieldErrors } from "../field-errors";
import { auditFields } from "../audit";
import { Language, useText, runtimeText } from "../i18n";
import { mutationIntent, type MutationIntent } from "../mutation";
import { formatIndiaDateTime } from "../lib/dates";
import {
  entryCrossFieldErrors,
  isCanonicalWard,
  WARD_MESSAGE,
  type EntryCounts,
} from "../../domain/entry-rules";
import { WARD_MAX, WARD_MIN } from "../../domain/visit";
import {
  collectedFields,
  collects,
  childrenOf,
  dailyEntryCollects,
  formShape,
  movesPendingBalance,
  parentOf,
  partLabelOf,
} from "../../domain/service-kind";
import { ENTRY_LIST, displayNumber } from "../../domain/daily-entry-order";
const COUNT_KEYS = [
  "received",
  "completed",
  "slaWithinTime",
  "complaintsReceived",
  "complaintsResolved",
  "fieldReceived",
  "fieldCompleted",
] as const;
type CountKey = (typeof COUNT_KEYS)[number];
// A queue's two counts, worded for the services whose client asked for their own
// words. Keyed by service: a service not listed here keeps
// the plain "Received" / "Disposed". The four fee services (1, 3, 4, 7) count
// applications; the grievance service counts what came through Smart Ranchi.
const APPLICATIONS: readonly [readonly [string, string], readonly [string, string]] = [
  ["Applications received", "प्राप्त आवेदन"],
  ["Applications disposed", "निस्तारित आवेदन"],
];
const QUEUE_LABELS: Record<number, typeof APPLICATIONS> = {
  1: APPLICATIONS,
  3: APPLICATIONS,
  4: APPLICATIONS,
  7: APPLICATIONS,
  12: [
    [
      "Number of grievances posted through Smart Ranchi",
      "स्मार्ट राँची के माध्यम से दर्ज शिकायतों की संख्या",
    ],
    [
      "Number of grievances resolved through Smart Ranchi",
      "स्मार्ट राँची के माध्यम से निस्तारित शिकायतों की संख्या",
    ],
  ],
};
type NumericField = { key: CountKey; en: string; hi: string };
// The questions a service is actually asked: the counts it collects, in the
// order it collects them. Taken from collectedFields rather than from the
// shape's name, so a shape that collects a queue AND money (counterRevenue)
// asks for its counts without this function knowing the shape exists. Money is
// not a count: it has its own input, gated on collects(.., "amountPaise").
// Everything else in the record is hidden, and a hidden count is sent as 0
// rather than asked for.
function numericFields(serviceId: number): NumericField[] {
  const keys = collectedFields(serviceId).filter((k): k is CountKey =>
    (COUNT_KEYS as readonly string[]).includes(k),
  );
  const hasQueue = collects(serviceId, "received", "completed");
  return keys.map((key) => {
    if (key === "received") {
      // Received on its own is a payment count: a payment completes nothing, so
      // there is no disposal figure beside it.
      if (!hasQueue) return { key, en: "Number of Payments", hi: "भुगतानों की संख्या" };
      const [qen, qhi] = QUEUE_LABELS[parentOf(serviceId) ?? serviceId]?.[0] ?? ["Received", "प्राप्त"];
      return { key, en: qen, hi: qhi };
    }
    // Completed beside received is a disposal. Completed alone is a field-work
    // service, which the form never offers (see OFFERED); the plain label is only
    // what a future shape that collects it alone would fall back to.
    if (hasQueue) {
      const [qen, qhi] = QUEUE_LABELS[parentOf(serviceId) ?? serviceId]?.[1] ?? ["Disposed", "निस्तारित"];
      return { key, en: qen, hi: qhi };
    }
    return { key, en: "Work done", hi: "किया गया कार्य" };
  });
}
// The count keys this service's form renders — the only keys that have a Field
// to show a message in. Used for the schema, for seeding, and for catching a
// server error that has nowhere to land.
const shownKeys = (serviceId: number) =>
  new Set<string>(numericFields(serviceId).map((f) => f.key));
// Every key a message can be shown against: the counts above, plus the amount
// where the service collects one. The amount is not a count, so it stays out of
// shownKeys (which drives the count schema and the seeding); but it has its own
// input and its own error slot, so a rejection of it must not be filed as
// something with nowhere to land.
const fieldKeys = (serviceId: number) => {
  const keys = shownKeys(serviceId);
  if (collects(serviceId, "amountPaise")) keys.add("amountPaise");
  return keys;
};
// Picked out one field at a time with an explicit default, rather than cast:
// the shape's hidden counts reach the cross-field rules as numbers or not at
// all, and `undefined > 1` would quietly answer false and skip a rule.
const countsOf = (value: Record<string, unknown>): EntryCounts => {
  const count = (k: CountKey) =>
    typeof value[k] === "number" ? (value[k] as number) : 0;
  return {
    received: count("received"),
    completed: count("completed"),
    slaWithinTime: count("slaWithinTime"),
    complaintsReceived: count("complaintsReceived"),
    complaintsResolved: count("complaintsResolved"),
    fieldReceived: count("fieldReceived"),
    fieldCompleted: count("fieldCompleted"),
  };
};
// Same format as the server; the picker's options are generated from the range.
export const wardSchema = z.string().refine(isCanonicalWard, WARD_MESSAGE);
const WARDS = Array.from({ length: WARD_MAX - WARD_MIN + 1 }, (_, i) => `Ward ${WARD_MIN + i}`);
const countField = z.number().int().min(0);
// Loose, so the fields the shape hides pass through to the cross-field check
// below instead of being stripped before it runs.
const baseEntrySchema = z.looseObject({
  ward: wardSchema,
  // Unrendered on purpose: correcting an entry filed before the cutover must keep its saved value. Do not remove.
  avgDisposalDays: z.number().min(0).nullable(),
  remarks: z.string().max(2000),
});
// Built per service, from the counts it collects. Requiring a field the
// service hides would fail on it with nowhere to show the message — the error
// span renders inside a Field that no longer exists — so the office would see
// "Please correct the highlighted fields" with nothing highlighted and no way
// to save. Nothing here is keyed on the shape's name, so a new shape needs no
// entry in a table that could be forgotten.
// The cross-field rules depend on what the service collects too, so the schema
// is not shared.
const schemaForService = (serviceId: number, openingPending: number) => {
  const shown = shownKeys(serviceId);
  const required = Object.fromEntries([...shown].map((k) => [k, countField]));
  return baseEntrySchema.extend(required).superRefine((value, ctx) => {
    for (const [path, message] of Object.entries(
      entryCrossFieldErrors(serviceId, countsOf(value), openingPending),
    ))
      // A rule on a hidden field cannot be acted on and must not block a save.
      if (shown.has(path)) ctx.addIssue({ code: "custom", path: [path], message });
  });
};
const blank = (date: string, id: number): EntryInput => {
  const shown = shownKeys(id);
  // A shown count starts NaN so the input renders empty rather than "0". A
  // hidden one must start 0: NaN serializes to JSON null, the API reads the
  // body with JsonNumberHandling.Strict, and null into a long is a 422.
  const seed = (k: CountKey) => (shown.has(k) ? NaN : 0);
  return {
    serviceDate: date,
    serviceId: id,
    ward: "",
    received: seed("received"),
    completed: seed("completed"),
    slaWithinTime: seed("slaWithinTime"),
    amountPaise: 0,
    complaintsReceived: seed("complaintsReceived"),
    complaintsResolved: seed("complaintsResolved"),
    fieldReceived: seed("fieldReceived"),
    fieldCompleted: seed("fieldCompleted"),
    // Unrendered on purpose: correcting an entry filed before the cutover must keep its saved value. Do not remove.
    avgDisposalDays: null,
    remarks: "",
    nothingToReport: false,
  };
};
type Payload = {
  setup: Setup | null;
  entries: EntryView[];
  openings: { serviceId: number; opening: Balances }[];
};
// The design's icon for each item of the clerk's list. Decoration: the number and the name identify the service.
const SERVICE_ICONS: Record<number, LucideIcon> = {
  1: House,
  3: Store,
  4: Droplet,
  7: SquarePen,
  11: FilePlus2,
  12: MessageSquareText,
  24: Building2,
  2: ReceiptIndianRupee,
  5: Droplets,
  6: Trash2,
};
// Hindi leading rides on the leading constants, not on any element-level rule.
// `eyebrow` is also a bare hook: tests read the panel's own eyebrow through it.
const eyebrow = `eyebrow font-label text-[12px] font-semibold uppercase tracking-[0.02em] [html[lang=hi]_&]:tracking-normal ${leadingBody} text-brand`;
const sectionHeading = `m-0 font-display text-[18px] font-bold ${leadingHeading} text-brand-ink`;
const bodyText = `m-0 font-label text-[14px] ${leadingBody} text-brand-ink`;
const signText = `font-label text-[18px] ${leadingBody} text-brand-muted`;
const figureField = `${brandField} sm:row-span-3 sm:grid-rows-subgrid sm:[&>label]:self-end`;
const figureBox = `${brandBox} font-semibold tabular-nums [&:not(:read-only)]:bg-card`;
const pill = `inline-flex items-center gap-2 rounded-full px-3 py-1 font-label text-[12px] font-semibold ${leadingHelp} before:size-[7px] before:rounded-full before:bg-current before:content-['']`;

// The page's heading with the frame's tabs beside it, on every state of the page, so a clerk can always change tab.
function PageHead({ title }: { title?: string }) {
  const { tabs } = useContext(OfficeFrame);
  return (
    <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 className={`m-0 font-display text-[26px] font-bold ${leadingHeading} text-brand-ink lg:text-[32px]`}>{title}</h1>
      {tabs}
    </div>
  );
}
// One line of the balance sum.
function SumLine({ sign, tone, label, value }: { sign: ReactNode; tone: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className={cn(`grid size-6 shrink-0 place-items-center rounded-full font-label text-[16px] font-semibold ${leadingBody}`, tone)}>{sign}</span>
      <span className="min-w-0 flex-1">{label}</span>
      <strong className="text-[15px] font-bold tabular-nums">{Number.isFinite(value) ? value : "—"}</strong>
    </div>
  );
}
const groupLabel = {
  counter: ["Counter work", "काउंटर कार्य"],
  revenue: ["Collections", "संग्रह"],
  fieldwork: ["Field work", "क्षेत्रीय कार्य"],
} as const;
type Group = keyof typeof groupLabel;
// The list has three groups, not four: a service that has a queue sits under
// Counter work whether or not it also takes a fee. Services 1, 3, 4 and 7 were
// counter services before they began to collect an amount, and moving them to a
// group of their own would renumber the whole list under the clerks. The group
// is a heading, not a rule: what a service is asked for comes from
// collectedFields, never from this.
// An exhaustive switch on purpose: a fifth shape fails to compile here until
// someone decides which heading it sits under.
function groupOf(serviceId: number): Group {
  const shape = formShape(serviceId);
  switch (shape) {
    case "counter":
    case "counterRevenue":
      return "counter";
    case "revenue":
    case "fieldwork":
      return shape;
    default: {
      const unreachable: never = shape;
      return unreachable;
    }
  }
}
// What the entry form offers: the clerk's list, one item per service. A service reported in parts is one item
// (its heading); its parts are chosen from a dropdown on the form. The field-work services are reported as
// visits and are not here; they stay in the service master and keep their shape, so entries already filed
// against them stay readable, but the clerk is never offered them.
const OFFERED = ENTRY_LIST;
// The groups that have anything to show, in heading order. Derived from what is
// offered rather than listed, so the Field work heading goes when its services
// do, and returns by itself if the rule ever lets one back in.
const GROUPS = (["counter", "revenue", "fieldwork"] as const).filter((g) =>
  OFFERED.some((s) => groupOf(s.id) === g),
);
// The parts of an item that the form edits: the item itself, or the parts of a heading.
const editableIds = (itemId: number): readonly number[] => {
  const parts = childrenOf(itemId).filter(dailyEntryCollects);
  return parts.length > 0 ? parts : [itemId];
};
function yesterdayIST() {
  const d = new Date(`${todayIST()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
export default function DailyEntry({
  officeId,
  mode,
  startDate,
  onDirtyChange,
  preserveDraftSignal,
  onContinueDraftInBackdate,
}: {
  officeId: number;
  mode: "today" | "backdate";
  startDate: string;
  onDirtyChange: (dirty: boolean) => void;
  preserveDraftSignal: number;
  onContinueDraftInBackdate: () => void;
}) {
  const lang = useContext(Language),
    t = useText();
  const intent = useRef<MutationIntent | null>(null);
  const [currentToday, setCurrentToday] = useState(todayIST);
  const today = currentToday;
  const latestBackdate = yesterdayIST();
  const backdateAvailable = startDate <= latestBackdate;
  const [date, setDate] = useState(
      mode === "today" ? today : backdateAvailable ? latestBackdate : startDate,
    ),
    [selected, setSelected] = useState(editableIds(OFFERED[0].id)[0]),
    [data, setData] = useState<Payload | null>(null),
    [editingEntry, setEditingEntry] = useState(false),
    [input, setInput] = useState<EntryInput>(blank(date, selected)),
    [money, setMoney] = useState("0.00"),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [canReload, setCanReload] = useState(false),
    [fields, setFields] = useState<Record<string, string>>({}),
    // Server field errors with no Field of their own to render in.
    [unhandled, setUnhandled] = useState<[string, string][]>([]),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false);
  const previousMode = useRef(mode);
  const consumedPreserveSignal = useRef(preserveDraftSignal);
  const dayChanged = mode === "today" && date < today;
  useEffect(() => {
    const refreshDay = () => setCurrentToday(todayIST());
    const timer = window.setInterval(refreshDay, 15000);
    window.addEventListener("focus", refreshDay);
    document.addEventListener("visibilitychange", refreshDay);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshDay);
      document.removeEventListener("visibilitychange", refreshDay);
    };
  }, []);
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    const preserveDraft = preserveDraftSignal > consumedPreserveSignal.current;
    consumedPreserveSignal.current = preserveDraftSignal;
    if (preserveDraft) return;
    setDate(
      mode === "today"
        ? today
        : startDate <= latestBackdate
          ? latestBackdate
          : startDate,
    );
    setData(null);
    setDirty(false);
    onDirtyChange(false);
  }, [mode]);
  useEffect(() => {
    if (mode === "today" && date < today && !dirty) {
      setDate(today);
      setData(null);
    }
  }, [today, mode, date, dirty]);
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  async function load() {
    setError("");
    try {
      const p = await api<Payload>(`/office/entries?date=${date}&mode=${mode}`);
      setData(p);
      return p;
    } catch (e) {
      setError((e as Error).message);
      setCanReload(true);
      return null;
    }
  }
  useEffect(() => {
    let active = true;
    if (mode === "backdate" && !backdateAvailable) {
      setData(null);
      setError("");
      return () => {
        active = false;
      };
    }
    api<Payload>(`/office/entries?date=${date}&mode=${mode}`)
      .then((p) => {
        if (active) setData(p);
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setCanReload(true);
        }
      });
    return () => {
      active = false;
    };
  }, [date, mode]);
  // Collapsing a group only hides its rows: selection and the draft live above.
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  const groupsId = useId();
  const { sidebar } = useContext(OfficeFrame);
  const saved = data?.entries.find((e) => e.serviceId === selected);
  // Everything the entry panel shows, validates and submits is keyed to the
  // draft's own service rather than to the selection. The two are kept in step
  // by switchSelection above; keying the panel here as well means that even if
  // they ever drifted, the office could not read one service's name over
  // another service's boxes and file the second.
  const formServiceId = input.serviceId;
  const opening = saved?.opening ??
    data?.openings.find((b) => b.serviceId === formServiceId)?.opening ?? {
      service: 0,
      complaints: 0,
      field: 0,
    };
  useEffect(() => {
    if (dirty) return;
    setInput(saved ?? blank(date, selected));
    setMoney(saved ? (saved.amountPaise / 100).toFixed(2) : "");
    setReason("");
    setFields({});
    setUnhandled([]);
    setDirty(false);
    setEditingEntry(false);
  }, [saved, date, selected, dirty]);
  function patch(key: string, value: unknown) {
    setDirty(true);
    // Typing a figure means there is something to report after all.
    const isFigure = (COUNT_KEYS as readonly string[]).includes(key);
    setInput((p) => ({ ...p, [key]: value, ...(isFigure ? { nothingToReport: false } : {}) }));
    setMessage("");
  }
  function switchSelection(fn: () => void) {
    if (!dirty) {
      fn();
      return;
    }
    if (!window.confirm(t("Discard unsaved changes?", "असहेजे परिवर्तन छोड़ें?")))
      return;
    // The draft has to go with the selection. While `dirty` stays true the
    // effect below that re-seeds the form for the newly selected service bails
    // out, so the panel would describe one service while `input` still held
    // another's figures — and its serviceId, which is what gets filed.
    setDirty(false);
    onDirtyChange(false);
    fn();
  }
  if (mode === "backdate" && !backdateAvailable)
    return (
      <div className="grid gap-5">
        <PageHead title={t("Backdate Entry", "पिछली तिथि की प्रविष्टि")} />
        <div className={`${brandCard} p-6 sm:p-8`}>
          <p className={bodyText}>
            {t(
              "Backdated entry becomes available the day after the reporting start date.",
              "रिपोर्टिंग प्रारंभ तिथि के अगले दिन से पिछली तिथि की प्रविष्टि उपलब्ध होगी।",
            )}
          </p>
        </div>
      </div>
    );
  if (!data)
    return (
      <div className="grid gap-5">
        <PageHead />
        <div className={`${brandCard} grid justify-items-start gap-3 p-6 sm:p-8`}>
          <p className={bodyText}>
            {(error && runtimeText(error, lang)) ||
              t("Loading office report…", "कार्यालय रिपोर्ट लोड हो रही है…")}
          </p>
          {error && (
            <Button variant="outline" className={brandOutline} onClick={() => void load()}>
              {t("Retry", "पुनः प्रयास")}
            </Button>
          )}
        </div>
      </div>
    );
  const close = applyActivity(opening, input);
  const service = services.find((s) => s.id === formServiceId)!;
  const shownFields = numericFields(formServiceId);
  const locked = !!saved && !editingEntry;
  const hasQueue = movesPendingBalance(formServiceId);
  // In the frame's sidebar on a desktop, above the form everywhere else. The list is the same either way.
  const register = (
    <ul
      className={cn("m-0 grid list-none content-start gap-3 p-0", !sidebar && "max-h-[17rem] overflow-y-auto p-2")}
      aria-label={t("Municipal services", "नगर निगम सेवाएँ")}
    >
      {GROUPS.map((group) => {
        const isOpen = !closedGroups[group];
        const panelId = `${groupsId}-${group}`;
        const items = OFFERED.filter((s) => groupOf(s.id) === group);
        return (
          <li key={group}>
            <h2 className="m-0">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setClosedGroups((c) => ({ ...c, [group]: isOpen }))}
                className={cn(
                  `flex min-h-[44px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left font-label text-[11.5px] font-semibold uppercase ${leadingBody} text-brand-muted hover:bg-brand-sky`,
                  focusRing, "focus-visible:outline-brand focus-visible:-outline-offset-2",
                )}
              >
                {t(groupLabel[group][0], groupLabel[group][1])}
                <span aria-hidden="true" data-group-count="" className={`rounded-[6px] bg-brand-chip px-1.5 text-[11px] ${leadingBody}`}>{items.length}</span>
                <ChevronDown
                  aria-hidden="true"
                  focusable="false"
                  className={cn("ml-auto size-4 shrink-0 transition-transform motion-reduce:transition-none", !isOpen && "-rotate-90")}
                />
              </button>
            </h2>
            <div id={panelId} hidden={!isOpen}>
              <ul className="m-0 grid list-none gap-0.5 p-0">
                {items.map((s) => {
                  const itemIds = editableIds(s.id);
                  const filed = data.entries.some((e) => itemIds.includes(e.serviceId));
                  const current = itemIds.includes(selected);
                  const Icon = SERVICE_ICONS[s.id];
                  return (
                    <li key={s.id}>
                      <button
                        className={cn(
                          `grid min-h-[44px] w-full grid-cols-[1.25rem_1.25rem_minmax(0,1fr)_1.25rem] items-center gap-2 rounded-[10px] border-l-4 border-transparent py-1.5 pl-2 pr-2.5 text-left font-label text-[13.5px] ${leadingHelp} text-brand-ink`,
                          current
                            ? "border-brand-mark bg-gradient-to-r from-brand to-brand-bright font-semibold text-white shadow-[0_4px_10px_rgb(18_54_159/0.2)]"
                            : "hover:bg-brand-sky",
                          focusRing, "focus-visible:outline-brand focus-visible:-outline-offset-2", current && "focus-visible:outline-white",
                        )}
                        aria-current={current ? "true" : undefined}
                        onClick={() => {
                          // React owns selection and the draft guard.
                          switchSelection(() => {
                            setSelected(current ? selected : itemIds[0]);
                            setMessage("");
                            setError("");
                          });
                        }}
                      >
                        {Icon ? <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} /> : <span />}
                        <span className={cn("text-[12px] tabular-nums", leadingHelp, !current && "text-brand-muted")}>{displayNumber(s.id)}</span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">{lang === "hi" ? s.name : s.en}</span>
                        <span
                          role="img"
                          className={cn("grid size-[18px] place-items-center justify-self-end rounded-full", filed && (current ? "bg-white text-brand-ok" : "bg-brand-ok text-white"))}
                          aria-label={filed ? t("Submitted", "जमा") : t("Not submitted", "जमा नहीं")}
                        >
                          {filed ? <Check aria-hidden="true" className="size-3" strokeWidth={3} /> : current ? <ChevronRight aria-hidden="true" className="size-4" /> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </li>
        );
      })}
    </ul>
  );
  return (
    <div className="grid gap-5">
      <PageHead title={t("Daily service entry", "दैनिक सेवा प्रविष्टि")} />
      {dayChanged && (
        <Notice className="grid gap-3">
          <p>
            {t(
              "The IST reporting day has changed. This draft still belongs to the previous service date.",
              "IST रिपोर्टिंग दिवस बदल गया है। यह प्रारूप पिछली सेवा तिथि का है।",
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            {date >= startDate && (
              <Button
                variant="outline"
                type="button"
                className={brandOutline}
                onClick={onContinueDraftInBackdate}
              >
                {t(
                  "Continue draft in Backdate Entry",
                  "पिछली तिथि की प्रविष्टि में प्रारूप जारी रखें",
                )}
              </Button>
            )}
            <Button
              type="button"
              className={brandPrimary}
              onClick={() => {
                setDirty(false);
                onDirtyChange(false);
                setDate(today);
                setData(null);
                setInput(blank(today, selected));
                setMoney("");
                setReason("");
                setEditingEntry(false);
              }}
            >
              {t("Discard draft and start today", "प्रारूप छोड़कर आज शुरू करें")}
            </Button>
          </div>
        </Notice>
      )}
        {sidebar ? createPortal(register, sidebar) : <div className={brandCard}>{register}</div>}
        {/* `entry-panel` carries no style: tests find the panel's own fields by it. */}
        <section className={`entry-panel ${brandCard} overflow-hidden`}>
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-brand-rule bg-gradient-to-r from-card to-brand-sky px-5 py-5 sm:px-8 sm:py-6">
            <div className="min-w-0">
              <div className={eyebrow}>
                {t("SERVICE", "सेवा")} {displayNumber(formServiceId)} ·{" "}
                {service.category}
              </div>
              <h2 className={`m-0 mt-1 font-display text-[21px] font-bold ${leadingHeading} text-brand-ink lg:text-[26px]`}>
                {lang === "hi" ? service.name : service.en}
              </h2>
              <p className={`m-0 mt-0.5 font-label text-[15px] ${leadingHelp} text-brand-muted`}>
                {lang === "hi" ? service.en : service.name}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <span className={`${pill} bg-brand-ok-soft text-brand-ok`}>{t(groupLabel[groupOf(formServiceId)][0], groupLabel[groupOf(formServiceId)][1])}</span>
              <span data-status="" className={cn(pill, saved ? "bg-brand-ok-soft text-brand-ok" : "bg-brand-wait-soft text-brand-wait")}>
                {saved ? t("Submitted", "जमा") : t("Not submitted", "जमा नहीं")}
              </span>
            </div>
          </div>
          {(parentOf(formServiceId) !== undefined || mode === "backdate") && (
          <div className="grid items-start gap-x-4 gap-y-5 px-5 pt-6 sm:grid-cols-2 sm:px-8">
          {parentOf(formServiceId) !== undefined && (
            <Field className={brandField}>
              {t(partLabelOf(parentOf(formServiceId)!).en, partLabelOf(parentOf(formServiceId)!).hi)}
              <Select
                className={brandSelect}
                value={selected}
                onChange={(e) =>
                  switchSelection(() => {
                    setSelected(Number(e.target.value));
                    setMessage("");
                    setError("");
                  })
                }
              >
                {editableIds(parentOf(formServiceId)!).map((id) => (
                  <option key={id} value={id}>
                    {lang === "hi"
                      ? services.find((x) => x.id === id)!.name
                      : services.find((x) => x.id === id)!.en}
                    {data.entries.some((e) => e.serviceId === id) ? " ✓" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {mode === "backdate" && (
            <Field className={brandField} leading={<CalendarDays className="size-[18px] text-brand-muted" />}>
              {t("Service date", "सेवा तिथि")}
              <input
                type="date"
                className={`${brandBox} pl-11`}
                aria-label={t("Service date", "सेवा तिथि")}
                min={startDate}
                max={latestBackdate}
                value={input.serviceDate}
                onChange={(e) =>
                  switchSelection(() => {
                    setDate(e.target.value);
                    setData(null);
                  })
                }
              />
              <span>
                {t(
                  "Select the day this service activity relates to.",
                  "इस सेवा गतिविधि की तिथि चुनें।",
                )}
              </span>
            </Field>
          )}
          </div>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saved && !editingEntry) return;
              const liveToday = todayIST();
              if (mode === "today" && input.serviceDate !== liveToday) {
                setCurrentToday(liveToday);
                return;
              }
              setBusy(true);
              setError("");
              setCanReload(false);
              setFields({});
              setUnhandled([]);
              try {
                const checked = schemaForService(input.serviceId, opening.service).safeParse(input);
                if (!checked.success) {
                  const shown = fieldKeys(input.serviceId);
                  const hasAField = (key: string) =>
                    key === "ward" || shown.has(key);
                  const nextFields: Record<string, string> = {};
                  // An issue on a key with no Field of its own would otherwise
                  // leave the office reading "correct the highlighted fields"
                  // with nothing highlighted and no way to save, which is what
                  // the server-error path below already guards against.
                  const noField: [string, string][] = [];
                  const seen = new Set<string>();
                  checked.error.issues.forEach((issue) => {
                    const key = String(issue.path[0]);
                    if (seen.has(key)) return;
                    seen.add(key);
                    if (hasAField(key)) nextFields[key] = issue.message;
                    else noField.push([key, issue.message]);
                  });
                  setFields(nextFields);
                  setUnhandled(noField);
                  setError(t("Please correct the highlighted fields.", "कृपया चिह्नित फ़ील्ड ठीक करें।"));
                  return;
                }
                const command = {
                  expectedVersion: saved?.version ?? null,
                  mode,
                  input: {
                    ...input,
                    // Only a service that collects an amount has a money input.
                    // Everywhere else the figure comes from the record: 0 on a
                    // new entry, and whatever was stored on a correction. A
                    // service that has just begun collecting one opens a
                    // correction on the 0 it was filed with, which parses to 0
                    // again: nothing is invented.
                    amountPaise: collects(input.serviceId, "amountPaise")
                      ? parseMoney(money)
                      : input.amountPaise,
                  },
                  reason: saved ? reason : mode === "backdate" ? reason : null,
                };
                intent.current = mutationIntent(intent.current, {
                  id: saved?.id,
                  command,
                });
                const payload = {
                  ...command,
                  requestId: intent.current.requestId,
                };
                await api(
                  saved ? "/office/entries/" + saved.id : "/office/entries",
                  saved ? "PUT" : "POST",
                  payload,
                );
                setDirty(false);
                setEditingEntry(false);
                await load();
                setMessage(
                  t(
                    "Entry saved. Dashboard updated.",
                    "प्रविष्टि सहेजी गई। डैशबोर्ड अपडेट हुआ।",
                  ),
                );
                toast.success(t("Entry saved", "प्रविष्टि सहेजी गई"));
              } catch (e) {
                setError((e as Error).message);
                setCanReload(
                  e instanceof RequestError
                    ? Object.keys(e.detail.fieldErrors ?? {}).length === 0
                    : e instanceof TypeError,
                );
                toast.error(t("Could not save entry", "प्रविष्टि सहेजी नहीं जा सकी"));
                if (e instanceof RequestError) {
                  const returned = normalizeFieldErrors(e.detail.fieldErrors);
                  const shown = fieldKeys(input.serviceId);
                  const hasAField = (key: string) =>
                    key === "ward" || shown.has(key);
                  setFields(
                    Object.fromEntries(
                      Object.entries(returned).filter(([k]) => hasAField(k)),
                    ),
                  );
                  // A key with nowhere to highlight would otherwise leave the
                  // office reading "correct the highlighted fields" with
                  // nothing highlighted, so say what was objected to.
                  setUnhandled(
                    Object.entries(returned).filter(([k]) => !hasAField(k)),
                  );
                }
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="grid items-start gap-x-5 gap-y-6 px-5 py-6 sm:px-8 xl:grid-cols-[minmax(0,1fr)_256px] min-[1400px]:grid-cols-[minmax(0,1fr)_304px]">
            <div className={cn("grid min-w-0 gap-6", !hasQueue && "xl:col-span-2")}>
              <h3 className={sectionHeading}>{t("Reporting details", "रिपोर्टिंग विवरण")}</h3>
              <div className="-mt-2 grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
                <Field
                  className={brandField}
                  leading={<CalendarDays className="size-[18px] text-brand-muted" />}
                  trailing={<Lock aria-hidden="true" className="mr-3.5 size-4 text-brand-muted" />}
                >
                  {t(
                    "Reporting / registration date",
                    "रिपोर्टिंग / पंजीकरण तिथि",
                  )}
                  <input
                    type="date"
                    readOnly
                    className={`${brandBox} px-11 [&::-webkit-calendar-picker-indicator]:hidden`}
                    aria-label={t(
                      "Reporting / registration date",
                      "रिपोर्टिंग / पंजीकरण तिथि",
                    )}
                    value={saved?.reportingDate ?? todayIST()}
                  />
                  <span>
                    {saved
                      ? t("Registered at: ", "पंजीकरण समय: ") +
                        formatIndiaDateTime(saved.createdAt, "dd/MM/yyyy HH:mm")
                      : t(
                          "Recorded automatically on first submission.",
                          "प्रथम जमा पर स्वतः दर्ज होगी।",
                        )}
                  </span>
                </Field>
                <Field className={brandField} leading={<MapPin className="size-[18px] text-brand-muted" />}>
                  {t("Ward", "वार्ड")}
                  <Select
                    className={`${brandSelect} pl-11`}
                    disabled={locked}
                    required
                    value={input.ward}
                    onChange={(e) => patch("ward", e.target.value)}
                  >
                    <option value="">{t("Select a ward", "वार्ड चुनें")}</option>
                    {WARDS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </Select>
                  {fields.ward && (
                    <FieldError>{runtimeText(fields.ward, lang)}</FieldError>
                  )}
                </Field>
              </div>
              <h3 className={`${sectionHeading} border-t border-brand-rule pt-6`}>{t("Figures for the day", "दिन के आँकड़े")}</h3>
              {/* The figures this shape collects, in as many columns as there are. Label, box and message
                  share rows across the columns, so the boxes stay level when one label takes two lines. */}
              <div className={cn("-mt-2 grid items-start gap-x-4 gap-y-5 sm:grid-cols-2 sm:gap-y-2", shownFields.length + Number(collects(formServiceId, "amountPaise")) > 2 && "md:grid-cols-3")}>
                {shownFields.map(({ key: k, en, hi }) => (
                  <Field key={k} className={figureField} leading={hasQueue && <span className={signText}>{k === "completed" ? "−" : "+"}</span>}>
                    {t(en, hi)}
                    <Input
                      className={cn(figureBox, hasQueue && "pl-11")}
                      readOnly={locked}
                      type="number"
                      min="0"
                      max="1000000000"
                      required
                      step="1"
                      value={Number.isNaN(input[k]) ? "" : input[k]}
                      onChange={(e) =>
                        patch(
                          k,
                          e.target.value === "" ? NaN : Number(e.target.value),
                        )
                      }
                    />
                    {fields[k] && (
                      <FieldError>{runtimeText(fields[k], lang)}</FieldError>
                    )}
                  </Field>
                ))}
                {/* Money is asked of exactly the services whose collected fields
                    include amountPaise: the revenue services and the four that
                    take a fee on an application. Grass cutting takes no
                    payments, and a birth registration has no fee here. */}
                {collects(formServiceId, "amountPaise") && (
                  <Field className={figureField} leading={<span className={signText}>₹</span>}>
                    {t("Amount Collected (₹)", "संग्रहित राशि (₹)")}
                    <Input
                      className={`${figureBox} pl-11`}
                      readOnly={locked}
                      type="text"
                      inputMode="decimal"
                      required
                      value={money}
                      onChange={(e) => {
                        setMoney(e.target.value);
                        setInput((p) => ({ ...p, nothingToReport: false }));
                        setDirty(true);
                      }}
                    />
                    {fields.amountPaise && (
                      <FieldError>{runtimeText(fields.amountPaise, lang)}</FieldError>
                    )}
                  </Field>
                )}
              </div>
              <Field className={brandField}>
                {t("Remarks", "टिप्पणियाँ")}
                <textarea
                  className={`${brandBox} min-h-[62px]`}
                  placeholder={locked ? undefined : t("Add a note about this entry", "इस प्रविष्टि के बारे में टिप्पणी लिखें")}
                  readOnly={locked}
                  maxLength={2000}
                  value={input.remarks}
                  onChange={(e) => patch("remarks", e.target.value)}
                />
              </Field>
              {((saved && editingEntry) || (!saved && mode === "backdate")) && (
                <Field className={brandField}>
                  {saved
                    ? t("Correction reason", "सुधार का कारण")
                    : t(
                        "Reason for delayed reporting",
                        "विलंबित रिपोर्टिंग का कारण",
                      )}
                  <textarea
                    name="reason"
                    className={`${brandBox} min-h-[62px]`}
                    readOnly={locked}
                    required
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => {
                      setReason(e.target.value);
                      setDirty(true);
                    }}
                  />
                </Field>
              )}
            </div>
            {/* Only a service with a queue has a balance, and movesPendingBalance is the question the ledger asks
                too. Whether it also takes money is a different question and changes nothing here. */}
            {hasQueue && (
              <section aria-labelledby={`${groupsId}-balance`} className="overflow-hidden rounded-[20px] bg-brand-tint shadow-[0_8px_22px_rgb(37_84_150/0.14)]">
                <div className={`grid gap-3.5 px-6 pb-5 pt-4 font-label text-[14px] ${leadingBody} text-brand-ink`}>
                  <h3 id={`${groupsId}-balance`} className={`m-0 flex items-center gap-3 font-display text-[16px] font-bold ${leadingHeading}`}>
                    <span aria-hidden="true" className="grid size-[30px] place-items-center rounded-[8px] bg-brand-chip text-brand"><Calculator className="size-[18px]" /></span>
                    {t("Balance calculator", "शेष की गणना")}
                  </h3>
                  <div data-opening="">
                    <SumLine sign="•" tone="bg-brand-chip text-brand-muted" label={t("Opening pending", "प्रारंभिक लंबित")} value={opening.service} />
                    {opening.service > 0 && (
                      <p className={`m-0 pl-9 text-[12px] ${leadingHelp} text-brand-muted`}>
                        {t(
                          "Disposed may include this older work.",
                          "निस्तारित में यह पुराना कार्य भी शामिल किया जा सकता है।",
                        )}
                      </p>
                    )}
                  </div>
                  <SumLine sign="+" tone="bg-brand-ok-soft text-brand-ok" label={t("Received", "प्राप्त")} value={input.received} />
                  <div className="border-t border-dashed border-brand-box pt-3.5">
                    <SumLine sign="−" tone="bg-brand-wait-soft text-brand-wait" label={t("Disposed", "निस्तारित")} value={input.completed} />
                  </div>
                </div>
                <div data-closing="" className="grid bg-gradient-to-br from-brand-night to-brand-tide px-6 py-4 text-white">
                  <span className={`font-label text-[16px] font-semibold ${leadingBody}`}>{t("Closing pending", "अंतिम लंबित")}</span>
                  <strong className="font-display text-[52px] font-bold leading-[1.2] [html[lang=hi]_&]:leading-[1.2] [overflow-wrap:anywhere]">
                    {Number.isFinite(close.service) ? close.service : "—"}
                  </strong>
                  <span className={`flex items-center gap-1.5 font-label text-[12px] ${leadingHelp}`}>
                    <Lock aria-hidden="true" className="size-3" />
                    {t("Calculated automatically", "स्वतः गणना")}
                  </span>
                </div>
              </section>
            )}
            </div>
            {(error || message) && <div className="grid gap-3 px-5 pb-6 sm:px-8">
            {error && (
              <Notice className="grid gap-3" role="alert">
                <p>{runtimeText(error, lang)}</p>
                {unhandled.length > 0 && (
                  <ul className="grid list-disc gap-1 pl-5">
                    {unhandled.map(([key, message]) => (
                      <li key={key}>
                        {t(
                          auditFields[key]?.[0] ?? key,
                          auditFields[key]?.[1] ?? key,
                        )}
                        : {runtimeText(message, lang)}
                      </li>
                    ))}
                  </ul>
                )}
                {canReload && (
                  <Button
                    variant="outline"
                    className={`${brandOutline} justify-self-start`}
                    type="button"
                    onClick={() => {
                      setDirty(false);
                      void load();
                    }}
                  >
                    {t("Reload latest entry", "नवीनतम प्रविष्टि लोड करें")}
                  </Button>
                )}
              </Notice>
            )}
            {message && (
              <Notice role="status">
                ✓ {message}
              </Notice>
            )}
            </div>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-rule bg-brand-field px-5 py-5 max-sm:[&>button]:w-full sm:px-8">
              {locked ? (
                <Button
                  // A key of its own: without one React would reuse this button as Submit, under the same click.
                  key="edit"
                  type="button"
                  className={`${brandPrimary} ml-auto`}
                  onClick={() => {
                    setEditingEntry(true);
                    setMessage("");
                  }}
                >
                  {t("Edit entry", "प्रविष्टि संपादित करें")}
                </Button>
              ) : (
                <>
                  <p className={`m-0 mr-auto font-label text-[14px] ${leadingBody} text-brand-muted`}>
                    <span className="text-destructive">*</span> {t("Required fields", "आवश्यक फ़ील्ड")}
                  </p>
                  {saved && (
                    <Button
                      variant="outline"
                      type="button"
                      className={brandOutline}
                      onClick={() => {
                        setInput(saved);
                        setMoney((saved.amountPaise / 100).toFixed(2));
                        setReason("");
                        setFields({});
                        setError("");
                        setDirty(false);
                        setEditingEntry(false);
                      }}
                    >
                      {t("Cancel editing", "संपादन रद्द करें")}
                    </Button>
                  )}
                  <Button key="submit" className={brandPrimary} disabled={busy || dayChanged}>
                    {busy
                      ? t("Saving…", "सहेजा जा रहा है…")
                      : saved
                        ? t("Save correction →", "सुधार सहेजें →")
                        : t("Submit entry →", "प्रविष्टि जमा करें →")}
                  </Button>
                </>
              )}
            </div>
          </form>
        </section>
    </div>
  );
}
