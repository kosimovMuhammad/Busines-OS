import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import type { User, Workflow, WorkflowOverview } from "@/types/api";
import enMessages from "@/messages/en.json";
import { AutomationList } from "@/components/automation/automation-list";
import { WorkflowEditor } from "@/components/automation/workflow-editor";
import {
  TEMPLATES,
  cronFor,
  editorProblems,
  emptyEditor,
  nextRun,
  parseCron,
  toEditor,
  toRequest,
} from "@/components/automation/automation-model";
import { mockApi } from "./utils";

// Automation page: list with stats/filters wired to /workflows/overview, run history, templates,
// and the When/If/Then editor saving the real create/update body.

const push = vi.fn();
const replace = vi.fn();
let search = "";
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push, replace }),
  usePathname: () => "/automation",
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/automation",
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockReset();
  replace.mockReset();
  search = "";
});

function renderUi(ui: React.ReactElement) {
  const store = makeStore();
  store.dispatch(
    setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Farhod", email: "f@x.test", role: "Owner" } as User })
  );
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        {ui}
      </NextIntlClientProvider>
    </Provider>
  );
}

const users = { match: /^GET \/users$/, body: [{ id: "u1", name: "Nigina Saidova" }] };
const company = { match: /^GET \/company$/, body: { id: "c1", name: "Acme", timezone: "Asia/Dushanbe" } };

const overview: WorkflowOverview = {
  stats: { active: 2, total: 3, runs7d: 748, runsPrev7d: 630, successRate: 98.4, errors7d: 12, workflowsWithErrors: 1 },
  items: [
    {
      id: "w1", name: "Important client", description: "Notify about big deals", isActive: true, createdBy: "u1", createdByName: "Nigina Saidova",
      createdAt: "2026-11-05T10:00:00Z", updatedAt: "2026-11-14T10:00:00Z", triggerType: "RecordCreated", entityType: "Deal",
      cronExpression: null, nextRunAtUtc: null, conditionCount: 2, actionTypes: ["SendEmail", "AssignOwner"], runCount: 67, runs7d: 10, failed7d: 3,
      lastRunAt: new Date(Date.now() - 3600_000).toISOString(), lastStatus: "Failed",
    },
    {
      id: "w2", name: "Weekly plan", description: null, isActive: true, createdBy: "u1", createdByName: "Nigina Saidova",
      createdAt: "2026-11-05T10:00:00Z", updatedAt: "2026-11-14T10:00:00Z", triggerType: "TimeBased", entityType: "Deal",
      cronExpression: "0 9 * * 1", nextRunAtUtc: null, conditionCount: 0, actionTypes: ["CreateTask"], runCount: 32, runs7d: 1, failed7d: 0,
      lastRunAt: null, lastStatus: null,
    },
    {
      id: "w3", name: "Welcome", description: null, isActive: false, createdBy: "u1", createdByName: null,
      createdAt: "2026-11-05T10:00:00Z", updatedAt: "2026-11-14T10:00:00Z", triggerType: "RecordCreated", entityType: "Contact",
      cronExpression: null, nextRunAtUtc: null, conditionCount: 1, actionTypes: ["SendWhatsAppMessage", "SendEmail"], runCount: 0, runs7d: 0, failed7d: 0,
      lastRunAt: null, lastStatus: null,
    },
  ],
};

describe("automation list", () => {
  it("shows the headline numbers, chips and filters from the overview", async () => {
    mockApi([{ match: /^GET \/workflows\/overview$/, body: overview }]);
    renderUi(<AutomationList />);

    expect(await screen.findByText("Important client")).toBeInTheDocument();
    expect(screen.getByText("748")).toBeInTheDocument();
    expect(screen.getByText("98.4")).toBeInTheDocument();
    expect(screen.getByText("+18.7 %")).toBeInTheDocument();
    expect(screen.getByText("1 scenario needs attention")).toBeInTheDocument();
    expect(screen.getByText("2 conditions")).toBeInTheDocument();
    expect(screen.getByText("Email + Manager")).toBeInTheDocument();
    expect(screen.getByText("67 runs")).toBeInTheDocument();
    expect(screen.getAllByText("Has not run yet").length).toBe(2);

    await userEvent.click(screen.getByRole("tab", { name: /With errors/ }));
    expect(screen.queryByText("Weekly plan")).toBeNull();
    expect(screen.getByText("Important client")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /Off/ }));
    expect(screen.getByText("Welcome")).toBeInTheDocument();
    expect(screen.queryByText("Important client")).toBeNull();
  });

  it("toggles a workflow and opens its 7-day history filtered by errors", async () => {
    const { calls } = mockApi([
      { match: /^GET \/workflows\/overview$/, body: overview },
      { match: /^PATCH \/workflows\/w1\/toggle$/, body: {} },
      {
        match: /^GET \/workflows\/w1\/executions\?/,
        body: ({ url }: { url: URL }) => ({
          data:
            url.searchParams.get("status") === "Failed"
              ? [{ id: "e1", workflowId: "w1", triggeredBy: "System", status: "Failed", startedAt: new Date().toISOString(), completedAt: null, error: "No mailbox", entityType: "Deal" }]
              : [],
          page: 1, limit: 50, total: 0,
        }),
      },
    ]);
    renderUi(<AutomationList />);

    await userEvent.click(await screen.findByRole("switch", { name: /Important client/ }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && c.url.pathname === "/workflows/w1/toggle")).toBe(true));
    expect(push).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "67 runs" }));
    expect(await screen.findByText("No runs yet")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Errors" }));
    expect(await screen.findByText("No mailbox")).toBeInTheDocument();
    const historyCall = calls.filter((c) => c.url.pathname === "/workflows/w1/executions").pop()!;
    expect(historyCall.url.searchParams.get("days")).toBe("7");
  });

  it("falls back to the plain list on an API without /workflows/overview", async () => {
    mockApi([
      { match: /^GET \/workflows\/overview$/, status: 404, body: { statusCode: 404, message: "Workflow not found" } },
      { match: /^GET \/workflows$/, body: [{ id: "w9", name: "Old one", description: null, isActive: true, createdBy: "u1", createdAt: "2026-11-05T10:00:00Z", updatedAt: "2026-11-05T10:00:00Z" }] },
    ]);
    renderUi(<AutomationList />);
    expect(await screen.findByText("Old one")).toBeInTheDocument();
    expect(screen.queryByText("Could not load automations.")).toBeNull();
  });

  it("opens a template in the editor", async () => {
    mockApi([{ match: /^GET \/workflows\/overview$/, body: overview }]);
    renderUi(<AutomationList />);
    await userEvent.click(await screen.findByRole("button", { name: /^Templates$/ }));
    const card = (await screen.findByText("Payments without extra reminders")).closest("li")!;
    await userEvent.click(within(card).getByRole("button", { name: /Use template/ }));
    expect(push).toHaveBeenCalledWith("/automation/new?template=paymentReminder");
  });
});

describe("automation editor", () => {
  it("builds a new automation from a template and saves the real body", async () => {
    search = "template=paymentReminder";
    const { calls } = mockApi([users, company, { match: /^POST \/workflows$/, body: { id: "new1" } }]);
    renderUi(<WorkflowEditor />);

    expect(await screen.findByDisplayValue("Payments without extra reminders")).toBeInTheDocument();
    expect(screen.getAllByText("On schedule").length).toBeGreaterThan(0);
    expect(screen.getByText("Status equals Overdue")).toBeInTheDocument();
    expect(screen.getByText("Send WhatsApp")).toBeInTheDocument();
    expect(screen.getByText(/0 9 \* \* 1/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/automation/new1"));
    const body = calls.find((c) => c.method === "POST")!.body as ReturnType<typeof toRequest>;
    expect(body.trigger).toEqual({ type: "TimeBased", configJson: JSON.stringify({ entityType: "Invoice" }), cronExpression: "0 9 * * 1" });
    expect(body.conditionGroups![0].conditions).toEqual([
      { field: "Status", operator: "Equals", value: "Overdue" },
      { field: "Amount", operator: "GreaterThan", value: "0" },
    ]);
    expect(body.actions![0].type).toBe("SendWhatsAppMessage");
  });

  it("shows the AI helper only on a plan with AI", async () => {
    const features = (on: boolean) => ({ match: /^GET \/company\/features$/, body: { ai_features: on } });
    mockApi([users, company, features(false)]);
    const free = renderUi(<WorkflowEditor />);
    expect(await screen.findByRole("button", { name: /^Save$/ })).toBeInTheDocument();
    expect(screen.queryByText("AI helper")).toBeNull();
    free.unmount();
    vi.unstubAllGlobals();

    mockApi([users, company, features(true)]);
    renderUi(<WorkflowEditor />);
    expect(await screen.findByText("AI helper")).toBeInTheDocument();
  });

  it("blocks saving until required fields are filled", async () => {
    search = "template=newLead";
    const { calls } = mockApi([users, company]);
    renderUi(<WorkflowEditor />);
    await userEvent.click(await screen.findByRole("button", { name: /^Save$/ }));
    expect(await screen.findByText(/Pick a manager in/)).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("loads a saved automation, and the test run shows a dry result", async () => {
    const workflow: Workflow = {
      id: "w1", name: "Important client", description: null, isActive: true, createdBy: "u1", createdAt: "2026-11-05T10:00:00Z", updatedAt: "2026-11-14T10:00:00Z",
      trigger: { id: "t", type: "RecordCreated", configJson: '{"entityType":"Deal"}', cronExpression: null, nextRunAtUtc: null },
      conditionGroups: [{ id: "g", logicOperator: "And", conditions: [{ id: "c", field: "Value", operator: "GreaterThan", value: "10000" }], childGroups: [] }],
      actions: [{ id: "a", type: "CreateTask", configJson: '{"title":"Call","assignTo":"recordOwner"}', orderIndex: 0 }],
    };
    const { calls } = mockApi([
      users,
      company,
      { match: /^GET \/workflows\/w1$/, body: workflow },
      {
        match: /^POST \/workflows\/w1\/test$/,
        body: { entityType: "Deal", recordId: "d1", recordLabel: "Pharmacy chain", conditionsPassed: true, actions: [{ type: "CreateTask", summary: "Call", problem: null }] },
      },
    ]);
    renderUi(<WorkflowEditor workflowId="w1" />);

    expect(await screen.findByDisplayValue("Important client")).toBeInTheDocument();
    expect(screen.getByText("Amount greater than 10,000 TJS")).toBeInTheDocument();
    expect(screen.getByText("Call · The record's owner")).toBeInTheDocument();
    expect(screen.getByText("All changes saved")).toBeInTheDocument();
    expect(screen.getByText("Created by: Nigina Saidova")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Test run/ }));
    expect(await screen.findByText("Checked on “Pharmacy chain” (Deal)")).toBeInTheDocument();
    expect(screen.getByText("Conditions met — the actions would run")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "PUT")).toBe(false);
  });
});

describe("automation model", () => {
  it("round-trips schedules through cron", () => {
    expect(cronFor({ repeat: "weekly", time: "09:00", weekday: 1, monthDay: 1 })).toBe("0 9 * * 1");
    expect(cronFor({ repeat: "daily", time: "18:30", weekday: 1, monthDay: 1 })).toBe("30 18 * * *");
    expect(parseCron("0 9 15 * *")).toMatchObject({ repeat: "monthly", time: "09:00", monthDay: 15 });
    expect(parseCron("*/5 * * * *")).toMatchObject({ repeat: "weekly", time: "09:00" });
  });

  it("computes the next weekly run", () => {
    const from = new Date(2026, 10, 14, 12, 0); // Saturday
    const next = nextRun({ repeat: "weekly", time: "09:00", weekday: 1, monthDay: 1 }, from);
    expect([next.getDay(), next.getDate(), next.getHours()]).toEqual([1, 16, 9]);
  });

  it("every template turns into a valid request once required pickers are set", () => {
    for (const tpl of TEMPLATES) {
      const s = tpl.build((k) => k);
      s.actions = s.actions.map((a) => (a.type === "AssignOwner" ? { ...a, config: { userId: "u1" } } : a));
      expect(editorProblems(s)).toEqual([]);
      const back = toEditor(toRequest(s));
      expect(toRequest(back)).toEqual(toRequest(s));
    }
    expect(editorProblems(emptyEditor())).toContain("name");
  });
});
