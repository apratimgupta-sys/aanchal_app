import { Button, Field, FieldError, Input, Notice, leadingBody, leadingHeading } from "../ui";
import { useContext, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { api } from "../api";
import { useText, Language, runtimeText } from "../i18n";
import { EyeIcon, EyeSlashIcon } from "../components/EyeIcons";
import rmcLogo from "../assets/rmc-logo.jpg";
// Both are Figma's own renders. The panel's pleats are a shader in the design, which needs
// browser features offices do not have, so its picture is used instead.
import background from "../assets/apna-ranchi-background.webp";
import panel from "../assets/login-panel.webp";
const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});
type LoginValues = z.infer<typeof loginSchema>;

const field = `gap-1 font-label [&>label]:text-[15px] [&>label]:text-brand-label`;
const box = "min-h-[50px] rounded-[10px] border-brand-line bg-brand-field px-5 font-display font-medium text-brand-ink focus-visible:outline-brand lg:text-[16px]";
export default function Login({
  onLogin,
  onLanguageToggle,
  languageLabel,
  passwordChanged = false,
}: {
  passwordChanged?: boolean;
  onLogin: () => void;
  onLanguageToggle: () => void;
  languageLabel: string;
}) {
  const t = useText(),
    lang = useContext(Language);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { username: "", password: "" } });
  const [shown, setShown] = useState(false);
  const onSubmit = async (values: LoginValues) => {
    // Back to a password box before sending, so a browser never keeps it as plain text.
    setShown(false);
    try {
      await api("/login", "POST", values);
      toast.success(t("Signed in successfully", "सफलतापूर्वक प्रवेश हुआ"));
      onLogin();
    } catch (e) {
      const message = (e as Error).message;
      setError("root", { message });
      toast.error(t("Sign in failed", "प्रवेश असफल"));
    }
  };
  return (
    <main id="main-content" tabIndex={-1} className="relative isolate flex w-full flex-1 items-center justify-center px-4 py-8 focus:outline-none sm:py-12">
      <img src={background} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      <div className="grid w-full max-w-[500px] shadow-[0_4px_4px_rgb(0_0_0/0.1)] lg:min-h-[540px] lg:max-w-[1000px] lg:grid-cols-2">
        <div className="relative isolate flex flex-col justify-between gap-5 bg-brand-panel p-6 text-white sm:p-10 lg:pt-11">
          <img src={panel} alt="" className="absolute inset-0 -z-10 size-full object-cover object-top" />
          <div className="grid gap-2 font-display">
            <p className={`m-0 text-[13px] uppercase ${leadingBody} lg:text-[15px]`}>
              {t("AUTHORISED OFFICE ACCESS", "अधिकृत कार्यालय प्रवेश")}
            </p>
            <p className="m-0 text-[22px] leading-[1.25] [html[lang=hi]_&]:leading-[1.5] lg:text-[30px] lg:leading-[35px]">
              {lang === "hi" ? (
                <>अपने <strong className="font-bold">अंचल कार्यालय</strong> या <strong className="font-bold">प्रशासक खाते</strong> से प्रवेश करें।</>
              ) : (
                <>Use your <strong className="font-bold">Anchal Office</strong><br /> or <strong className="font-bold">Admin Account</strong>.</>
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={onLanguageToggle}
            className="self-end rounded-[30px] border-white/40 bg-white/[0.01] px-6 font-display text-[17px] font-normal text-white focus-visible:outline-white enabled:hover:bg-white/15 lg:min-h-[54px] lg:px-8 lg:text-[24px]"
          >
            {languageLabel}
          </Button>
        </div>
        <div className="flex flex-col gap-6 bg-brand-surface p-6 sm:p-10 lg:pb-8 lg:pt-[50px]">
          <div className="flex items-center gap-2.5 font-display">
            <img src={rmcLogo} alt="" width={66} height={66} className="size-14 shrink-0 rounded-full lg:size-[66px]" />
            <div className="min-w-0">
              <div className="text-[25px] font-bold leading-[1.2] tracking-[0.02em] text-brand-deep [html[lang=hi]_&]:leading-[1.4] [html[lang=hi]_&]:tracking-normal lg:text-[30px]">
                {t("Apna Ranchi", "अपना रांची")}
              </div>
              <div className="text-[15px] leading-[1.4] tracking-[0.02em] text-foreground [html[lang=hi]_&]:leading-[1.5] [html[lang=hi]_&]:tracking-normal lg:text-[20px]">
                {t("Ranchi Municipal Corporation", "रांची नगर निगम")}
              </div>
            </div>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
            <h1 className={`m-0 font-display text-[25px] font-extrabold ${leadingHeading} text-brand-ink`}>
              {t("Office sign in", "कार्यालय लॉगिन")}
            </h1>
            {passwordChanged && (
              <Notice role="status">
                {t(
                  "Your password was changed. Sign in with your new password.",
                  "आपका पासवर्ड बदल दिया गया है। अपने नए पासवर्ड से लॉगिन करें।",
                )}
              </Notice>
            )}
            <Field className={field}>
              {t("Username", "उपयोगकर्ता नाम")}
              <Input autoComplete="username" autoCapitalize="none" spellCheck={false} className={box} {...register("username")} />
              {errors.username && <FieldError>{t("Username is required", "उपयोगकर्ता नाम आवश्यक है")}</FieldError>}
            </Field>
            <Field
              className={field}
              trailing={
                <button
                  type="button"
                  aria-pressed={shown}
                  aria-label={t("Show password", "पासवर्ड दिखाएँ")}
                  onClick={() => setShown(!shown)}
                  className="grid size-[50px] place-items-center rounded-[10px] text-brand-label focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                >
                  {shown ? <EyeIcon /> : <EyeSlashIcon />}
                </button>
              }
            >
              {t("Password", "पासवर्ड")}
              <Input type={shown ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" spellCheck={false} className={`${box} pr-[54px]`} {...register("password")} />
              {errors.password && <FieldError>{t("Password is required", "पासवर्ड आवश्यक है")}</FieldError>}
            </Field>
            {errors.root && <Notice role="alert">{runtimeText(errors.root.message ?? "", lang)}</Notice>}
            <Button
              disabled={isSubmitting}
              className="min-h-[50px] w-full rounded-[40px] bg-brand font-action text-[18px] font-bold focus-visible:outline-brand enabled:hover:bg-brand-deep"
            >
              {isSubmitting ? t("Signing in…", "प्रवेश जारी…") : t("Sign in", "लॉगिन")}
            </Button>
          </form>
          <p className={`m-0 font-label text-[13px] ${leadingBody} text-brand-label`}>
            {t(
              "Each Anchal uses one shared office account. Contact your portal administrator for access.",
              "प्रत्येक अंचल का एक साझा कार्यालय खाता है। प्रवेश के लिए पोर्टल प्रशासक से संपर्क करें।",
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
