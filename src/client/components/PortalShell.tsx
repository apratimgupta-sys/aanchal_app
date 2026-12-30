import { createContext, useEffect, useState, type ReactNode } from "react";
import { ChevronRight, Languages, LogOut, MapPin, type LucideIcon } from "lucide-react";
import { cn } from "../lib/utils";
import { focusRing, leadingBody, leadingHelp } from "../ui";
import { useText } from "../i18n";
import type { ShellNavItem } from "./AppShell";
import rmcLogo from "../assets/rmc-logo.jpg";
import background from "../assets/apna-ranchi-background.webp";

// What the frame hands the page inside it: the sidebar, to put the page's own list in, and the page tabs, to show
// beside its heading. The slot is null below the desktop breakpoint, where there is no sidebar and the page shows its
// list itself. The tabs are null where the frame shows the navigation. A page rendered with no frame gets neither.
export const PortalFrame = createContext<{ sidebar: HTMLElement | null; tabs: ReactNode }>({ sidebar: null, tabs: null });

// A row of the sidebar's navigation: icon, name, and a mark at the end.
export const sidebarRow = (current: boolean) =>
  cn(
    `grid min-h-[44px] w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] border-l-4 border-transparent py-1.5 pl-2 pr-2.5 text-left font-label text-[14px] ${leadingHelp} text-brand-ink`,
    current
      ? "border-brand-mark bg-gradient-to-r from-brand to-brand-bright font-semibold text-white shadow-[0_4px_10px_rgb(18_54_159/0.2)]"
      : "hover:bg-brand-sky",
    focusRing, "focus-visible:outline-brand focus-visible:-outline-offset-2", current && "focus-visible:outline-white",
  );

const DESKTOP = "(min-width: 1024px)";
function useDesktop() {
  const [desktop, setDesktop] = useState(() => window.matchMedia?.(DESKTOP).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(DESKTOP);
    if (!query) return;
    const change = (e: { matches: boolean }) => setDesktop(e.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return desktop;
}

export function PortalShell({ account, accountIcon: AccountIcon = MapPin, crumb, navigation, items, pathname, onNavigate, onLanguageToggle, onSignOut, languageLabel, signOutLabel, children }: {
  account: string;
  accountIcon?: LucideIcon;
  // What this part of the portal is, after the account in the breadcrumb.
  crumb: string;
  // "page": the page shows the tabs beside its heading, because the sidebar holds its own list. "sidebar": the pages
  // are listed in the sidebar, and as tabs above the page where there is no sidebar.
  navigation: "page" | "sidebar";
  items: ShellNavItem[];
  pathname: string;
  onNavigate: (href: string) => void;
  onLanguageToggle: () => void;
  onSignOut: () => void;
  languageLabel: string;
  signOutLabel: string;
  children: ReactNode;
}) {
  const t = useText();
  const desktop = useDesktop();
  const [sidebar, setSidebar] = useState<HTMLElement | null>(null);
  const brand = (subtitle: string) => (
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
  const navLabel = t("Portal navigation", "पोर्टल नेविगेशन");
  const inSidebar = navigation === "sidebar";
  const tabs = (
    <nav aria-label={navLabel} className="flex gap-1 rounded-[14px] border-2 border-white bg-brand-sky/80 p-1 max-sm:w-full">
      {items.map(({ href, label, icon: Icon }) => (
        <button
          key={href}
          aria-current={pathname === href ? "page" : undefined}
          onClick={() => onNavigate(href)}
          className={cn(
            `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] px-4 py-1.5 font-label text-[14px] ${leadingBody} text-brand-ink hover:bg-white/60 max-sm:flex-1 max-sm:px-2`,
            "aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:text-brand aria-[current=page]:shadow-[0_2px_6px_rgb(37_84_150/0.16)]",
            focusRing, "focus-visible:outline-brand",
          )}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
  const action = cn(`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[10px] px-2.5 font-label text-[14px] ${leadingBody} text-brand-ink hover:bg-white/60`, focusRing, "focus-visible:outline-brand");
  return (
    <PortalFrame.Provider value={{ sidebar: desktop ? sidebar : null, tabs: inSidebar ? null : tabs }}>
      <div className="relative isolate min-h-screen min-w-0 lg:grid lg:grid-cols-[304px_minmax(0,1fr)] lg:gap-x-[34px] lg:p-5 lg:pr-8">
        <img src={background} alt="" className="fixed inset-0 -z-10 size-full object-cover" />
        {desktop && (
          <aside className="sticky top-5 flex h-[calc(100vh-2.5rem)] flex-col gap-4 rounded-[24px] border border-white bg-white/75 py-[18px] shadow-[0_10px_28px_rgb(37_84_150/0.14)]">
            <div className="px-[18px]">{brand(t("Ranchi Municipal Corporation", "रांची नगर निगम"))}</div>
            {inSidebar && (
              <nav aria-label={navLabel} className="mx-4 grid gap-1 border-y border-brand-rule py-4">
                {items.map(({ href, label, icon: Icon }) => {
                  const current = pathname === href;
                  return (
                    <button
                      key={href}
                      aria-current={current ? "page" : undefined}
                      onClick={() => onNavigate(href)}
                      className={sidebarRow(current)}
                    >
                      <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
                      {current && <ChevronRight aria-hidden="true" className="size-4" />}
                    </button>
                  );
                })}
              </nav>
            )}
            <div ref={setSidebar} className="min-h-0 flex-1 overflow-y-auto px-4" />
          </aside>
        )}
        <div className="flex min-h-screen min-w-0 flex-col lg:min-h-0">
          <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-0 lg:py-0">
            <div className="lg:hidden">{brand(account)}</div>
            <div className={`hidden items-center gap-2.5 font-label text-[14px] ${leadingBody} text-brand-ink lg:flex`}>
              <AccountIcon aria-hidden="true" className="size-[18px]" />
              <strong className="font-semibold">{account}</strong>
              <ChevronRight aria-hidden="true" className="size-3.5 text-brand-muted" />
              <span className="text-brand-muted">{crumb}</span>
            </div>
            <div className="flex shrink-0 items-center">
              <button type="button" onClick={onLanguageToggle} className={action}>
                <Languages aria-hidden="true" className="size-[18px] max-sm:hidden" />
                {languageLabel}
              </button>
              <span aria-hidden="true" className="mx-1 h-[18px] w-px bg-brand-box" />
              <button type="button" onClick={onSignOut} className={action}>
                <LogOut aria-hidden="true" className="size-[17px]" />
                <span className="max-sm:sr-only">{signOutLabel}</span>
              </button>
            </div>
          </header>
          <main id="main-content" tabIndex={-1} className="flex-1 px-4 pb-6 pt-3 focus:outline-none sm:px-8 lg:px-0 lg:pt-5">
            {/* One page needs no tabs. */}
            {inSidebar && !desktop && items.length > 1 && <div className="mb-4 sm:w-fit">{tabs}</div>}
            {children}
          </main>
          <footer className={`flex flex-wrap justify-between gap-x-8 gap-y-1 px-4 pb-5 font-label text-[12.5px] ${leadingHelp} text-brand-muted sm:px-8 lg:px-0 lg:pb-0`}>
            <span>© {new Date().getFullYear()} {t("Ranchi Municipal Corporation", "रांची नगर निगम")}</span>
            <span>{t("Anchal Office Monitoring", "अंचल कार्यालय निगरानी")}</span>
          </footer>
        </div>
      </div>
    </PortalFrame.Provider>
  );
}
