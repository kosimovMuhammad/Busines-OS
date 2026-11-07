import type { User } from "@/types/api";

// Dev-only e2e accounts (@e2e.test) are hidden from every normal user list so they never show up as
// colleagues; set NEXT_PUBLIC_SHOW_E2E_USERS=true to see them (used by the e2e runs).
export const SHOW_E2E_USERS = process.env.NEXT_PUBLIC_SHOW_E2E_USERS === "true";

export const isE2eUser = (u: Pick<User, "email">) => /@e2e\.test$/i.test(u.email ?? "");

export function visibleUsers<T extends Pick<User, "email">>(users: T[], show = SHOW_E2E_USERS): T[] {
  return show ? users : users.filter((u) => !isE2eUser(u));
}
