import { Button, leadingBody } from "../ui";
import { brandOutline } from "../brand";
import { useText } from "../i18n";

// How many visits the server sends at a time.
export const VISITS_PER_PAGE = 50;

// Which page this is, and the way to the ones either side when there is more than one.
export default function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const t = useText();
  const pages = Math.max(1, Math.ceil(total / VISITS_PER_PAGE));
  const button = `${brandOutline} min-h-[44px] px-4 text-[14px] text-brand`;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className={`font-label text-[14px] ${leadingBody} text-brand-muted`}>{t(`Page ${page} of ${pages}`, `पृष्ठ ${page} / ${pages}`)}</span>
      {pages > 1 && (
        <>
          <Button type="button" variant="outline" className={button} onClick={() => onPage(page - 1)} disabled={page <= 1}>
            {t("Previous", "पिछला")}
          </Button>
          <Button type="button" variant="outline" className={button} onClick={() => onPage(page + 1)} disabled={page >= pages}>
            {t("Next", "अगला")}
          </Button>
        </>
      )}
    </div>
  );
}
