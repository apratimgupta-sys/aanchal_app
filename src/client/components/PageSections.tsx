import { useContext } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { useText } from "../i18n";
import { leadingBody } from "../ui";
import { PortalFrame, sidebarRow } from "./PortalShell";

export type PageSection = { id: string; label: string; icon: LucideIcon; count?: number };

// Focus goes with the page, so the keyboard carries on from the section that was asked for.
export function goTo(id: string) {
  const heading = document.getElementById(`${id}-heading`);
  heading?.closest("section")?.scrollIntoView?.({ block: "start" });
  heading?.focus({ preventScroll: true });
}

// Links to a page's own sections, in the frame's sidebar. Each id is a SectionCard's. Nothing where there is no sidebar.
export default function PageSections({ sections }: { sections: PageSection[] }) {
  const t = useText();
  const { sidebar } = useContext(PortalFrame);
  if (!sidebar) return null;
  return createPortal(
    <nav aria-labelledby="on-this-page" className="grid gap-0.5">
      <h2 id="on-this-page" className={`m-0 px-3 pb-1.5 font-label text-[11.5px] font-semibold uppercase ${leadingBody} text-brand-muted`}>
        {t("On this page", "इस पृष्ठ पर")}
      </h2>
      {sections.map(({ id, label, icon: Icon, count }) => (
        <button key={id} type="button" onClick={() => goTo(id)} className={sidebarRow(false)}>
          <Icon aria-hidden="true" className="size-[18px] text-brand-muted" strokeWidth={1.75} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
          {count !== undefined && (
            <span aria-hidden="true" className={`rounded-[6px] bg-brand-chip px-1.5 text-[11.5px] font-semibold ${leadingBody} text-brand-muted`}>{count}</span>
          )}
        </button>
      ))}
    </nav>,
    sidebar,
  );
}
