/**
 * Plans for the public pricing section. Read from the API's anonymous `GET /plans`
 * (SubscriptionPlanDto) and revalidated hourly; if the API can't be reached at
 * build/revalidate time, the fallback below mirrors the seeded plans
 * (BUSINES OS BECKEND: Migrations/20260806210042_SeedSubscriptionPlans.cs).
 */
export type PlanFeature = { featureKey: string; limit: number | null; enabled: boolean };
export type Plan = {
  id: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  isActive: boolean;
  sortOrder: number;
  features: PlanFeature[];
};

const f = (featureKey: string, limit: number | null, enabled = true): PlanFeature => ({
  featureKey,
  limit,
  enabled,
});

export const fallbackPlans: Plan[] = [
  {
    id: "plan-free", name: "Free", description: null, priceMonthly: 0, priceYearly: 0, currency: "TJS", isActive: true, sortOrder: 0,
    features: [f("max_users", 2), f("max_contacts", 100), f("max_deals", 50), f("storage_mb", 100), f("automation_workflows", 1), f("whatsapp_integration", null, false), f("email_integration", null), f("ai_features", null, false), f("advanced_analytics", null, false), f("custom_branding", null, false), f("api_access", null, false)],
  },
  {
    id: "plan-starter", name: "Starter", description: null, priceMonthly: 250, priceYearly: 2500, currency: "TJS", isActive: true, sortOrder: 1,
    features: [f("max_users", 5), f("max_contacts", 1000), f("max_deals", null), f("storage_mb", 1000), f("automation_workflows", 3), f("whatsapp_integration", null), f("email_integration", null), f("ai_features", null, false), f("advanced_analytics", null, false), f("custom_branding", null, false), f("api_access", null, false)],
  },
  {
    id: "plan-pro", name: "Pro", description: null, priceMonthly: 650, priceYearly: 6500, currency: "TJS", isActive: true, sortOrder: 2,
    features: [f("max_users", 20), f("max_contacts", null), f("max_deals", null), f("storage_mb", 10000), f("automation_workflows", 15), f("whatsapp_integration", null), f("email_integration", null), f("ai_features", null), f("advanced_analytics", null), f("custom_branding", null, false), f("api_access", null, false)],
  },
  {
    id: "plan-enterprise", name: "Enterprise", description: null, priceMonthly: 1500, priceYearly: 15000, currency: "TJS", isActive: true, sortOrder: 3,
    features: [f("max_users", null), f("max_contacts", null), f("max_deals", null), f("storage_mb", null), f("automation_workflows", null), f("whatsapp_integration", null), f("email_integration", null), f("ai_features", null), f("advanced_analytics", null), f("custom_branding", null), f("api_access", null)],
  },
];

function isPlanList(data: unknown): data is Plan[] {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every(
      (p) =>
        p && typeof p.id === "string" && typeof p.priceMonthly === "number" && Array.isArray(p.features),
    )
  );
}

export async function getPlans(): Promise<Plan[]> {
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (!api) return fallbackPlans;
  try {
    const res = await fetch(`${api.replace(/\/$/, "")}/plans`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return fallbackPlans;
    const data: unknown = await res.json();
    if (!isPlanList(data)) return fallbackPlans;
    return data.filter((p) => p.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return fallbackPlans;
  }
}

export const featureLimit = (plan: Plan, key: string) => plan.features.find((x) => x.featureKey === key);
