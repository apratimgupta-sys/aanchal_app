import { useContext, useState, type FormEvent } from "react";
import { api, RequestError } from "../api";
import { Language, runtimeText, useText } from "../i18n";
import { validatePasswordChange } from "../../domain/password";
import Brand from "../components/Brand";
import { brandBox, brandCard, brandField, brandOutline, brandPrimary } from "../brand";
import background from "../assets/apna-ranchi-background.webp";
import { Button, Field, FieldError, Input, Notice, leadingBody, leadingHeading, leadingHelp } from "../ui";

export default function ChangePassword({ onChanged, office = false, onLanguageToggle, languageLabel }: {
  onChanged: () => void;
  office?: boolean;
  onLanguageToggle?: () => void;
  languageLabel?: string;
}) {
  const text = useText();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);

  const lang = useContext(Language);
  const translate = (message: string) => runtimeText(message, lang);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setServerError(null);
    const found = validatePasswordChange(currentPassword, newPassword, confirmPassword);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    // Back to password boxes before sending, so a browser never keeps one as plain text.
    setShown(false);
    setSaving(true);
    try {
      await api("/password", "POST", { currentPassword, newPassword });
      onChanged();
    } catch (error) {
      setServerError(
        error instanceof RequestError
          ? translate(error.detail.message)
          : text("Could not change the password. Try again.", "पासवर्ड नहीं बदला जा सका। पुनः प्रयास करें।"),
      );
    } finally {
      setSaving(false);
    }
  }

  // Rendered before the shell exists (a first-login officer has no navigation yet),
  // so this page owns the one <main>, the way Login does, and is laid out like it.
  return (
    <main id="main-content" tabIndex={-1} className="relative isolate flex w-full flex-1 items-center px-4 py-8 focus:outline-none sm:py-12">
      <img src={background} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      <div className={`${brandCard} mx-auto grid w-full max-w-[480px] gap-6 p-6 sm:p-9`}>
        <div className="flex items-center justify-between gap-3 border-b border-brand-rule pb-5">
          <Brand subtitle={text("Ranchi Municipal Corporation", "रांची नगर निगम")} />
          {onLanguageToggle && (
            <Button type="button" variant="outline" className={`${brandOutline} min-h-[44px] shrink-0 px-4 text-[14px] font-normal`} onClick={onLanguageToggle}>
              {languageLabel}
            </Button>
          )}
        </div>
        <div className="grid gap-2">
          <h1 className={`m-0 font-display text-[25px] font-bold ${leadingHeading} text-brand-ink`}>{text("Change your password", "पासवर्ड बदलें")}</h1>
          <p className={`m-0 font-label text-[14px] ${leadingBody} text-brand-muted`}>
            {office
              ? text(
                  "Set a password of your own before you continue.",
                  "आगे बढ़ने से पहले अपना पासवर्ड निर्धारित करें।",
                )
              : text(
                  "Set a password of your own before you record any visit.",
                  "कोई भी निरीक्षण दर्ज करने से पहले अपना पासवर्ड निर्धारित करें।",
                )}
          </p>
        </div>
        {serverError && <Notice>{serverError}</Notice>}
        <form onSubmit={submit} noValidate className="grid gap-4">
          <Field className={brandField}>
            {text("Current password", "वर्तमान पासवर्ड")}
            <Input
              type={shown ? "text" : "password"}
              autoCapitalize="none"
              spellCheck={false}
              className={brandBox}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
            <span className={`block text-[13px] ${leadingHelp} text-brand-muted`}>
              {text(
                "If an administrator has just reset your password, your current password is the temporary one they gave you.",
                "यदि किसी प्रशासक ने अभी आपका पासवर्ड रीसेट किया है, तो आपका वर्तमान पासवर्ड वही अस्थायी पासवर्ड है जो उन्होंने आपको दिया था।",
              )}
            </span>
            {errors.currentPassword && <FieldError>{translate(errors.currentPassword)}</FieldError>}
          </Field>
          <Field className={brandField}>
            {text("New password", "नया पासवर्ड")}
            <Input
              type={shown ? "text" : "password"}
              autoCapitalize="none"
              spellCheck={false}
              className={brandBox}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
            {errors.newPassword && <FieldError>{translate(errors.newPassword)}</FieldError>}
          </Field>
          <Field className={brandField}>
            {text("Confirm new password", "नया पासवर्ड दोहराएँ")}
            <Input
              type={shown ? "text" : "password"}
              autoCapitalize="none"
              spellCheck={false}
              className={brandBox}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
            {errors.confirmPassword && <FieldError>{translate(errors.confirmPassword)}</FieldError>}
          </Field>
          <Field className="font-label text-[14px] text-brand-ink [&>input]:accent-brand">
            <input type="checkbox" checked={shown} onChange={(event) => setShown(event.target.checked)} />
            {text("Show what I type", "जो लिख रहे हैं उसे दिखाएँ")}
          </Field>
          <Button type="submit" disabled={saving} className={`${brandPrimary} w-full`}>
            {saving ? text("Saving…", "सहेजा जा रहा है…") : text("Change password", "पासवर्ड बदलें")}
          </Button>
        </form>
      </div>
    </main>
  );
}
