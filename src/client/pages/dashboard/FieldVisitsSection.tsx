import { useContext, useState } from "react";
import { MapPin } from "lucide-react";
import { Language, useText } from "../../i18n";
import type { PeriodValue } from "../../../domain/period";
import { formatCount, visitCard } from "../../../domain/visit-cards";
import wording from "../../../shared/visit-card-wording.json";
import { reportedAsVisit } from "../../../domain/service-kind";
import services from "../../../shared/services.json";
import { getVisitSummary } from "../../dashboard-data";
import PeriodPicker from "./PeriodPicker";
import { AnchalFilter } from "./Filters";
import SectionCard from "./SectionCard";
import { useSection } from "./useSection";
import { leadingBody, leadingHelp } from "../../ui";

export default function FieldVisitsSection() {
  const t = useText();
  const lang = useContext(Language);
  const [period, setPeriod] = useState<PeriodValue>({ kind: "today", from: "", to: "" });
  const [officeId, setOfficeId] = useState<number | undefined>(undefined);
  const { data, range, error } = useSection("visits", period, { officeId }, getVisitSummary);
  const nameOf = (id: number) => {
    const s = services.find((x) => x.id === id);
    return s ? (lang === "hi" ? s.name : s.en) : String(id);
  };

  return (
    <SectionCard
      id="visits"
      range={range}
      title={t("Field visits", "क्षेत्रीय निरीक्षण")}
      filters={
        <>
          <PeriodPicker name="visits" value={period} onChange={setPeriod} />
          <AnchalFilter id="visits-anchal" value={officeId} onChange={setOfficeId} />
        </>
      }
      error={error}
    >
      {data && data.visits === 0 && (
        <p data-no-visits className={`m-0 flex items-center gap-3 rounded-[12px] bg-brand-tint px-5 py-4 font-label text-[14px] ${leadingBody} text-brand-ink`}>
          <MapPin aria-hidden="true" className="size-[18px] shrink-0 text-brand" />
          {t("No visits in this period.", "इस अवधि में कोई निरीक्षण नहीं।")}
        </p>
      )}
      {data && data.visits > 0 && (
        <>
          <p data-visit-count className={`m-0 font-label text-[14px] ${leadingBody} text-brand-muted`}>
            {t(
              `${data.visits} ${data.visits === 1 ? "visit" : "visits"} by ${data.officers} ${data.officers === 1 ? "officer" : "officers"}. Each service counts its own thing, so there is no single total.`,
              `${data.officers} ${data.officers === 1 ? "अधिकारी" : "अधिकारियों"} द्वारा ${data.visits} निरीक्षण। हर सेवा अपनी ही चीज़ गिनती है, इसलिए कोई एक योग नहीं है।`,
            )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.services.filter((s) => reportedAsVisit(s.serviceId) && String(s.serviceId) in wording).map((summary) => {
              const card = visitCard(summary);
              return (
                <article
                  key={card.serviceId}
                  data-visit-card={card.serviceId}
                  className="grid min-w-0 content-start gap-1.5 rounded-[16px] bg-brand-tint p-4 font-label text-brand-ink [&>*]:m-0"
                >
                  <h3 className={`text-[13.5px] font-semibold ${leadingBody} text-brand-ink`}>{nameOf(card.serviceId)}</h3>
                  <p className={`text-[12.5px] ${leadingHelp} text-brand-muted`}>
                    {t(`${card.visits} ${card.visits === 1 ? "visit" : "visits"}`, `${card.visits} निरीक्षण`)}
                  </p>
                  <p className={`${leadingBody} text-brand-ink`}>
                    <span className="font-display text-[24px] font-bold">{formatCount(card.headline.value)}</span>{" "}
                    <span className="text-[13px] text-brand-muted">{t(card.headline.en, card.headline.hi)}</span>
                  </p>
                  <p className={`text-[13px] ${leadingHelp} text-brand-muted`}>{t(card.sub.en, card.sub.hi)}</p>
                  {card.missing > 0 && (
                    <p className={`text-[13px] ${leadingHelp} text-warning`}>
                      {t(`${card.missing} without a figure`, `${card.missing} में आंकड़ा नहीं`)}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </SectionCard>
  );
}
