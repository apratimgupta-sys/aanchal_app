import { useContext, useEffect, useRef, type ReactNode } from "react";
import PageHead from "../components/PageHead";
import SetupSteps from "../components/SetupSteps";
import { brandOutline, brandPrimary, brandTable, brandTableWrap } from "../brand";
import SectionCard from "./dashboard/SectionCard";
import { rangeLabel } from "./dashboard/format";
import { Button, Notice, Table, Td, Th, cardTable, cardTableWrap, cardTitle, leadingBody, leadingHelp } from "../ui";
import { Language, useText } from "../i18n";
import { OPENING_SERVICES } from "../../domain/opening-balances";
import { displayNumber } from "../../domain/daily-entry-order";
import { dashboardName } from "../../domain/service-kind";

const count = (n: number) => n.toLocaleString("en-IN");

// The last look before a save that cannot be undone. It shows what will be stored and nothing can be typed on it.
export default function OpeningReview({ officeId, startDate, pending, saving, canSave = true, error, onBack, onSave }: {
  officeId: number;
  startDate: string;
  pending: ReadonlyMap<number, number>;
  saving: boolean;
  canSave?: boolean;
  error: ReactNode;
  onBack: () => void;
  onSave: () => void;
}) {
  const t = useText(), lang = useContext(Language);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo?.(0, 0);
  }, []);
  const total = OPENING_SERVICES.reduce((sum, s) => sum + (pending.get(s.id) ?? 0), 0);
  const hService = t("Service", "सेवा"), hPending = t("Pending at start", "आरंभ में लंबित");
  const fact = (label: string, value: string) => (
    <div className="grid gap-0.5 font-label">
      <dt className={`text-[13px] ${leadingHelp} text-brand-muted`}>{label}</dt>
      <dd className={`m-0 text-[17px] font-semibold ${leadingBody} tabular-nums text-brand-ink`}>{value}</dd>
    </div>
  );
  return (
    <div className="grid min-w-0 max-w-5xl gap-6">
      <SetupSteps step={2} />
      <PageHead headingRef={heading} title={t("Check before saving", "सहेजने से पहले जाँच लें")} />
      <SectionCard id="opening-review" eyebrow={t("STEP 2 OF 2", "चरण 2 / 2")} title={t("What will be saved", "जो सहेजा जाएगा")}>
      <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3">
        {fact(t("Office", "कार्यालय"), `${t("Anchal", "अंचल")} ${officeId}`)}
        {fact(t("First reporting day", "रिपोर्टिंग का पहला दिन"), rangeLabel({ from: startDate, to: startDate }, lang))}
        {fact(t("Total pending", "कुल लंबित"), count(total))}
      </dl>
      {total === 0 && (
        <Notice role="note">
          {t(
            `All ${OPENING_SERVICES.length} services are 0. Save only if nothing is pending.`,
            `सभी ${OPENING_SERVICES.length} सेवाओं में 0 है। कुछ भी लंबित न हो तभी सहेजें।`,
          )}
        </Notice>
      )}
      <Table role="table" className={`${cardTable} ${brandTable}`} containerClassName={`${cardTableWrap} ${brandTableWrap}`}>
        <thead role="rowgroup">
          <tr role="row"><Th>{hService}</Th><Th className="lg:text-right">{hPending}</Th></tr>
        </thead>
        <tbody role="rowgroup">
          {OPENING_SERVICES.map((s) => (
            <tr role="row" key={s.id}>
              <Td label={hService} className={cardTitle}>
                <span className="grid grid-cols-[2.5rem_minmax(0,1fr)]">
                  <span className={`text-[13px] ${leadingHelp} tabular-nums text-brand-muted`}>{displayNumber(s.id)}</span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">{dashboardName(s.id, lang)}</span>
                </span>
              </Td>
              <Td label={hPending} className="font-semibold tabular-nums lg:text-right">{count(pending.get(s.id) ?? 0)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Notice role="note">
        {t("After saving, these numbers cannot be changed.", "सहेजने के बाद ये संख्याएँ बदली नहीं जा सकतीं।")}
      </Notice>
      {error}
      <div className="-mx-5 -mb-6 flex flex-wrap justify-between gap-3 border-t border-brand-rule bg-brand-field px-5 py-4 sm:-mx-8 sm:-mb-7 sm:px-8 lg:max-xl:-mx-5 lg:max-xl:px-5 max-sm:[&>button]:w-full">
        <Button type="button" variant="outline" className={brandOutline} disabled={saving} onClick={onBack}>
          {t("Go back and edit", "वापस जाकर बदलें")}
        </Button>
        {canSave && (
          <Button type="button" className={brandPrimary} disabled={saving} onClick={onSave}>
            {saving ? t("Saving…", "सहेजा जा रहा है…") : t("Save permanently", "स्थायी रूप से सहेजें")}
          </Button>
        )}
      </div>
      </SectionCard>
    </div>
  );
}
