import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { ClientAnalyticsContent, periodOf } from "@/components/client-analytics/client-analytics-content";
import type { User } from "@/types/api";
import { mockApi } from "./utils";

// ABC analysis and lost clients, with the follow-up actions.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/client-analytics",
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
afterEach(() => vi.unstubAllGlobals());

function wrap() {
  const store = makeStore();
  store.dispatch(setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User }));
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        <ClientAnalyticsContent />
      </NextIntlClientProvider>
    </Provider>
  );
}

const row = (rank: number, name: string, cls: string, revenue: string, kind = "contact", id = `k${rank}`) => ({
  rank, kind, id, name, revenue, sharePercent: "10", cumulativePercent: "50", class: cls, purchases: 2, quantity: null, lastPurchaseAt: "2026-11-10T00:00:00Z",
});
const abc = {
  from: "2025-11-21", to: "2026-11-20", currency: "TJS", total: "10000",
  classes: [
    { class: "A", count: 2, revenue: "9000", sharePercent: "90" },
    { class: "B", count: 1, revenue: "600", sharePercent: "6" },
    { class: "C", count: 1, revenue: "400", sharePercent: "4" },
  ],
  rows: [row(1, "Pamir Stroy", "A", "7000", "company", "cc1"), row(2, "Abror", "A", "2000"), row(3, "Sino", "B", "600"), row(4, "Zarina", "C", "400")],
};
const lost = {
  minDays: 90, currency: "TJS", revenueAtRisk: "10350",
  rows: [
    { kind: "company", id: "cc9", name: "Gone LLC", contactId: "k9", contactName: "Gone", phone: "+992900000009", ownerId: "u1", ownerName: "Farrukh",
      lastPurchaseAt: "2026-07-23T00:00:00Z", daysSince: 120, purchases: 2, lifetimeRevenue: "10000", averageIntervalDays: 80, status: "lost", hasOpenTask: false },
    { kind: "contact", id: "k8", name: "Regular", contactId: "k8", contactName: "Regular", phone: null, ownerId: null, ownerName: null,
      lastPurchaseAt: "2026-10-06T00:00:00Z", daysSince: 45, purchases: 3, lifetimeRevenue: "300", averageIntervalDays: 10, status: "sleeping", hasOpenTask: true },
  ],
};

describe("periodOf", () => {
  it("counts months back from today, or the calendar year", () => {
    const today = new Date(2026, 10, 20);
    expect(periodOf("12", today)).toEqual({ from: "2025-11-21", to: "2026-11-20" });
    expect(periodOf("3", today)).toEqual({ from: "2026-08-21", to: "2026-11-20" });
    expect(periodOf("year", today)).toEqual({ from: "2026-01-01", to: "2026-11-20" });
  });
});

describe("client analytics", () => {
  it("shows the ABC classes and filters the table by class", async () => {
    mockApi([
      { match: /^GET \/client-analytics\/abc\/clients/, body: abc },
      { match: /^GET \/client-analytics\/abc\/products/, body: { ...abc, rows: [], classes: [] } },
    ]);
    const user = userEvent.setup();
    wrap();
    expect(await screen.findByRole("link", { name: "Pamir Stroy" })).toHaveAttribute("href", "/companies/cc1");
    expect(screen.getByRole("link", { name: "Abror" })).toHaveAttribute("href", "/contacts/k2");
    expect(screen.getByText("2 clients · 90%")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^C/ }));
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(2); // header + Zarina
    expect(within(table).getByText("Zarina")).toBeInTheDocument();
  });

  it("lists lost clients and creates call-back tasks for the picked ones", async () => {
    const { calls } = mockApi([
      { match: /^GET \/client-analytics\/abc/, body: abc },
      { match: /^GET \/client-analytics\/lost\?minDays=90$/, body: lost },
      { match: /^POST \/client-analytics\/follow-up-tasks$/, body: { created: 1, skipped: 0 } },
    ]);
    const user = userEvent.setup();
    wrap();
    await user.click(await screen.findByRole("tab", { name: "Lost clients" }));
    expect(await screen.findByText(/2 clients stopped buying/)).toBeInTheDocument();
    expect(screen.getByText("every ~80 days")).toBeInTheDocument();
    expect(screen.getByText("sleeping")).toBeInTheDocument();
    expect(screen.getByText("has a task")).toBeInTheDocument();

    await user.click(screen.getByLabelText("Select Gone LLC"));
    await user.click(screen.getByRole("button", { name: /Call-back tasks/ }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ contactIds: ["k9"], title: "Contact the client: why did they stop buying?", dueInDays: 1 });
    expect(toast.success).toHaveBeenCalledWith("1 task created");
  });

  it("starts a campaign to exactly the picked clients", async () => {
    const { calls } = mockApi([
      { match: /^GET \/client-analytics\/abc/, body: abc },
      { match: /^GET \/client-analytics\/lost/, body: lost },
      { match: /^GET \/users$/, body: [] },
      { match: /^GET \/branches$/, body: [] },
      { match: /^GET \/client-companies/, body: { data: [], page: 1, limit: 100, total: 0 } },
      { match: /^POST \/campaigns\/preview$/, body: { matched: 2, reachable: 2, unreachable: 0, sample: ["Gone"], channelProblem: null } },
    ]);
    const user = userEvent.setup();
    wrap();
    await user.click(await screen.findByRole("tab", { name: "Lost clients" }));
    await user.click(await screen.findByLabelText("Select all"));
    await user.click(screen.getByRole("button", { name: /Campaign/ }));
    expect(await screen.findByText("Only the selected clients: 2")).toBeInTheDocument();
    expect(screen.queryByLabelText("Tags")).toBeNull();
    await waitFor(() => expect(calls.some((c) => c.url.pathname === "/campaigns/preview")).toBe(true));
    const preview = calls.find((c) => c.url.pathname === "/campaigns/preview")!.body as { audience: { contactIds: string[] } };
    expect(preview.audience.contactIds).toEqual(["k9", "k8"]);
  });
});
