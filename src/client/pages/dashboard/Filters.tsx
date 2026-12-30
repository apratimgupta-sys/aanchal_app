import { Building2, Table2 } from "lucide-react";
import { Field } from "../../ui";
import { brandFilter, brandFilterBox } from "../../brand";
import { useContext } from "react";
import { Language, useText } from "../../i18n";
import { ANCHAL_MAX, ANCHAL_MIN } from "../../../domain/visit";
import { DAILY_SERVICES, displayNumber } from "../../../domain/daily-entry-order";
import { dashboardName } from "../../../domain/service-kind";

// The two filters of a half-width chart card: side by side on their own line, each label above its box.
export const chartFilters =
  "grid w-full gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:[&>*]:block sm:[&_label]:mb-1 sm:[&_select]:w-full";

export function AnchalFilter({
  id,
  value,
  onChange,
}: {
  id: string;
  value: number | undefined;
  onChange: (officeId: number | undefined) => void;
}) {
  const t = useText();
  const anchal = t("Anchal", "अंचल");
  const numbers = Array.from({ length: ANCHAL_MAX - ANCHAL_MIN + 1 }, (_, i) => ANCHAL_MIN + i);
  return (
    <Field className={`${brandFilter} max-sm:w-full`} leading={<Building2 className="size-[17px] text-brand-muted" strokeWidth={1.75} />}>
      {anchal}
      <select id={id} className={`${brandFilterBox} pl-10 sm:w-[11rem]`} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}>
        <option value="">{t("All offices", "सभी कार्यालय")}</option>
        {numbers.map((n) => (
          <option key={n} value={n}>
            {anchal} {n}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function ServiceFilter({
  id,
  value,
  onChange,
  services,
  allLabel,
}: {
  id: string;
  value: number | undefined;
  onChange: (serviceId: number | undefined) => void;
  services: typeof DAILY_SERVICES;
  allLabel: string;
}) {
  const t = useText();
  const lang = useContext(Language);
  return (
    <Field className={`${brandFilter} max-sm:w-full`} leading={<Table2 className="size-[17px] text-brand-muted" strokeWidth={1.75} />}>
      {t("Service", "सेवा")}
      <select id={id} className={`${brandFilterBox} pl-10 sm:w-[15rem]`} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}>
        <option value="">{allLabel}</option>
        {services.map((s) => (
          <option key={s.id} value={s.id}>
            {`${displayNumber(s.id)} · ${dashboardName(s.id, lang)}`}
          </option>
        ))}
      </select>
    </Field>
  );
}
