import { useContext } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { useText } from "../i18n";
import { cn } from "../lib/utils";
import { leadingBody, leadingHelp } from "../ui";
import { PortalFrame } from "./PortalShell";

// Where the reader is in the one-time setup, in the frame's sidebar. Each page also says it above its heading, which is
// what shows where there is no sidebar.
export default function SetupSteps({ step }: { step: 1 | 2 }) {
  const t = useText();
  const { sidebar } = useContext(PortalFrame);
  if (!sidebar) return null;
  const steps = [t("Enter the numbers", "संख्याएँ भरें"), t("Check and save", "जाँचें और सहेजें")];
  return createPortal(
    <div className="border-t border-brand-rule pt-5">
      <h2 className={`m-0 px-2 pb-3 font-label text-[11.5px] font-semibold uppercase ${leadingBody} text-brand-muted`}>
        {t("One-time setup", "एक बार का सेटअप")}
      </h2>
      <ol className="m-0 grid list-none gap-3 p-0">
        {steps.map((name, i) => {
          const current = i + 1 === step;
          return (
            <li key={name} aria-current={current ? "step" : undefined} className={`flex items-center gap-3 px-2 font-label text-[14px] ${leadingHelp} ${current ? "font-semibold text-brand-ink" : "text-brand-muted"}`}>
              <span
                aria-hidden="true"
                className={cn("grid size-7 shrink-0 place-items-center rounded-full bg-brand-chip text-[13px] font-semibold text-brand-muted", i + 1 <= step && "bg-brand text-white")}
              >
                {i + 1 < step ? <Check className="size-4" /> : i + 1}
              </span>
              {name}
            </li>
          );
        })}
      </ol>
    </div>,
    sidebar,
  );
}
