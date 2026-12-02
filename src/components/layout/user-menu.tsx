"use client";

import { LogOut, User } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useLogoutMutation } from "@/lib/api/auth.api";
import { baseApi } from "@/lib/api/baseApi";
import { signOut } from "@/store/authSlice";
import { useRouter } from "@/i18n/navigation";

/** The account menu (profile, sign out). Pass children to use your own trigger, e.g. the sidebar user block. */
export function UserMenu({ children, className, title }: { children?: React.ReactNode; className?: string; title?: string } = {}) {
  const t = useTranslations("common");
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [logout] = useLogoutMutation();

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } finally {
      dispatch(signOut());
      dispatch(baseApi.util.resetApiState());
      router.push("/login");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        title={title}
        aria-label={t("account")}
        className={className ?? "flex size-9 items-center justify-center rounded-full bg-surface-elevated text-text-secondary transition-colors hover:text-text-primary"}
      >
        {children ?? <User className="size-[18px]" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={children ? "start" : "end"} side={children ? "top" : "bottom"} className="w-56">
        {user && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex flex-col">
                <span className="text-sm font-medium text-text-primary">{user.name}</span>
                <span className="text-xs text-text-tertiary">{user.email}</span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={() => router.push("/settings/profile")}>
          <User className="size-4" />
          {t("profile")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleLogout} className="text-danger">
          <LogOut className="size-4" />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
