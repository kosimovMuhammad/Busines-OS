"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { OtpInput } from "@/components/auth-shell/otp-input";
import { useRouter } from "@/i18n/navigation";
import { createLoginUnifiedSchema, type LoginUnifiedFormValues } from "@/lib/schemas/auth.schema";
import { useLoginMutation, useLoginWithCodeMutation, useResendInviteCodeMutation } from "@/lib/api/auth.api";
import { baseApi } from "@/lib/api/baseApi";
import { useAppDispatch } from "@/store/hooks";
import { setCredentials } from "@/store/authSlice";
import { safeNextPath } from "@/lib/auth/safe-next";
import { cn } from "@/lib/utils";

const RESEND_COOLDOWN_SEC = 45;
type Mode = "password" | "code";

const inputClass =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none";

export default function LoginPage() {
  const t = useTranslations("auth.login");
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <h1 className="text-[22px] font-semibold text-text-primary">{t("title")}</h1>
      <p className="mt-1 text-[13px] text-text-secondary">{t("subtitle")}</p>
      <div className="mt-5">
        <LoginForm />
      </div>
    </div>
  );
}

function LoginForm() {
  const t = useTranslations("auth.login");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<Mode>("password");
  const [showSecret, setShowSecret] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [login, { isLoading: isLoggingIn }] = useLoginMutation();
  const [loginWithCode, { isLoading: isVerifyingCode }] = useLoginWithCodeMutation();
  const [sendCode, { isLoading: isSendingCode }] = useResendInviteCodeMutation();
  const [cooldown, setCooldown] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<LoginUnifiedFormValues>({
    resolver: zodResolver(createLoginUnifiedSchema({ invalidEmail: tValidation("invalidEmail"), required: tValidation("required") })),
  });

  useEffect(() => () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  const startCooldown = () => {
    setCooldown(RESEND_COOLDOWN_SEC);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setValue("secret", m === "code" ? code : "");
  };

  const onSubmit = async (values: LoginUnifiedFormValues) => {
    setError(null);
    const secret = values.secret.trim();
    try {
      const result =
        mode === "code"
          ? await loginWithCode({ email: values.email, code: secret }).unwrap()
          : await login({ email: values.email, password: secret }).unwrap();
      dispatch(baseApi.util.resetApiState());
      dispatch(setCredentials(result));
      // ?next= is attacker-controllable; safeNextPath only lets internal paths through.
      router.push(safeNextPath(new URLSearchParams(window.location.search).get("next")));
    } catch (e) {
      const status = (e as { status?: number })?.status;
      const message = (e as { data?: { message?: string } })?.data?.message ?? "";
      // An owner who registered but never entered the email code: send them to the code step
      // (the "code on email" tab here is for invited users and cannot verify a sign-up).
      if (status === 401 && /verify your email/i.test(message)) {
        router.push(`/register?email=${encodeURIComponent(values.email)}`);
        return;
      }
      if (status === 401) setError(t("invalidCredentials"));
      else toast.error(tCommon("error.generic"));
    }
  };

  const onSendCode = async () => {
    if (!(await trigger("email"))) return;
    try {
      await sendCode({ email: getValues("email") }).unwrap();
      toast.success(t("resendSuccess"));
      setCodeSent(true);
      startCooldown();
    } catch {
      toast.error(tCommon("error.generic"));
    }
  };

  const isLoading = isLoggingIn || isVerifyingCode;

  return (
    <form method="POST" className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
      {/* Password / code on email */}
      <div className="grid grid-cols-2 rounded-md bg-fill p-0.5" role="tablist">
        {(["password", "code"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={cn(
              "h-7 rounded-[5px] text-[12px] transition-colors",
              mode === m ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {t(m === "password" ? "tabPassword" : "tabCode")}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-[12px] text-danger">
          <AlertCircle className="mt-px size-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="login-email" className="text-[12px] font-medium text-text-primary">
          {t("emailLabel")}
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder={t("emailPlaceholder")}
          className={cn(inputClass, (errors.email || error) && "border-danger")}
          {...register("email")}
        />
        {errors.email && <p className="text-[11px] text-danger">{errors.email.message}</p>}
      </div>

      {mode === "password" ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="text-[12px] font-medium text-text-primary">
              {t("passwordLabel")}
            </label>
            <button
              type="button"
              onClick={() => {
                const email = getValues("email")?.trim();
                router.push(email ? `/forgot-password?email=${encodeURIComponent(email)}` : "/forgot-password");
              }}
              className="text-[12px] text-accent-text hover:underline"
            >
              {t("forgotPassword")}
            </button>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showSecret ? "text" : "password"}
              autoComplete="current-password"
              className={cn(inputClass, "pr-9", (errors.secret || error) && "border-danger")}
              {...register("secret")}
            />
            <button
              type="button"
              aria-label={t(showSecret ? "hidePassword" : "showPassword")}
              onClick={() => setShowSecret((v) => !v)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-text-tertiary hover:text-text-secondary"
            >
              {showSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {errors.secret && <p className="text-[11px] text-danger">{errors.secret.message}</p>}
        </div>
      ) : (
        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-text-primary">{t("codeLabel")}</span>
          {!codeSent && <p className="text-[11px] text-text-tertiary">{t("codeHint")}</p>}
          {codeSent ? (
            <>
              <OtpInput
                label={t("codeLabel")}
                value={code}
                autoFocus
                invalid={!!errors.secret || !!error}
                onChange={(v) => {
                  setCode(v);
                  setValue("secret", v, { shouldValidate: v.length === 6 });
                }}
              />
              <p className="text-[11px] text-text-tertiary">
                {t("codeSentTo", { email: getValues("email") })}{" "}
                {cooldown > 0 ? (
                  t("resendCodeCooldown", { seconds: cooldown })
                ) : (
                  <button type="button" onClick={onSendCode} className="text-accent-text hover:underline">
                    {t("resendCode")}
                  </button>
                )}
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={onSendCode}
              disabled={isSendingCode}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-border-strong bg-surface text-[13px] font-medium text-text-primary hover:bg-fill disabled:opacity-60"
            >
              {isSendingCode && <Loader2 className="size-3.5 animate-spin" />}
              {t("sendCode")}
            </button>
          )}
        </div>
      )}

      <label className="flex cursor-pointer items-center gap-2 text-[12px] text-text-primary">
        <Checkbox defaultChecked />
        {t("remember")}
      </label>

      <button
        type="submit"
        disabled={isLoading || (mode === "code" && (!codeSent || code.length < 6))}
        className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {isLoading && <Loader2 className="size-4 animate-spin" />}
        {mode === "code" ? t("submitCode") : t("submit")}
      </button>
    </form>
  );
}
