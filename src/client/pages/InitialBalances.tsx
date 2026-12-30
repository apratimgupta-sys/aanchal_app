import { useContext, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import PageHead from "../components/PageHead";
import SetupSteps from "../components/SetupSteps";
import { brandField, brandPrimary, brandSelect, brandTable, brandTableWrap } from "../brand";
import SectionCard from "./dashboard/SectionCard";
import { Button, Field, FieldError, Input, Notice, Table, Td, Th, cardTable, cardTableWrap, cardTitle, leadingBody, leadingHelp, useScrollRegion } from "../ui";
import { mutationIntent, type MutationIntent } from "../mutation";
import { todayIST } from "../../domain/ledger";
import { displayNumber } from "../../domain/daily-entry-order";
import { dashboardName } from "../../domain/service-kind";
import { OPENING_SERVICES, fullBalances, parsePending } from "../../domain/opening-balances";
import { api, RequestError } from "../api";
import { setupErrorTarget } from "../field-errors";
import { setupFailure, type SetupFailure } from "../setup-failure";
import { Language, useText, runtimeText } from "../i18n";
import OpeningReview from "./OpeningReview";

const validCalendarDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
export const balanceSchema = z.object({
  date: z
    .string()
    .min(1, "Reporting start date is required")
    .refine((value) => value === "" || validCalendarDate(value), "Enter a valid date")
    .refine((value) => !validCalendarDate(value) || value <= todayIST(), "Reporting start date cannot be in the future"),
  pending: z
    .array(z.string().superRefine((raw, ctx) => {
      const read = parsePending(raw);
      if ("error" in read) ctx.addIssue({ code: "custom", message: read.error });
    }))
    .length(OPENING_SERVICES.length),
});
type BalanceForm = z.infer<typeof balanceSchema>;
type Reviewed = { startDate: string; pending: ReadonlyMap<number, number> };

// These numbers are saved once per Anchal and cannot be changed in the portal, so the page is built to stop a wrong
// one: boxes start empty (a 0 is always typed on purpose), they are text boxes (a mouse wheel cannot alter them), and
// the save is behind a review of everything that will be stored.
export default function InitialBalances({ officeId, onSaved, onDirtyChange }: {
  officeId: number;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const t = useText(),
    lang = useContext(Language),
    scrollRegion = useScrollRegion();
  const intent = useRef<MutationIntent | null>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const [reviewed, setReviewed] = useState<Reviewed | null>(null);
  const [failure, setFailure] = useState<SetupFailure | null>(null);
  const [saving, setSaving] = useState(false);
  const [listErrors, setListErrors] = useState(false);
  // What to focus once the form is on screen again after the review.
  const [returnTo, setReturnTo] = useState<"date" | `pending.${number}` | "review" | null>(null);
  const { register, handleSubmit, watch, setError, setFocus, formState: { errors, isDirty } } = useForm<BalanceForm>({
    resolver: zodResolver(balanceSchema),
    mode: "onTouched",
    defaultValues: { date: todayIST(), pending: OPENING_SERVICES.map(() => "") },
  });
  const pending = watch("pending");
  const filled = pending.filter((raw) => raw.trim() !== "").length;

  useEffect(() => {
    onDirtyChange(isDirty);
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    if (reviewed || !returnTo) return;
    if (returnTo === "review") reviewButton.current?.focus();
    else setFocus(returnTo);
    setReturnTo(null);
  }, [reviewed, returnTo, setFocus]);

  const leave = () => {
    onDirtyChange(false);
    onSaved();
  };
  const toReview = (values: BalanceForm) => {
    setFailure(null);
    setListErrors(false);
    setReviewed({
      startDate: values.date,
      pending: new Map(OPENING_SERVICES.map((s, i) => {
        const read = parsePending(values.pending[i]);
        if ("error" in read) throw new Error(read.error);
        return [s.id, read.value];
      })),
    });
  };
  const save = async () => {
    if (!reviewed || saving) return;
    setSaving(true);
    setFailure(null);
    try {
      const command = { expectedVersion: null, startDate: reviewed.startDate, balances: fullBalances(reviewed.pending), reason: null };
      intent.current = mutationIntent(intent.current, command);
      await api("/office/setup", "PUT", { ...command, requestId: intent.current.requestId });
      toast.success(t("Opening balances saved", "प्रारंभिक शेष सहेजे गए"));
      leave();
    } catch (e) {
      const named = Object.entries(e instanceof RequestError ? e.detail.fieldErrors ?? {} : {});
      const boxes = named.flatMap(([key, message]) => {
        const target = setupErrorTarget(key);
        return target ? [{ target, message }] : [];
      });
      if (boxes.length > 0) {
        for (const { target, message } of boxes) setError(target, { message });
        setListErrors(true);
        setReturnTo(boxes[0].target);
        setReviewed(null);
      } else {
        const why = setupFailure(e);
        // Nothing on this page is highlighted, so say what the server objected to rather than its general line.
        setFailure(why.kind === "refused" && named.length > 0 ? { ...why, message: named[0][1] } : why);
      }
    } finally {
      setSaving(false);
    }
  };

  if (reviewed)
    return (
      <OpeningReview
        officeId={officeId}
        startDate={reviewed.startDate}
        pending={reviewed.pending}
        saving={saving}
        canSave={failure?.kind !== "alreadySaved" && failure?.kind !== "signedOut"}
        onBack={() => {
          setFailure(null);
          setReturnTo("review");
          setReviewed(null);
        }}
        onSave={() => void save()}
        error={failure && (
          <Notice role="alert" className="grid justify-items-start gap-3">
            <p className="m-0">{runtimeText(failure.message, lang)}</p>
            {failure.kind === "alreadySaved" && (
              <Button type="button" className={brandPrimary} onClick={leave}>{t("Continue to Today’s Entry", "आज की प्रविष्टि पर जाएँ")}</Button>
            )}
            {failure.kind === "signedOut" && (
              <Button type="button" className={brandPrimary} onClick={leave}>{t("Sign in again", "दोबारा लॉगिन करें")}</Button>
            )}
          </Notice>
        )}
      />
    );

  const wrong = [
    ...(errors.date ? [{ target: "date" as const, name: t("First reporting day", "रिपोर्टिंग का पहला दिन") }] : []),
    ...OPENING_SERVICES.flatMap((s, i) =>
      errors.pending?.[i] ? [{ target: `pending.${i}` as const, name: `${displayNumber(s.id)} ${dashboardName(s.id, lang)}` }] : []),
  ];
  const hService = t("Service", "सेवा"), hPending = t("Pending at start", "आरंभ में लंबित");
  return (
    <div className="grid min-w-0 max-w-5xl gap-6">
      <SetupSteps step={1} />
      <PageHead title={t("Set opening balances", "प्रारंभिक शेष दर्ज करें")} />
      <div className="rounded-[7px] bg-card">
        <Notice role="note">
          {t(
            "You can save this only once. It cannot be changed afterwards.",
            "इसे केवल एक बार सहेजा जा सकता है। बाद में बदला नहीं जा सकता।",
          )}
        </Notice>
      </div>
      <SectionCard
        id="opening-balances"
        eyebrow={t("STEP 1 OF 2", "चरण 1 / 2")}
        title={t("Work already pending", "पहले से लंबित कार्य")}
        subtitle={t(
          "For each service, enter the work already pending in your office at the start of the first reporting day. The portal carries it forward from there.",
          "प्रत्येक सेवा के लिए वह कार्य लिखें जो रिपोर्टिंग के पहले दिन के आरंभ में आपके कार्यालय में पहले से लंबित है। पोर्टल इसे आगे स्वयं जोड़ता जाएगा।",
        )}
      >
      <form
        className="grid min-w-0 gap-6"
        onSubmit={handleSubmit(toReview, () => setListErrors(true))}
        noValidate
        autoComplete="off"
      >
        <Field className={`${brandField} sm:max-w-sm`}>
          {t("First reporting day", "रिपोर्टिंग का पहला दिन")}
          <input type="date" className={brandSelect} required max={todayIST()} {...register("date")} />
          {errors.date
            ? <FieldError>{runtimeText(errors.date.message ?? "", lang)}</FieldError>
            : <span className="text-[13px] text-brand-muted">{t("Entries cannot be filed for any day before this.", "इससे पहले के किसी दिन की प्रविष्टि दर्ज नहीं की जा सकती।")}</span>}
        </Field>
        <Table
          role="table"
          className={`${cardTable} ${brandTable}`}
          containerClassName={`${cardTableWrap} ${brandTableWrap}`}
          containerProps={scrollRegion(t("Opening balances table", "प्रारंभिक शेष तालिका"))}
        >
          <thead role="rowgroup">
            <tr role="row"><Th>{hService}</Th><Th className="lg:text-right">{hPending}</Th></tr>
          </thead>
          <tbody role="rowgroup">
            {OPENING_SERVICES.map((s, i) => {
              const message = errors.pending?.[i]?.message;
              const errorId = `opening-${s.id}-error`;
              const name = dashboardName(s.id, lang);
              return (
                <tr role="row" key={s.id}>
                  <Td label={hService} className={`${cardTitle} lg:align-middle`}>
                    <span className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline lg:min-h-[44px] lg:items-center">
                      <span className={`text-[13px] ${leadingHelp} tabular-nums text-brand-muted`}>{displayNumber(s.id)}</span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
                    </span>
                  </Td>
                  <Td label={hPending}>
                    <div className="grid min-w-0 justify-items-end gap-1">
                      <Input
                        width="count"
                        className="rounded-[10px] border-brand-box font-label text-brand-ink focus-visible:outline-brand lg:text-[15px]"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={name}
                        aria-required="true"
                        aria-invalid={message ? true : undefined}
                        aria-describedby={message ? errorId : undefined}
                        {...register(`pending.${i}`)}
                      />
                      {message && <FieldError id={errorId} className="text-right">{runtimeText(message, lang)}</FieldError>}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        {listErrors && wrong.length > 0 && (
          <Notice role="alert" className="grid gap-2">
            <p className="m-0 font-medium">
              {wrong.length === 1
                ? t("1 box needs attention", "1 खाने को ठीक करना है")
                : t(`${wrong.length} boxes need attention`, `${wrong.length} खानों को ठीक करना है`)}
            </p>
            <ul className="m-0 grid list-none gap-1 p-0">
              {wrong.map(({ target, name }) => (
                <li key={target}>
                  <button type="button" className="min-h-[44px] cursor-pointer text-left underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => setFocus(target)}>
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </Notice>
        )}
        <div className="-mx-5 -mb-6 flex flex-wrap items-center justify-between gap-3 border-t border-brand-rule bg-brand-field px-5 py-4 sm:-mx-8 sm:-mb-7 sm:px-8 lg:max-xl:-mx-5 lg:max-xl:px-5 max-sm:[&>button]:w-full">
          <p role="status" className={`m-0 font-label text-[14px] ${leadingBody} text-brand-muted`}>
            {t(`${filled} of ${OPENING_SERVICES.length} filled`, `${OPENING_SERVICES.length} में से ${filled} भरे गए`)}
          </p>
          <Button ref={reviewButton} type="submit" className={brandPrimary}>{t("Review numbers", "संख्याएँ जाँचें")}</Button>
        </div>
      </form>
      </SectionCard>
    </div>
  );
}
