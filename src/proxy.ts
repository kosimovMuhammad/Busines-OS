import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

// Next.js 16 renamed the `middleware.ts` convention to `proxy.ts` (function
// name `proxy` instead of `middleware`); the request/response API is
// unchanged, so next-intl's middleware factory is used as-is.
//
// No auth guard here (despite TZ §4.8): the refresh_token cookie is set by the
// API origin (HttpOnly, scoped to the API's host) and is only sent on requests to
// the API, so request.cookies here cannot be relied on to see it. Route protection
// is client-side: SessionProvider runs POST /auth/refresh -> GET /users/me while
// auth status is "loading" and only redirects to /login?next=... on failure.
//
// Dev requires the API over HTTPS (https://localhost:7129) with
// COOKIE_SECURE=true and COOKIE_SAMESITE=None: the app runs on https://localhost:5173
// and Chrome treats an http:// API as cross-site, so a SameSite=Lax cookie from it
// is never sent on refresh.
const handleI18nRouting = createMiddleware(routing);

export function proxy(request: Parameters<typeof handleI18nRouting>[0]) {
  return handleI18nRouting(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
