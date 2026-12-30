import { useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Building2, ChartLine, Map as MapIcon, MapPin, ReceiptIndianRupee, RefreshCw, Table2, type LucideIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, leadingBody } from "../ui";
import { brandOutline } from "../brand";
import PageHead from "../components/PageHead";
import { PortalFrame, sidebarRow } from "../components/PortalShell";
import { ANCHAL_MAX, ANCHAL_MIN, WARD_MAX, WARD_MIN } from "../../domain/visit";
import { DAILY_SERVICES } from "../../domain/daily-entry-order";
import { useText } from "../i18n";
import { formatIndiaDateTime } from "../lib/dates";
import AnchalSection from "./dashboard/AnchalSection";
import FieldVisitsSection from "./dashboard/FieldVisitsSection";
import WardSection from "./dashboard/WardSection";
import ServiceSection from "./dashboard/ServiceSection";
import CollectionSection from "./dashboard/CollectionSection";
import TrendSection from "./dashboard/TrendSection";

export default function Dashboard() {
  const t = useText();
  const queryClient = useQueryClient();
  const { sidebar } = useContext(PortalFrame);
  const [updated, setUpdated] = useState("");
  // There is no live feed on the server, so these two are what keep the
  // dashboard current: a poll while the tab is visible, and a refresh on focus.
  useEffect(() => {
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    }, 15000);
    const focus = () => queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(poll);
      window.removeEventListener("focus", focus);
    };
  }, [queryClient]);

  const sections: { id: string; label: string; icon: LucideIcon; count?: number }[] = [
    { id: "anchals", label: t("Anchal-wise performance", "अंचलवार प्रदर्शन"), icon: Building2, count: ANCHAL_MAX - ANCHAL_MIN + 1 },
    { id: "visits", label: t("Field visits", "क्षेत्रीय निरीक्षण"), icon: MapPin },
    { id: "wards", label: t("Where the visits were", "निरीक्षण कहाँ हुए"), icon: MapIcon, count: WARD_MAX - WARD_MIN + 1 },
    { id: "services", label: t("Service-wise progress", "सेवावार प्रगति"), icon: Table2, count: DAILY_SERVICES.length },
    { id: "collection", label: t("Collection", "संग्रह"), icon: ReceiptIndianRupee },
    { id: "trend", label: t("Received and disposed", "प्राप्त और निस्तारित"), icon: ChartLine },
  ];
  // Focus goes with the page, so the keyboard carries on from the section that was asked for.
  const goTo = (id: string) => {
    const heading = document.getElementById(`${id}-heading`);
    heading?.closest("section")?.scrollIntoView({ block: "start" });
    heading?.focus({ preventScroll: true });
  };
  const label = `font-label text-[11.5px] font-semibold uppercase ${leadingBody} text-brand-muted`;

  return (
    <div className="grid min-w-0 gap-6">
      {sidebar && createPortal(
        <nav aria-labelledby="on-this-page" className="grid gap-0.5">
          <h2 id="on-this-page" className={`m-0 px-3 pb-1.5 ${label}`}>{t("On this page", "इस पृष्ठ पर")}</h2>
          {sections.map(({ id, label: name, icon: Icon, count }) => (
            <button key={id} type="button" onClick={() => goTo(id)} className={sidebarRow(false)}>
              <Icon aria-hidden="true" className="size-[18px] text-brand-muted" strokeWidth={1.75} />
              <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
              {count !== undefined && <span aria-hidden="true" className={`rounded-[6px] bg-brand-chip px-1.5 text-[11.5px] font-semibold ${leadingBody} text-brand-muted`}>{count}</span>}
            </button>
          ))}
        </nav>,
        sidebar,
      )}
      <PageHead title={t("Office monitoring dashboard", "कार्यालय निगरानी डैशबोर्ड")}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {updated && (
            <p className={`m-0 font-label text-[14px] ${leadingBody} text-brand-muted`}>
              {t(
                `Figures as of ${formatIndiaDateTime(updated)}`,
                `आंकड़े ${formatIndiaDateTime(updated)} तक`,
              )}
            </p>
          )}
          <Button variant="outline" className={`${brandOutline} border-white text-brand`} onClick={() => queryClient.invalidateQueries({ queryKey: ["dashboard"] })}>
            <RefreshCw aria-hidden="true" className="size-4" />
            {t("Refresh", "रिफ्रेश")}
          </Button>
        </div>
      </PageHead>
      <AnchalSection onStamp={setUpdated} />
      <FieldVisitsSection />
      <WardSection />
      <ServiceSection />
      <div className="grid min-w-0 gap-6 min-[1400px]:grid-cols-2">
        <CollectionSection />
        <TrendSection />
      </div>
    </div>
  );
}
