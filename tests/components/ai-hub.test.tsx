import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import type { User } from "@/types/api";
import enMessages from "@/messages/en.json";
import { AiContent } from "@/components/ai/ai-content";
import { AiQueryPanel, parseDataAnswer, toCsv } from "@/components/ai/ai-query-panel";
import { AiSmartReplyPanel } from "@/components/ai/ai-smart-reply-panel";
import { AiChatSummaryPanel, followUpSlot } from "@/components/ai/ai-chat-summary-panel";
import { AiForecastPanel, forecastChartData } from "@/components/ai/ai-forecast-panel";
import { mockApi } from "./utils";

// AI Hub: tool navigation, plan lock and the tools wired to the real endpoints.

const push = vi.fn();
let search = "";
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/ai",
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/ai",
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));
// recharts needs layout measurements jsdom does not have; the numbers/table are what we assert on.
vi.mock("recharts", () => {
  const Box = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return { ResponsiveContainer: Box, BarChart: Box, ComposedChart: Box, Bar: Box, YAxis: () => null, Area: () => null, Line: () => null, Cell: () => null, CartesianGrid: () => null, XAxis: () => null, Tooltip: () => null };
});

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockReset();
  search = "";
});

function renderHub(ui: React.ReactElement) {
  const store = makeStore();
  store.dispatch(
    setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User })
  );
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        {ui}
      </NextIntlClientProvider>
    </Provider>
  );
}

const permissions = {
  match: /^GET \/users\/me\/permissions$/,
  body: { userId: "me", roleId: "r", roleName: "Owner", permissionKeys: ["tasks.create", "calendar.create"], overrides: [] },
};

const chat = {
  id: "c1", channel: "Telegram", channelAccountId: "bot", contactId: "k1", isLinked: true, displayName: "Anna", username: null,
  avatarUrl: null, isVerified: false, lastMessagePreview: "How much is delivery?", lastMessageAt: "2026-11-10T10:00:00Z",
  lastMessageDirection: "Inbound", lastMessageStatus: "Received", lastInboundAt: null, unreadCount: 0, isArchived: false,
  assignedUserId: null, assignedUserName: null, windowExpiresAt: null, createdAt: "2026-11-10T10:00:00Z",
};
const conversations = { match: /^GET \/conversations\?/, body: { items: [chat], nextCursor: null, hasMore: false } };

describe("AI Hub", () => {
  it("shows the upgrade card when the plan has no AI", async () => {
    mockApi([{ match: /^GET \/company\/features$/, body: { ai_features: false } }]);
    renderHub(<AiContent />);
    expect(await screen.findByText(enMessages.pages.ai.upgradeRequired.title)).toBeInTheDocument();
  });

  it("opens the overview with every tool and usage numbers", async () => {
    mockApi([
      { match: /^GET \/company\/features$/, body: { ai_features: true } },
      { match: /^GET \/company\/ai-usage$/, body: { periodStart: "", periodEnd: "", totalRequests: 42, totalTokensUsed: 1200, estimatedCost: 0.5, byEndpoint: [] } },
      { match: /^GET \/ai\/assistant\/conversations\?/, body: [{ id: "a1", title: "Revenue question", updatedAt: "2026-11-12T10:00:00Z" }] },
      { match: /^GET \/ai\/query\/history\?/, body: [] },
    ]);
    renderHub(<AiContent />);
    expect(await screen.findByText("How can I help today, Me?")).toBeInTheDocument();
    expect(await screen.findByText("42")).toBeInTheDocument();
    expect(await screen.findByText("Revenue question")).toBeInTheDocument();
    expect(screen.getAllByText("Sales forecast").length).toBeGreaterThan(0);
  });

  it("ask your data: shows the answer, the headline and the table from the database", async () => {
    const answer = {
      report: "revenue_by_branch", metric: "revenue", period: "12m", grouping: "branch", headline: 15000, headlineLabel: "Total", unit: "TJS",
      series: [{ label: "Dushanbe", value: 10000 }, { label: "Khujand", value: 5000 }],
      columns: ["Branch", "Revenue, TJS"], rows: [["Dushanbe", "10 000"], ["Khujand", "5 000"]],
    };
    const { calls } = mockApi([
      { match: /^GET \/ai\/query\/history\?/, body: [] },
      { match: /^POST \/ai\/query$/, body: { queued: true, id: "q1" } },
      {
        match: /^GET \/ai\/query\/result\/q1$/,
        body: { id: "q1", question: "Revenue by branch", intent: "RevenueByBranch", resultType: "table", status: "Completed", resultRowsJson: JSON.stringify(answer), answer: "Dushanbe leads.", errorMessage: null },
      },
    ]);
    renderHub(<AiQueryPanel />);

    await userEvent.click(screen.getByRole("button", { name: "Revenue by month" }));

    expect(await screen.findByText("Dushanbe leads.")).toBeInTheDocument();
    expect(screen.getByText("Revenue")).toBeInTheDocument();
    expect(screen.getByText("Period: 12 mo")).toBeInTheDocument();
    expect(screen.getByText("Grouped by: branch")).toBeInTheDocument();
    expect(screen.getByText("15,000")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(screen.getByText("Khujand")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export CSV/ })).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ question: "Revenue by month" });
  });

  it("smart reply: sends the tone as an instruction and inserts the reply into the chat", async () => {
    const { calls } = mockApi([
      conversations,
      { match: /^POST \/ai\/suggest-reply$/, body: { conversationId: "c1", suggestions: ["Delivery is free.", "It costs 20 TJS.", "Let me check."] } },
    ]);
    renderHub(<AiSmartReplyPanel />);

    await userEvent.click(await screen.findByText("Anna"));
    await userEvent.click(screen.getByRole("button", { name: "Formal" }));
    await userEvent.click(screen.getByRole("button", { name: /Replies/ }));

    expect(await screen.findByText("Delivery is free.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ conversationId: "c1", instruction: "Formal business tone" });

    await userEvent.click(screen.getAllByRole("button", { name: /Insert into chat/ })[0]);
    expect(push).toHaveBeenCalledWith("/communications?c=c1&draft=Delivery+is+free.");
  });

  it("chat summary: shows sentiment and next steps and turns a step into a task", async () => {
    const { calls } = mockApi([
      permissions,
      conversations,
      {
        match: /^POST \/ai\/summarize-conversation$/,
        body: { conversationId: "c1", contactId: "k1", contactName: "Anna", channel: "Telegram", messageCount: 6, summary: "Anna wants a sofa.", sentiment: "Positive", tasks: ["Send the invoice"], followUpDate: "2026-11-19T00:00:00Z" },
      },
      { match: /^POST \/tasks$/, body: { id: "t1" } },
    ]);
    renderHub(<AiChatSummaryPanel />);

    expect(await screen.findByRole("option", { name: "Anna" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Summary$/ }));

    expect(await screen.findByText("Anna wants a sofa.")).toBeInTheDocument();
    expect(screen.getByText("Positive")).toBeInTheDocument();
    expect(screen.getByText("6 messages in the conversation")).toBeInTheDocument();

    await userEvent.click(await screen.findByRole("button", { name: /Create task/ }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /Create task/ })).toBeNull());
    expect(calls.find((c) => c.method === "POST" && c.url.pathname === "/tasks")?.body).toMatchObject({ title: "Send the invoice", contactId: "k1" });
  });

  it("chat summary: an empty chat explains there is nothing to summarize", async () => {
    mockApi([
      permissions,
      conversations,
      { match: /^POST \/ai\/summarize-conversation$/, status: 422, body: { statusCode: 422, message: { code: "nothing_to_summarize", message: "x" } } },
    ]);
    renderHub(<AiChatSummaryPanel />);
    expect(await screen.findByRole("option", { name: "Anna" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Summary$/ }));
    expect(await screen.findByText("This chat has no messages yet.")).toBeInTheDocument();
  });

  it("forecast: switching the period asks the backend for that period", async () => {
    const { calls } = mockApi([
      {
        match: /^POST \/ai\/forecast$/,
        body: ({ body }: { body: unknown }) => ({
          estimatedAmount: (body as { period: string }).period === "quarter" ? 90000 : 30000,
          currency: "TJS", confidencePercent: 70, period: "x", topExpectedPayments: [{ contactId: "k1", contactName: "Anna", amount: 5000 }],
          history: [{ label: "Oct", amount: 25000 }], low: 20000, high: 40000, changePercent: 20, periodKind: "month",
        }),
      },
    ]);
    renderHub(<AiForecastPanel />);

    expect(await screen.findByText(/\+20\.0% vs last period/)).toBeInTheDocument();
    expect(screen.getByText("30,000")).toBeInTheDocument();
    expect(screen.getByText("Anna")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Quarter" }));
    await waitFor(() => expect(calls.some((c) => (c.body as { period?: string })?.period === "quarter")).toBe(true));
  });
});

describe("AI Hub helpers", () => {
  it("parses only a well-formed data answer", () => {
    expect(parseDataAnswer(null)).toBeNull();
    expect(parseDataAnswer("not json")).toBeNull();
    expect(parseDataAnswer('{"series":[],"rows":[]}')).not.toBeNull();
  });

  it("quotes CSV cells that need it", () => {
    expect(toCsv(["Name", "Sum"], [["Acme, LLC", "1 000"], ['Say "hi"', "2"]])).toBe('Name,Sum\n"Acme, LLC",1 000\n"Say ""hi""",2');
  });

  it("joins the history line to the forecast point with its band", () => {
    const rows = forecastChartData(
      { estimatedAmount: 30, currency: "TJS", confidencePercent: 70, period: "x", topExpectedPayments: [], history: [{ label: "Sep", amount: 10 }, { label: "Oct", amount: 20 }], low: 25, high: 35 },
      "Next"
    );
    expect(rows).toEqual([
      { label: "Sep", actual: 10 },
      { label: "Oct", actual: 20, forecast: 20, band: [20, 20] },
      { label: "Next", forecast: 30, band: [25, 35] },
    ]);
  });

  it("puts the follow-up meeting at 10:00 local time for 30 minutes", () => {
    const { startAt, endAt } = followUpSlot("2026-11-19T00:00:00");
    expect(new Date(startAt).getHours()).toBe(10);
    expect(new Date(endAt).getTime() - new Date(startAt).getTime()).toBe(30 * 60_000);
  });
});
