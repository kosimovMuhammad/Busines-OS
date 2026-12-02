"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertCircle, Loader2, Mail, RefreshCw } from "lucide-react";
import { OtpInput } from "@/components/auth-shell/otp-input";
import { Link, useRouter } from "@/i18n/navigation";
import { useLoginWithCodeMutation, useResendInviteCodeMutation } from "@/lib/api/auth.api";
import { baseApi } from "@/lib/api/baseApi";
import { useAppDispatch } from "@/store/hooks";
import { setCredentials } from "@/store/authSlice";
import { cn } from "@/lib/utils";

const CODE_PATTERN = /^\d{6}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SEC = 45;

const inputClass =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none";

// Where the invite email's button lands (?email= is filled in, the code is typed by hand - it is never in
// the link). A correct code signs the person in; the dashboard then sends them to /welcome to fill in
// their details before they can work.
export default function AcceptInvitePage() {
  const t = useTranslations("auth.acceptInvite");
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [loginWithCode, { isLoading }] = useLoginWithCodeMutation();
  const [resendCode, { isLoading: isResending }] = useResendInviteCodeMutation();

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get("email");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the link parameter after mount
    if (fromLink) setEmail(fromLink);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const validEmail = EMAIL_PATTERN.test(email.trim());
  const canSubmit = validEmail && CODE_PATTERN.test(code) && !isLoading;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    try {
      const result = await loginWithCode({ email: email.trim(), code }).unwrap();
      // A previous session's cache must not leak into this account.
      dispatch(baseApi.util.resetApiState());
      dispatch(setCredentials(result));
      router.replace(result.user.profileCompleted === false ? "/welcome" : "/dashboard");
    } catch {
      setError(t("invalid"));
    }
  };

  const onResend = async () => {
    if (!validEmail || cooldown > 0) return;
    try {
      await resendCode({ email: email.trim() }).unwrap();
      toast.success(t("resent", { email: email.trim() }));
      setCooldown(RESEND_COOLDOWN_SEC);
    } catch {
      // errorToastMiddleware already shows it
    }
  };

  return (
    <div className="mx-auto w-full max-w-[400px]">
      <div className="rounded-[10px] border border-border-subtle bg-surface p-6">
        <span className="flex size-9 items-center justify-center rounded-md bg-selected text-selected-ink">
          <Mail className="size-4" />
        </span>
        <h1 className="mt-4 text-[20px] font-semibold text-text-primary">{t("title")}</h1>
        <p className="mt-1 text-[13px] text-text-secondary">{t("subtitle")}</p>

        <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
          <div className="space-y-2">
            <label htmlFor="invite-email" className="text-[12px] font-medium text-text-primary">
              {t("email")}
            </label>
            <div className="relative">
              <input
                id="invite-email"
                type="email"
                autoComplete="email"
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="invite-code" className="text-[12px] font-medium text-text-primary">
              {t("code")}
            </label>
            <OtpInput label={t("code")} value={code} onChange={setCode} invalid={!!error} />
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-[12px] text-danger">
                <AlertCircle className="mt-px size-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <button
              type="button"
              onClick={onResend}
              disabled={!validEmail || isResending || cooldown > 0}
              className="flex items-center gap-1.5 text-xs text-accent-text hover:underline disabled:cursor-not-allowed disabled:text-text-tertiary disabled:no-underline"
            >
              <RefreshCw className={cn("size-3", isResending && "animate-spin")} />
              {cooldown > 0 ? `${t("resend")} (${cooldown})` : t("resend")}
            </button>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {isLoading && <Loader2 className="size-4 animate-spin" />}
            {t("submit")}
          </button>
        </form>

        <p className="mt-4 text-[12px] text-text-secondary">
          <Link href="/login" className="font-medium text-accent-text hover:underline">
            {t("haveAccount")}
          </Link>
        </p>
      </div>
    </div>
  );
}
