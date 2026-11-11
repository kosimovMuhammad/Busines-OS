"use client";

import { Suspense, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import { AuthBrand } from "@/components/layout/auth-brand";
import { Checkbox } from "@/components/ui/checkbox";
import { Link, useRouter } from "@/i18n/navigation";
import {
  createRegisterSchema,
  createVerifyCodeSchema,
  type RegisterFormValues,
  type VerifyCodeFormValues,
} from "@/lib/schemas/auth.schema";
import {
  useRegisterMutation,
  useResendVerificationMutation,
  useVerifyEmailMutation,
} from "@/lib/api/auth.api";
import { baseApi } from "@/lib/api/baseApi";
import { useAppDispatch } from "@/store/hooks";
import { setCredentials } from "@/store/authSlice";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const t = useTranslations("auth.register");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const [showPassword, setShowPassword] = useState(false);
  const searchParams = useSearchParams();
  const pendingEmail = searchParams.get("email");
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [registerUser, { isLoading }] = useRegisterMutation();

  const {
    register,
    control,
    handleSubmit,
    watch,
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

  const password = watch("password") ?? "";
  const strength = Math.min(4, Math.floor(password.length / 3));

  const onSubmit = async (values: RegisterFormValues) => {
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
      toast.error(
        status === 409 ? t("emailTaken") : tCommon("error.generic")
      );
    }
  };

  if (pendingEmail) {
    return <VerifyEmailStep email={pendingEmail} />;
  }

  // Compact inputs, two per row from sm up, so the whole form fits a laptop screen.
  const input =
    "h-10 w-full rounded-lg border border-border-subtle bg-background pr-3 pl-9 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

  return (
    <div className="mx-auto w-full max-w-[520px]">
      <AuthBrand />

      <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-[0_24px_60px_-36px_rgba(0,0,0,0.45)] sm:p-7">
        <h2 className="text-lg font-semibold text-text-primary">{t("title")}</h2>
        <p className="mt-0.5 text-sm text-text-secondary">{t("subtitle")}</p>

        <form
          className="mt-5 grid grid-cols-1 gap-x-3 gap-y-3.5 sm:grid-cols-2"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <Field id="register-company" label={t("companyNameLabel")} icon={Building2} error={errors.companyName?.message}>
            <input
              id="register-company"
              type="text"
              autoComplete="organization"
              placeholder={t("companyNamePlaceholder")}
              aria-invalid={errors.companyName ? true : undefined}
              className={cn(input, errors.companyName && "border-danger/60")}
              {...register("companyName")}
            />
          </Field>

          <Field id="register-name" label={t("fullNameLabel")} icon={User} error={errors.name?.message}>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              placeholder={t("fullNamePlaceholder")}
              aria-invalid={errors.name ? true : undefined}
              className={cn(input, errors.name && "border-danger/60")}
              {...register("name")}
            />
          </Field>

          <Field id="register-email" label={t("emailLabel")} icon={Mail} error={errors.email?.message}>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              aria-invalid={errors.email ? true : undefined}
              className={cn(input, errors.email && "border-danger/60")}
              {...register("email")}
            />
          </Field>

          <Field id="register-phone" label={t("phoneLabel")} icon={Phone} error={errors.phone?.message}>
            <input
              id="register-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={t("phonePlaceholder")}
              aria-invalid={errors.phone ? true : undefined}
              className={cn(input, errors.phone && "border-danger/60")}
              {...register("phone")}
            />
          </Field>

          <Field
            id="register-password"
            label={t("passwordLabel")}
            icon={Lock}
            className="sm:col-span-2"
            error={errors.password?.message}
            hint={
              <span className="flex items-center gap-3">
                <span className="flex flex-1 gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={cn(
                        "h-1 flex-1 rounded-full transition-colors",
                        i < strength ? "bg-accent-primary" : "bg-border-subtle"
                      )}
                    />
                  ))}
                </span>
                <span className="shrink-0 text-xs text-text-tertiary">{t("passwordHint")}</span>
              </span>
            }
          >
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={errors.password ? true : undefined}
              className={cn(input, "pr-10", errors.password && "border-danger/60")}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-text-tertiary hover:text-text-secondary"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </Field>

          <div className="sm:col-span-2">
            <Controller
              control={control}
              name="agreeToTerms"
              render={({ field }) => (
                <label className="flex cursor-pointer items-start gap-2 text-[13px] leading-snug text-text-secondary">
                  <Checkbox
                    className="mt-0.5"
                    checked={field.value === true}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                  <span>
                    {t.rich("terms", {
                      terms: (chunks) => (
                        <span className="text-accent-secondary hover:underline">{chunks}</span>
                      ),
                      privacy: (chunks) => (
                        <span className="text-accent-secondary hover:underline">{chunks}</span>
                      ),
                    })}
                  </span>
                </label>
              )}
            />
            {errors.agreeToTerms && (
              <p className="mt-1 text-xs text-danger">{errors.agreeToTerms.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="bg-accent-gradient flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 sm:col-span-2"
          >
            {isLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                {t("submit")}
                <ArrowRight className="size-4" />
              </>
            )}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-text-secondary">
          {t("haveAccount")}{" "}
          <Link href="/login" className="font-medium text-accent-secondary hover:underline">
            {t("logIn")}
          </Link>
        </p>
      </div>
    </div>
  );
}

/** Label + icon-prefixed control + error (or hint) line, used by the sign-up form. */
function Field({
  id,
  label,
  icon: Icon,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  icon: typeof Mail;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[12px] font-medium text-text-secondary">
        {label}
      </label>
      <div className="relative">
        <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-tertiary" />
        {children}
      </div>
      {error ? <p className="text-xs text-danger">{error}</p> : hint}
    </div>
  );
}

function VerifyEmailStep({ email }: { email: string }) {
  const t = useTranslations("auth.register");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [verifyEmail, { isLoading }] = useVerifyEmailMutation();
  const [resendVerification, { isLoading: isResending }] =
    useResendVerificationMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<VerifyCodeFormValues>({
    resolver: zodResolver(createVerifyCodeSchema({ required: tValidation("required") })),
  });

  const onSubmit = async (values: VerifyCodeFormValues) => {
    try {
      const result = await verifyEmail({ email, code: values.code }).unwrap();
      dispatch(baseApi.util.resetApiState());
      dispatch(setCredentials(result));
      router.push("/dashboard");
    } catch {
      toast.error(t("invalidCode"));
    }
  };

  const onResend = async () => {
    try {
      await resendVerification({ email }).unwrap();
      toast.success(t("resendSuccess"));
    } catch {
      toast.error(tCommon("error.generic"));
    }
  };

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <AuthBrand />

      <div className="rounded-2xl border border-border-subtle bg-surface p-6 sm:p-7">
        <div className="text-center">
          <ShieldCheck className="mx-auto size-8 text-accent-secondary" />
          <h2 className="mt-3 text-xl font-semibold text-text-primary">
            {t("verifyTitle")}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            {t("verifySubtitle", { email })}
          </p>
        </div>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-2">
            <label className="text-xs font-medium tracking-wide text-text-tertiary uppercase">
              {t("codeLabel")}
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder={t("codePlaceholder")}
              className={cn(
                "w-full rounded-xl border border-border-subtle bg-background px-4 py-2.5 text-center text-lg tracking-[0.5em] text-text-primary placeholder:tracking-normal placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none",
                errors.code && "border-danger/60"
              )}
              {...register("code")}
            />
            {errors.code && (
              <p className="text-xs text-danger">{errors.code.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="bg-accent-gradient flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                {t("verifySubmit")}
                <ArrowRight className="size-4" />
              </>
            )}
          </button>
        </form>

        <button
          type="button"
          onClick={onResend}
          disabled={isResending}
          className="mt-6 flex w-full items-center justify-center gap-2 text-sm text-accent-secondary hover:underline disabled:opacity-60"
        >
          <RefreshCw className={cn("size-3.5", isResending && "animate-spin")} />
          {t("resendCode")}
        </button>
      </div>
    </div>
  );
}
