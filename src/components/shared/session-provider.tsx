"use client";

import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { AppDispatch } from "@/store/store";
import { authApi } from "@/lib/api/auth.api";
import { usersApi } from "@/lib/api/users.api";
import { setAccessToken, setCredentials, sessionCheckFailed } from "@/store/authSlice";
import { usePathname, useRouter } from "@/i18n/navigation";
import { FullScreenLoading } from "./full-screen-loading";
import { RealtimeProvider } from "./realtime-provider";

// Module-level so a remount (Strict Mode, layout re-entry) while the bootstrap
// is still pending joins the same request instead of firing a second
// /auth/refresh - the refresh token rotates, a duplicate call would log us out.
let bootstrapInFlight: Promise<void> | null = null;

const WELCOME_PATH = "/welcome";

// /auth/refresh (once) -> GET /users/me -> "authenticated". Only a failed
// refresh ends in "unauthenticated"; a failed /users/me falls back to the user
// the refresh response already carried.
function bootstrapSession(dispatch: AppDispatch): Promise<void> {
  bootstrapInFlight ??= (async () => {
    try {
      const refreshed = await dispatch(authApi.endpoints.refresh.initiate()).unwrap();
      dispatch(setAccessToken(refreshed.accessToken));
      try {
        const me = await dispatch(
          usersApi.endpoints.getMe.initiate(undefined, { forceRefetch: true })
        ).unwrap();
        // getMe may itself have triggered a (single-flight) re-refresh on a 401,
        // replacing the token in the store; prefer that one over our copy.
        const accessToken =
          dispatch((_d, getState) => getState().auth.accessToken) ?? refreshed.accessToken;
        dispatch(setCredentials({ ...refreshed, accessToken, user: me }));
      } catch {
        dispatch(setCredentials(refreshed));
      }
    } catch {
      dispatch(sessionCheckFailed());
    } finally {
      bootstrapInFlight = null;
    }
  })();
  return bootstrapInFlight;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const status = useAppSelector((s) => s.auth.status);
  const endReason = useAppSelector((s) => s.auth.endReason);

  useEffect(() => {
    if (status === "loading") void bootstrapSession(dispatch);
  }, [status, dispatch]);

  useEffect(() => {
    if (status !== "unauthenticated") return;
    // Preserve where the user was heading (locale-less path + query) unless
    // they signed out on purpose.
    if (endReason === "logout") {
      router.replace("/login");
      return;
    }
    const next = `${pathname}${window.location.search}`;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [status, endReason, pathname, router]);

  // An invited person must fill in their profile (/welcome) before using anything else; once done, /welcome
  // is not reachable any more. profileCompleted missing (older API) counts as done.
  const needsProfile = useAppSelector((s) => s.auth.user?.profileCompleted === false);
  const onWelcome = pathname === WELCOME_PATH;
  const wrongPlace = status === "authenticated" && needsProfile !== onWelcome;

  useEffect(() => {
    if (!wrongPlace) return;
    router.replace(needsProfile ? WELCOME_PATH : "/dashboard");
  }, [wrongPlace, needsProfile, router]);

  if (status !== "authenticated" || wrongPlace) {
    return <FullScreenLoading />;
  }

  return <RealtimeProvider>{children}</RealtimeProvider>;
}
