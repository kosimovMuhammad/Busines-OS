"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AlertCircle, Eye, EyeOff, Loader2, Mail, RefreshCw } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { OtpInput } from "@/components/auth-shell/otp-input";
import { useRouter } from "@/i18n/navigation";
import { createRegisterSchema, type RegisterFormValues } from "@/lib/schemas/auth.schema";
import { useRegisterMutation, useResendVerificationMutation, useVerifyEmailMutation } from "@/lib/api/auth.api";
import { baseApi } from "@/lib/api/baseApi";
import { useAppDispatch } from "@/store/hooks";
import { setCredentials } from "@/store/authSlice";
import { cn } from "@/lib/utils";

const RESEND_COOLDOWN_SEC = 60;
const inputClass =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none";

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterFlow />
    </Suspense>
  );
}

function RegisterFlow() {
  const pendingEmail = useSearchParams().get("email");
  return pendingEmail ? <VerifyEmailStep email={pendingEmail} /> : <RegisterForm />;
}

/** 1 · Company → 2 · Confirmation → 3 · Team (the team step is the welcome page after sign-in). */
function Steps({ current }: { current: 1 | 2 | 3 }) {
  const t = useTranslations("auth.register.steps");
  const steps = [t("company"), t("confirm"), t("team")];
  return (
    <ol className="mb-6 grid grid-cols-3 gap-2">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="min-w-0">
            <span className={cn("block h-0.5 rounded-full", done || active ? "bg-accent-primary" : "bg-border-strong")} />
            <span
              className={cn(
                "mt-2 block truncate text-[11px]",
                active ? "font-medium text-accent-text" : done ? "text-text-secondary" : "text-text-tertiary"
              )}
            >
              {done ? "✓" : `${n} ·`} {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[12px] font-medium text-text-primary">
        {label}
      </label>
      <div className="relative">{children}</div>
      {error ? <p className="text-[11px] text-danger">{error}</p> : hint}
    </div>
  );
}

function RegisterForm() {
  const t = useTranslations("auth.register");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const router = useRouter();
  const [registerUser, { isLoading }] = useRegisterMutation();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(
      createRegisterSchema({
        invalidEmail: tValidation("invalidEmail"),
        required: tValidation("required"),
        companyNameMin: tValidation("companyNameMin"),
        nameMin: tValidation("nameMin"),
        passwordMin: tValidation("passwordMin"),
        agreeToTerms: tValidation("agreeToTerms"),
        invalidPhone: tValidation("invalidPhone"),
      })
    ),
    defaultValues: { agreeToTerms: false },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setFormError(null);
    try {
      await registerUser({
        companyName: values.companyName,
        name: values.name,
        email: values.email,
        password: values.password,
        phone: values.phone,
      }).unwrap();
      router.replace({ pathname: "/register", query: { email: values.email } });
    } catch (error) {
      const status = (error as { status?: number })?.status;
      if (status === 409) setFormError(t("emailTaken"));
      else toast.error(tCommon("error.generic"));
    }
  };

  return (
    <div className="mx-auto w-full max-w-[400px]">
      <Steps current={1} />
      <h1 className="text-[22px] font-semibold text-text-primary">{t("title")}</h1>
      <p className="mt-1 text-[13px] text-text-secondary">{t("subtitle")}</p>

      {formError && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-[12px] text-danger">
          <AlertCircle className="mt-px size-3.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3.5" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field id="register-company" label={t("companyNameLabel")} error={errors.companyName?.message} className="col-span-2">
          <input
            id="register-company"
            type="text"
            autoComplete="organization"
            placeholder={t("companyNamePlaceholder")}
            aria-invalid={errors.companyName ? true : undefined}
            className={cn(inputClass, errors.companyName && "border-danger")}
            {...register("companyName")}
          />
        </Field>

        <Field id="register-name" label={t("fullNameLabel")} error={errors.name?.message}>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder={t("fullNamePlaceholder")}
            aria-invalid={errors.name ? true : undefined}
            className={cn(inputClass, errors.name && "border-danger")}
            {...register("name")}
          />
        </Field>

        <Field id="register-phone" label={t("phoneLabel")} error={errors.phone?.message}>
          <input
            id="register-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t("phonePlaceholder")}
            aria-invalid={errors.phone ? true : undefined}
            className={cn(inputClass, errors.phone && "border-danger")}
            {...register("phone")}
          />
        </Field>

        <Field id="register-email" label={t("emailLabel")} error={errors.email?.message} className="col-span-2">
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder={t("emailPlaceholder")}
            aria-invalid={errors.email || formError ? true : undefined}
            className={cn(inputClass, (errors.email || formError) && "border-danger")}
            {...register("email")}
          />
        </Field>

        <Field
          id="register-password"
          label={t("passwordLabel")}
          error={errors.password?.message}
          className="col-span-2"
          hint={<p className="text-[11px] text-text-tertiary">{t("passwordHint")}</p>}
        >
          <input
            id="register-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            className={cn(inputClass, "pr-9", errors.password && "border-danger")}
            {...register("password")}
          />
          <button
            type="button"
            aria-label={t(showPassword ? "hidePassword" : "showPassword")}
            onClick={() => setShowPassword((v) => !v)}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-text-tertiary hover:text-text-secondary"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </Field>

        <div className="col-span-2">
          <Controller
            control={control}
            name="agreeToTerms"
            render={({ field }) => (
              <label className="flex cursor-pointer items-start gap-2 text-[12px] leading-snug text-text-secondary">
                <Checkbox className="mt-px" checked={field.value === true} onCheckedChange={(checked) => field.onChange(checked === true)} />
                <span>
                  {t.rich("terms", {
                    terms: (chunks) => <span className="text-text-primary underline underline-offset-2">{chunks}</span>,
                    privacy: (chunks) => <span className="text-text-primary underline underline-offset-2">{chunks}</span>,
                  })}
                </span>
              </label>
            )}
          />
          {errors.agreeToTerms && <p className="mt-1 text-[11px] text-danger">{errors.agreeToTerms.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="col-span-2 flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {isLoading && <Loader2 className="size-4 animate-spin" />}
          {t("submit")}
        </button>
      </form>
    </div>
  );
}

function VerifyEmailStep({ email }: { email: string }) {
  const t = useTranslations("auth.register");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [verifyEmail, { isLoading }] = useVerifyEmailMutation();
  const [resendVerification, { isLoading: isResending }] = useResendVerificationMutation();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SEC);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => setCooldown((s) => (s <= 1 ? 0 : s - 1)), 1000);
  };
  const startCooldown = () => {
    setCooldown(RESEND_COOLDOWN_SEC);
    startTimer();
  };
  // the code was just sent on registration: the resend timer starts right away
  useEffect(() => {
    startTimer();
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 6) return;
    setError(null);
    try {
      const result = await verifyEmail({ email, code }).unwrap();
      dispatch(baseApi.util.resetApiState());
      dispatch(setCredentials(result));
      router.push("/dashboard");
    } catch {
      setError(t("invalidCode"));
    }
  };

  const onResend = async () => {
    try {
      await resendVerification({ email }).unwrap();
      toast.success(t("resendSuccess"));
      setError(null);
      setCode("");
      startCooldown();
    } catch {
      toast.error(tCommon("error.generic"));
    }
  };

  const mmss = `${String(Math.floor(cooldown / 60)).padStart(2, "0")}:${String(cooldown % 60).padStart(2, "0")}`;

  return (
    <div className="mx-auto w-full max-w-[400px]">
      <Steps current={2} />
      <span className="flex size-9 items-center justify-center rounded-md bg-selected text-selected-ink">
        <Mail className="size-4" />
      </span>
      <h1 className="mt-4 text-[22px] font-semibold text-text-primary">{t("verifyTitle")}</h1>
      <p className="mt-1 text-[13px] text-text-secondary">
        {t.rich("verifySubtitle", { email, b: (chunks) => <span className="font-medium text-text-primary">{chunks}</span> })}
      </p>

      <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
        <OtpInput label={t("codeLabel")} value={code} onChange={setCode} invalid={!!error} autoFocus />
        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-[12px] text-danger">
            <AlertCircle className="mt-px size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <p className="text-[12px] text-text-secondary">
          {cooldown > 0 ? (
            <>
              {t("noCode")} <span className="font-medium text-text-primary tabular-nums">{mmss}</span>
            </>
          ) : (
            <button type="button" onClick={onResend} disabled={isResending} className="inline-flex items-center gap-1.5 text-accent-text hover:underline disabled:opacity-60">
              <RefreshCw className={cn("size-3.5", isResending && "animate-spin")} />
              {t("resendCode")}
            </button>
          )}
        </p>
        <button
          type="submit"
          disabled={isLoading || code.length < 6}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          {isLoading && <Loader2 className="size-4 animate-spin" />}
          {t("verifySubmit")}
        </button>
        <p className="text-[12px] text-text-secondary">
          {t("wrongEmail")}{" "}
          <button type="button" onClick={() => router.replace("/register")} className="text-accent-text hover:underline">
            {t("changeEmail")}
          </button>
        </p>
      </form>
    </div>
  );
}
