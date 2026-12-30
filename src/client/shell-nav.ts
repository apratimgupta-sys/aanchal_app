import { CalendarDays, ClipboardList, HardHat, History, LayoutDashboard, MapPin, Users, type LucideIcon } from "lucide-react";
import { ROLE_MANAGER_USERS_ROUTE } from "./role-routes";

// The pages each role can go to, for the frame's navigation.
export type ShellNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const officeNav = (labels: { today: string; backdate: string }): ShellNavItem[] => [
  { href: "/office/today", label: labels.today, icon: CalendarDays },
  { href: "/office/backdate", label: labels.backdate, icon: History },
];

export const officerNav = (labels: { visit: string; mine: string }): ShellNavItem[] => [
  { href: "/officer/visit", label: labels.visit, icon: ClipboardList },
  { href: "/officer/visits", label: labels.mine, icon: History },
];

export const commissionerNav = (labels: {
  dashboard: string;
  visits: string;
  engineering: string;
}): ShellNavItem[] => [
  { href: "/commissioner/dashboard", label: labels.dashboard, icon: LayoutDashboard },
  { href: "/commissioner/visits", label: labels.visits, icon: MapPin },
  { href: "/commissioner/engineering", label: labels.engineering, icon: HardHat },
];

export const roleManagerNav = (labels: { users: string }): ShellNavItem[] => [
  { href: ROLE_MANAGER_USERS_ROUTE, label: labels.users, icon: Users },
];
