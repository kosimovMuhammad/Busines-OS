import { useTranslations } from "next-intl";

/** Small Nexus OS lockup above stand-alone cards (onboarding): ink square + name. */
export function AuthBrand() {
  const t = useTranslations("brand");
  const name = t("name").replace(/\s+/g, "");
  return (
    <div data-auth-brand className="mb-5 flex items-center justify-center gap-2">
      <span className="flex size-6 items-center justify-center rounded-[6px] bg-text-primary text-[12px] font-bold text-background">
        {name.charAt(0)}
      </span>
      <span className="text-[13px] font-semibold text-text-primary">{name}</span>
    </div>
  );
}
