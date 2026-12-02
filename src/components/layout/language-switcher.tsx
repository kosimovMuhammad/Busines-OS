"use client";

import { Check, ChevronDown } from "lucide-react";
import { useLocale } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

const LOCALE_LABELS: Record<AppLocale, string> = {
  ru: "Русский",
  tj: "Тоҷикӣ",
  en: "English",
};

export function LanguageSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-[12px] font-medium text-text-secondary transition-colors hover:bg-fill hover:text-text-primary">
        {locale.toUpperCase()}
        <ChevronDown className="ml-0.5 size-3 text-text-tertiary" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {routing.locales.map((l) => (
          <DropdownMenuItem
            key={l}
            // keep the query (e.g. /register?email= on the verify step) when the language changes
            onClick={() =>
              router.replace({ pathname, query: Object.fromEntries(new URLSearchParams(window.location.search)) }, { locale: l })
            }
            className="justify-between"
          >
            {LOCALE_LABELS[l]}
            {l === locale && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
