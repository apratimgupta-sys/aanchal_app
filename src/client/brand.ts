// The Apna Ranchi look for the shared controls in ui.tsx, as class lists to pass to them. Screens take these as they
// are rebuilt; when the last one has, they become the controls' own styles and this file goes.
export const brandField =
  "gap-2 font-label [&>label]:text-[14px] [&>label]:font-normal [&>label]:text-brand-ink [&>label>span]:text-destructive";
export const brandBox =
  "min-h-[48px] w-full rounded-[10px] border-brand-box bg-card font-label text-[16px] text-brand-ink focus-visible:outline-brand lg:w-full lg:text-[16px] read-only:bg-brand-locked disabled:bg-brand-locked disabled:opacity-100";
// A select is always :read-only to CSS, so it takes the box without that rule.
export const brandSelect =
  "min-h-[48px] w-full rounded-[10px] border-brand-box bg-card font-label text-[16px] text-brand-ink focus-visible:outline-brand lg:text-[16px] disabled:bg-brand-locked disabled:opacity-100";
export const brandPrimary =
  "min-h-[47px] rounded-[10px] border-0 bg-gradient-to-r from-brand to-brand-bright px-8 font-label text-[15px] font-semibold text-white shadow-[0_4px_10px_rgb(18_54_159/0.2)] focus-visible:outline-brand enabled:hover:from-brand-deep enabled:hover:to-brand";
export const brandOutline =
  "min-h-[47px] rounded-[10px] border-brand-box bg-card px-6 font-label text-[15px] font-semibold text-brand-ink focus-visible:outline-brand enabled:hover:bg-brand-tint";
export const brandCard = "rounded-[24px] border border-white bg-card shadow-[0_10px_28px_rgb(37_84_150/0.14)]";
