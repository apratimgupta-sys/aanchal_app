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
// A label to the left of its control, for a filter above a table; above it on a phone.
export const brandFilter =
  "font-label sm:flex sm:items-center sm:gap-3 [&>label]:shrink-0 [&>label]:text-[13.5px] [&>label]:font-normal [&>label]:text-brand-muted";
export const brandFilterBox =
  "min-h-[44px] w-full rounded-[10px] border-brand-box bg-card font-label text-brand-ink focus-visible:outline-brand lg:text-[14px]";
// Over cardTable: the header and total as tinted bars, and no frame of its own because the card is the frame.
export const brandTable = [
  "font-label text-brand-ink [&_th]:border-0 [&_th]:bg-brand-tint [&_th]:font-semibold [&_th]:text-brand-muted lg:[&_th:first-child]:rounded-l-[10px] lg:[&_th:last-child]:rounded-r-[10px]",
  // Beside the sidebar on a small laptop there is just room for every column at this spacing.
  "lg:max-xl:[&_td]:px-2 lg:max-xl:[&_th]:px-2 lg:max-xl:[&_th]:tracking-normal",
  "[&_tbody_tr+tr]:border-brand-rule max-lg:[&_tr]:rounded-[14px] max-lg:[&_tr]:border-brand-rule max-lg:[&_tbody_tr+tr]:border-brand-rule max-lg:[&_tfoot_tr]:bg-brand-tint",
  "lg:[&_tfoot_td]:border-t-0 lg:[&_tfoot_td]:bg-brand-tint lg:[&_tfoot_td]:font-bold lg:[&_tfoot_td:first-child]:rounded-l-[10px] lg:[&_tfoot_td:last-child]:rounded-r-[10px]",
].join(" ");
export const brandTableWrap = "rounded-none border-0 bg-transparent focus-visible:outline-brand";
// Over confirmBar.
export const brandConfirm = "rounded-[18px] border-brand p-5";
