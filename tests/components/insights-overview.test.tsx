import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { InsightsOverview } from "@/components/insights/insights-overview";
import type { User } from "@/types/api";
import { mockApi } from "./utils";

// The Analytics landing page: one tile per key number, each leading to its page and tab.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/insights",
}));
afterEach(() => vi.unstubAllGlobals());

function wrap() {
  const store = makeStore();
  store.dispatch(
    setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User })
  );
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        <InsightsOverview />
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("analytics overview", () => {
  it("summarises reports, client analytics and attendance with links to the details", async () => {
    mockApi([
      {
        match: /^GET \/reports\/sales/,
        body: { totalDeals: 9, wonCount: 3, wonValue: 42000, lostCount: 1, lostValue: 0, openCount: 5, openValue: 80000, winRatePercent: 75, averageDealValue: 14000, byStage: [] },
      },
      {
        match: /^GET \/reports\/revenue/,
        body: { totalRevenue: 51000, forecastedRevenue: 60000, byPeriod: [{ periodLabel: "1", revenue: 10 }], byStage: [], previousPeriodRevenue: 40000, percentChange: 27.5 },
      },
      {
        match: /^GET \/reports\/tasks/,
        body: { totalTasks: 10, completedCount: 8, overdueCount: 2, completionRatePercent: 80, byStatus: [], byPriority: [] },
      },
      { match: /^GET \/reports\/customers/, body: { totalContacts: 120, newContactsInRange: 14, topCustomers: [] } },
      {
        match: /^GET \/client-analytics\/abc\/clients/,
        body: { from: "", to: "", currency: "TJS", total: "100", classes: [{ class: "A", count: 4, revenue: "80", sharePercent: "80" }], rows: [] },
      },
      { match: /^GET \/client-analytics\/lost/, body: { minDays: 90, currency: "TJS", revenueAtRisk: "5000", rows: [] } },
      { match: /^GET \/attendance\/rating/, body: { from: "", to: "", currency: "TJS", rows: [] } },
      { match: /^GET \/attendance/, body: { from: "", to: "", people: [], days: [] } },
    ]);
    wrap();

    expect(await screen.findByText("+28%")).toBeInTheDocument();
    expect(screen.getByText("Task completion").closest("a")).toHaveAttribute("href", "/reports?tab=tasks");
    expect(await screen.findByText("80%")).toBeInTheDocument();
    expect(await screen.findByText("+14")).toBeInTheDocument();
    expect(await screen.findByText("4 in group A")).toBeInTheDocument();
    expect(screen.getByText("Lost clients").closest("a")).toHaveAttribute("href", "/client-analytics?tab=lost");
    expect(screen.getByText("Top seller").closest("a")).toHaveAttribute("href", "/attendance?tab=rating");
  });
});
