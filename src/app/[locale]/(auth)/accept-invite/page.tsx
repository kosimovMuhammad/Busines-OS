"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, KeyRound, Loader2, Mail, RefreshCw } from "lucide-react";
import { AuthBrand } from "@/components/layout/auth-brand";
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
  "w-full rounded-xl border border-border-subtle bg-background py-2.5 pr-4 pl-10 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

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
    <div className="mx-auto w-full max-w-[420px]">
      <AuthBrand />

      <div className="rounded-xl border border-border-subtle bg-surface p-8">
        <h2 className="text-xl font-semibold text-text-primary">{t("title")}</h2>
        <p className="mt-1 text-[14px] text-text-tertiary">{t("subtitle")}</p>

        <form className="mt-6 space-y-5" onSubmit={onSubmit} noValidate>
          <div className="space-y-2">
            <label htmlFor="invite-email" className="text-xs font-medium tracking-wide text-text-tertiary uppercase">
              {t("email")}
            </label>
            <div className="relative">
              <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-tertiary" />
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
            <label htmlFor="invite-code" className="text-xs font-medium tracking-wide text-text-tertiary uppercase">
              {t("code")}
            </label>
            <div className="relative">
              <KeyRound className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-tertiary" />
              <input
                id="invite-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                className={cn(inputClass, "tracking-[0.4em]", error && "border-danger/60")}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </div>
            {error && <p className="text-xs text-danger">{error}</p>}
            <button
              type="button"
              onClick={onResend}
              disabled={!validEmail || isResending || cooldown > 0}
              className="flex items-center gap-1.5 text-xs text-accent-secondary hover:underline disabled:cursor-not-allowed disabled:text-text-tertiary disabled:no-underline"
            >
              <RefreshCw className={cn("size-3", isResending && "animate-spin")} />
              {cooldown > 0 ? `${t("resend")} (${cooldown})` : t("resend")}
            </button>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="bg-accent-gradient flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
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

        <p className="mt-6 text-center text-sm text-text-secondary">
          <Link href="/login" className="font-medium text-accent-secondary hover:underline">
            {t("haveAccount")}
          </Link>
        </p>
      </div>
    </div>
  );
}
