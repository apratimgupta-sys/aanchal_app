import { useContext, type ReactNode } from "react";
import { Language } from "../../i18n";
import { rangeLabel } from "./format";
import { Notice, leadingBody, leadingHeading, leadingHelp } from "../../ui";
import { brandCard } from "../../brand";

export default function SectionCard({
  id,
  title,
  subtitle,
  range,
  eyebrow,
  badge,
  aside,
  filters,
  error,
  children,
}: {
  id: string;
  title: string;
  subtitle?: ReactNode;
  range?: { from: string; to: string } | null;
  // Given to the page's opening card, which then wears the tinted heading.
  eyebrow?: string;
  // Beside the title, and across from it.
  badge?: ReactNode;
  aside?: ReactNode;
  filters?: ReactNode;
  error?: string | null;
  children: ReactNode;
}) {
  const lang = useContext(Language);
  const dates = rangeLabel(range ?? null, lang);
  // Clipped, not hidden: a hidden overflow would make the card the scroller, and a bar pinned to the bottom of the
  // screen from inside it would no longer be pinned.
  return (
    <section aria-labelledby={`${id}-heading`} className={`${brandCard} min-w-0 scroll-mt-5 overflow-clip`}>
      <div
        className={
          eyebrow
            ? "border-b border-brand-rule bg-gradient-to-r from-card to-brand-sky px-5 py-5 sm:px-8 sm:py-6 lg:max-xl:px-5"
            : "px-5 pt-5 sm:px-8 sm:pt-6 lg:max-xl:px-5"
        }
      >
        {eyebrow && (
          <div className={`mb-1 font-label text-[12px] font-semibold uppercase tracking-[0.02em] [html[lang=hi]_&]:tracking-normal ${leadingBody} text-brand`}>{eyebrow}</div>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2
            id={`${id}-heading`}
            tabIndex={-1}
            className={`m-0 font-display font-bold ${leadingHeading} text-brand-ink focus:outline-none ${eyebrow ? "text-[21px] lg:text-[26px]" : "text-[20px]"}`}
          >
            {title}
          </h2>
          {badge && <div className="mr-auto">{badge}</div>}
          {aside}
          {dates && (
            <p data-section-range className={`m-0 font-label text-[14px] ${leadingHelp} text-brand-muted`}>
              {dates}
            </p>
          )}
        </div>
        {subtitle && <p className={`m-0 mt-1 font-label text-[13.5px] ${leadingHelp} text-brand-muted`}>{subtitle}</p>}
      </div>
      <div className="grid min-w-0 gap-5 px-5 pb-6 pt-4 sm:px-8 sm:pb-7 lg:max-xl:px-5">
        {filters && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">{filters}</div>}
        {error && <Notice>{error}</Notice>}
        {children}
      </div>
    </section>
  );
}
