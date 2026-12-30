import { leadingHelp } from "../ui";
import { useText } from "../i18n";
import rmcLogo from "../assets/rmc-logo.jpg";

// The emblem and name, over a line saying whose portal, or whose login, this is.
export default function Brand({ subtitle }: { subtitle: string }) {
  const t = useText();
  return (
    <div className="flex min-w-0 items-center gap-2.5 font-display">
      <img src={rmcLogo} alt="" width={50} height={50} className="size-11 shrink-0 rounded-full lg:size-[50px]" />
      <div className="min-w-0">
        <div className="text-[19px] font-bold leading-[1.25] tracking-[0.02em] text-brand-deep [html[lang=hi]_&]:leading-[1.4] [html[lang=hi]_&]:tracking-normal lg:text-[22px]">
          {t("Apna Ranchi", "अपना रांची")}
        </div>
        <div className={`text-[13px] ${leadingHelp} text-foreground`}>{subtitle}</div>
      </div>
    </div>
  );
}
