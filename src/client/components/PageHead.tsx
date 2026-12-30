import type { ReactNode } from "react";
import { leadingHeading } from "../ui";

// A page's heading, with whatever belongs beside it on the right.
export default function PageHead({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 className={`m-0 font-display text-[26px] font-bold ${leadingHeading} text-brand-ink lg:text-[32px]`}>{title}</h1>
      {children}
    </div>
  );
}
