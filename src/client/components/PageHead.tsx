import type { ReactNode, Ref } from "react";
import { leadingHeading } from "../ui";

// A page's heading, with whatever belongs beside it on the right. `headingRef` is for a page that moves focus to its heading.
export default function PageHead({ title, children, headingRef }: { title?: string; children?: ReactNode; headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className={`m-0 font-display text-[26px] font-bold ${leadingHeading} text-brand-ink focus:outline-none lg:text-[32px]`}>{title}</h1>
      {children}
    </div>
  );
}
