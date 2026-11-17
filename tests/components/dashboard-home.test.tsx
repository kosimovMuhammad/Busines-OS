import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import type { DashboardHome as HomeData, User } from "@/types/api";
import enMessages from "@/messages/en.json";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { mockApi } from "./utils";

// Home dashboard: one GET /dashboard/home drives every widget; reminders, task ticks, branch filter, AI gating.

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/dashboard",
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard",
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockReset();
  toast.error.mockReset();
  toast.success.mockReset();
  localStorage.clear();
});

function renderUi() {
  const store = makeStore();
  store.dispatch(
    setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Farhod Rahimov", email: "f@x.test", role: "Owner" } as User })
  );
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        <DashboardHome />
      </NextIntlClientProvider>
    </Provider>
  );
}

const soon = new Date(Date.now() + 25 * 60_000).toISOString();
const soonEnd = new Date(Date.now() + 85 * 60_000).toISOString();

const home: HomeData = {
  currency: "TJS",
  timeZone: "Asia/Dushanbe",
  greeting: { meetingsToday: 1, overdueInvoices: 2, forecast: 412000 },
  kpis: [
    { key: "revenue", value: 345000, changePercent: 12.4, count: 11, trend: [1, 2, 3, 4, 5, 6, 7, 8] },
    { key: "received", value: 264800, changePercent: 8.2, count: 38, trend: [1, 2, 3, 4, 5, 6, 7, 8] },
    { key: "outstanding", value: 118400, changePercent: -3.1, count: 7, trend: [1, 2, 3, 4, 5, 6, 7, 8] },
    { key: "overdue", value: 18450, changePercent: 2.6, count: 2, trend: [8, 7, 6, 5, 4, 3, 2, 1] },
  ],
  revenue: {
    total: 2000000,
    changePercent: 12.4,
    months: Array.from({ length: 12 }, (_, i) => ({ period: `2026-${String(i + 1).padStart(2, "0")}`, revenue: 100000 + i * 1000, paid: 90000 })),
  },
  forecast: { amount: 412000, growthPercent: 18, confidencePercent: 78, dealsCount: 14, finalStageDeals: 2, repeatClients: 3, topClient: "Somon Trade" },
  funnel: {
    openValue: 236800,
    conversionPercent: 41,
    stages: [
      { stage: "Lead", value: 48200, count: 14, topDeals: [] },
      { stage: "Qualified", value: 61500, count: 9, topDeals: [] },
      { stage: "Proposal", value: 74800, count: 7, topDeals: [] },
      { stage: "Negotiation", value: 52300, count: 4, topDeals: [] },
      { stage: "Won", value: 96400, count: 11, topDeals: [{ id: "d1", title: "Supply", client: "Somon Trade", value: 62400 }] },
      { stage: "Lost", value: 31200, count: 6, topDeals: [] },
    ],
  },
  branches: [
    { id: "b1", name: "Dushanbe", revenue: 102000, target: 100000, percent: 102 },
    { id: "b2", name: "Bokhtar", revenue: 67000, target: 100000, percent: 67 },
  ],
  meetings: [
    {
      id: "m1", title: "Material delivery", startAt: soon, endAt: soonEnd, client: "Varzob Stroy", contactName: "Jamshed Karimov",
      ownerName: "Jamshed Karimov", location: "https://meet.example/abc", description: null, dealId: null, branchName: "Khujand", status: "Scheduled",
    },
  ],
  tasks: {
    total: 36,
    byStatus: { Todo: 16, InProgress: 10, Completed: 10 },
    byPriority: { Low: 3, Medium: 10, High: 8, Urgent: 5 },
    overdue: 4,
    myToday: [{ id: "t1", title: "Send the proposal", dueDate: new Date(Date.now() - 3600_000).toISOString(), priority: "Urgent", overdue: true }],
  },
  finance: {
    paid: 264800,
    outstanding: 118400,
    overdue: 18450,
    overdueInvoices: [
      { id: "i1", number: "1184", client: "Somon Trade", amount: 9800, daysOverdue: 5, lastRemindedAt: null },
      { id: "i2", number: "1179", client: "Varzob Stroy", amount: 5100, daysOverdue: 3, lastRemindedAt: null },
    ],
  },
  activity: [
    { kind: "payment", group: "money", title: "1180", subtitle: "Somon Trade", amount: 4200, channel: null, entityId: "i9", at: new Date(Date.now() - 5 * 60_000).toISOString() },
    { kind: "deal", group: "deals", title: "Warehouse", subtitle: "Varzob Stroy", amount: 38200, channel: null, entityId: "d2", at: new Date(Date.now() - 18 * 60_000).toISOString() },
  ],
  footer: { contacts: 1248, openTasks: 36, timeTodaySec: 5 * 3600 + 40 * 60 },
};

const base = [
  { match: /^GET \/company\/features$/, body: { ai_features: true } },
  { match: /^GET \/branches$/, body: [{ id: "b1", name: "Dushanbe" }, { id: "b2", name: "Bokhtar" }] },
  { match: /^GET \/conversations\/unread-counts$/, body: { total: 9, totalConversations: 4, channels: [{ channel: "Whatsapp", unreadCount: 5, unreadConversations: 2 }] } },
  { match: /^GET \/company$/, body: { id: "c1", name: "Somon Trade", timezone: "Asia/Dushanbe" } },
];

describe("dashboard home", () => {
  it("draws every widget from /dashboard/home", async () => {
    mockApi([...base, { match: /^GET \/dashboard\/home$/, body: home }]);
    renderUi();

    // the greeting shows before the data arrives, so wait for the data-driven line
    expect(await screen.findByText(/Today: 1 meeting, 2 invoices overdue/)).toBeInTheDocument();
    expect(screen.getByText(/, Farhod/)).toBeInTheDocument();
    expect(screen.getAllByText("345,000 TJS").length).toBeGreaterThan(0);
    expect(screen.getByText("▲ 12.4%")).toBeInTheDocument();
    expect(screen.getByText("38 paid invoices")).toBeInTheDocument();
    expect(screen.getByText("Expected growth of 18%. 2 deals in the final stage and regular payments from “Somon Trade”.")).toBeInTheDocument();
    expect(screen.getByText("14 deals · 3 repeat clients")).toBeInTheDocument();
    expect(screen.getByText("41")).toBeInTheDocument();
    expect(screen.getByText("Bokhtar is behind plan · 67%")).toBeInTheDocument();
    expect(screen.getByText("Material delivery")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Join/ })).toHaveAttribute("href", "https://meet.example/abc");
    expect(screen.getByText("36", { selector: "text" })).toBeInTheDocument();
    expect(screen.getByText("5 days overdue")).toBeInTheDocument();
    expect(screen.getByText("Invoice paid")).toBeInTheDocument();
    expect(screen.getByText("5 h 40 min")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ask AI/ })).toHaveAttribute("href", "/ai");
  });

  it("sends a reminder, ticks a task and filters by branch", async () => {
    const { calls } = mockApi([
      ...base,
      { match: /^GET \/dashboard\/home/, body: home },
      { match: /^POST \/invoices\/i1\/remind$/, body: { channel: "whatsapp", remindedAt: new Date().toISOString() } },
      { match: /^PATCH \/tasks\/t1\/status$/, body: { id: "t1" } },
    ]);
    renderUi();

    const row = (await screen.findByText("Somon Trade", { selector: "a" })).closest("li")!;
    await userEvent.click(within(row).getByRole("button", { name: /Remind/ }));
    expect(await within(row).findByText("Reminded")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Reminder sent (WhatsApp)");

    await userEvent.click(screen.getByRole("button", { name: "Mark “Send the proposal” as done" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && c.url.pathname === "/tasks/t1/status")).toBe(true));
    expect(calls.find((c) => c.url.pathname === "/tasks/t1/status")!.body).toEqual({ status: "Completed" });

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Branch" }), "b2");
    await waitFor(() => expect(calls.some((c) => c.url.pathname === "/dashboard/home" && c.url.searchParams.get("branchId") === "b2")).toBe(true));
  });

  it("explains a reminder that could not be sent", async () => {
    mockApi([
      ...base,
      { match: /^GET \/dashboard\/home$/, body: home },
      { match: /^POST \/invoices\/i2\/remind$/, status: 422, body: { message: { code: "no_reminder_channel" } } },
    ]);
    renderUi();
    const row = (await screen.findByText("Varzob Stroy", { selector: "a" })).closest("li")!;
    await userEvent.click(within(row).getByRole("button", { name: /Remind/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Couldn't remind")));
    expect(within(row).queryByText("Reminded")).toBeNull();
  });

  it("hides every AI entry point on a plan without AI", async () => {
    mockApi([
      { match: /^GET \/company\/features$/, body: { ai_features: false } },
      ...base.slice(1),
      { match: /^GET \/dashboard\/home$/, body: home },
    ]);
    renderUi();
    expect(await screen.findByText("Open deals and invoices due")).toBeInTheDocument();
    expect(screen.queryByText("Ask AI")).toBeNull();
    expect(screen.queryByText("More in AI")).toBeNull();
    expect(screen.queryByText(/Business AI/)).toBeNull();
  });

  it("hides a widget from its menu and remembers it", async () => {
    mockApi([...base, { match: /^GET \/dashboard\/home$/, body: home }]);
    const { unmount } = renderUi();
    const finance = (await screen.findByRole("heading", { name: "Finance" })).closest("section")!;
    await userEvent.click(within(finance).getByRole("button", { name: "Actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /Hide/ }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Finance" })).toBeNull());
    expect(JSON.parse(localStorage.getItem("dashboard.hiddenWidgets")!)).toEqual(["finance"]);
    unmount();

    renderUi();
    expect(await screen.findByRole("heading", { name: /^Tasks/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Finance" })).toBeNull();
  });

  it("asks to restart an out-of-date API", async () => {
    mockApi([...base, { match: /^GET \/dashboard\/home$/, status: 404, body: { message: "Not found" } }]);
    renderUi();
    expect(await screen.findByText(/The API server is out of date/)).toBeInTheDocument();
  });
});
