"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { OtpInput } from "@/components/auth-shell/otp-input";
import { Link, useRouter } from "@/i18n/navigation";
import { useForgotPasswordMutation, useResetPasswordMutation } from "@/lib/api/auth.api";
import { cn } from "@/lib/utils";

const RESEND_COOLDOWN_SEC = 45;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth.forgotPassword");
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <h1 className="text-[22px] font-semibold text-text-primary">{t("title")}</h1>
      <p className="mt-1 text-[13px] text-text-secondary">{t("subtitle")}</p>
      <div className="mt-5">
        {/* useSearchParams needs a Suspense boundary for the static build */}
        <Suspense fallback={null}>
          <ForgotPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}

function ForgotPasswordForm() {
  const t = useTranslations("auth.forgotPassword");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [forgotPassword, { isLoading: isSending }] = useForgotPasswordMutation();
  const [resetPassword, { isLoading: isResetting }] = useResetPasswordMutation();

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

  const onSendCode = async () => {
    setError(null);
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError(tValidation("invalidEmail"));
      return;
    }
    try {
      await forgotPassword({ email: value }).unwrap();
      setEmail(value);
      setCodeSent(true);
      startCooldown();
    } catch {
      toast.error(tCommon("error.generic"));
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeSent) {
      await onSendCode();
      return;
    }
    setError(null);
    if (password.length < 8) {
      setError(t("passwordMin"));
      return;
    }
    if (password !== confirm) {
      setError(t("passwordMismatch"));
      return;
    }
    try {
      await resetPassword({ email, code, newPassword: password }).unwrap();
      toast.success(t("success"));
      router.push("/login");
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 400) setError(t("invalidCode"));
      else toast.error(tCommon("error.generic"));
    }
  };

  return (
    <form method="POST" className="space-y-4" onSubmit={onSubmit} noValidate>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-[12px] text-danger">
          <AlertCircle className="mt-px size-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="reset-email" className="text-[12px] font-medium text-text-primary">
          {t("emailLabel")}
        </label>
        <input
          id="reset-email"
          type="email"
          autoComplete="username"
          value={email}
          readOnly={codeSent}
          onChange={(e) => setEmail(e.target.value)}
          className={cn(inputClass, codeSent && "bg-fill text-text-secondary")}
        />
      </div>

      {!codeSent ? (
        <button
          type="submit"
          disabled={isSending}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {isSending && <Loader2 className="size-4 animate-spin" />}
          {t("sendCode")}
        </button>
      ) : (
        <>
          <div className="space-y-1.5">
            <span className="text-[12px] font-medium text-text-primary">{t("codeLabel")}</span>
            <OtpInput label={t("codeLabel")} value={code} autoFocus onChange={setCode} />
            <p className="text-[11px] text-text-tertiary">
              {t("codeSentTo", { email })}{" "}
              {cooldown > 0 ? (
                t("resendCooldown", { seconds: cooldown })
              ) : (
                <button type="button" onClick={onSendCode} className="text-accent-text hover:underline">
                  {t("resend")}
                </button>
              )}
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-password" className="text-[12px] font-medium text-text-primary">
              {t("newPassword")}
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={cn(inputClass, "pr-9")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-text-tertiary hover:text-text-secondary"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-password-confirm" className="text-[12px] font-medium text-text-primary">
              {t("confirmPassword")}
            </label>
            <input
              id="reset-password-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={isResetting || code.length < 6 || !password || !confirm}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {isResetting && <Loader2 className="size-4 animate-spin" />}
            {t("submit")}
          </button>
        </>
      )}

      <p className="text-center text-[12px]">
        <Link href="/login" className="text-accent-text hover:underline">
          {t("backToLogin")}
        </Link>
      </p>
    </form>
  );
}
