import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { WorkDayWidget } from "@/components/attendance/work-day-widget";
import { AttendanceContent, monthRange } from "@/components/attendance/attendance-content";
import type { MyWorkDay, User, WorkDay } from "@/types/api";
import { mockApi } from "./utils";

// Attendance: check-in from the top bar, the team's month, and the sales leaderboard.

const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
afterEach(() => {
  vi.unstubAllGlobals();
  Object.values(toast).forEach((f) => f.mockReset());
});

function wrap(ui: React.ReactNode) {
  const store = makeStore();
  store.dispatch(setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User }));
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        {ui}
      </NextIntlClientProvider>
    </Provider>
  );
}

const schedule = { workStart: "09:00", workEnd: "18:00", workDays: [1, 2, 3, 4, 5], lateGraceMinutes: 10, timezone: "Asia/Dushanbe" };
const day = (over: Partial<WorkDay> = {}): WorkDay => ({
  id: "w1", userId: "me", userName: "Me", branchId: null, date: "2026-11-16",
  startedAt: "2026-11-16T04:25:00Z", endedAt: null, pausedAt: null, breakMinutes: 0, workedMinutes: 245,
  lateMinutes: 25, autoClosed: false, status: "working", startLatitude: 38.56, startLongitude: 68.78, startAccuracy: 20, report: null,
  ...over,
});
const me = (today: WorkDay | null): MyWorkDay => ({ today, schedule, isWorkday: true });

describe("work day widget", () => {
  it("starts the day in one click and warns when late", async () => {
    const { calls } = mockApi([
      { match: /^GET \/attendance\/me$/, body: me(null) },
      { match: /^POST \/attendance\/start$/, body: me(day()) },
    ]);
    const user = userEvent.setup();
    wrap(<WorkDayWidget />);
    await user.click(await screen.findByRole("button", { name: /Start day/ }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(toast.warning).toHaveBeenCalledWith("Working day started. 25 min late.");
  });

  it("shows the worked time and finishes the day with a report", async () => {
    const { calls } = mockApi([
      { match: /^GET \/attendance\/me$/, body: me(day()) },
      { match: /^POST \/attendance\/end$/, body: me(day({ status: "finished", endedAt: "2026-11-16T13:00:00Z" })) },
    ]);
    const user = userEvent.setup();
    wrap(<WorkDayWidget />);
    await user.click(await screen.findByRole("button", { name: "Working day: Working" }));
    expect(screen.getByText("25 min late")).toBeInTheDocument();
    expect(screen.getAllByText("4:05").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /Finish day/ }));
    await user.type(screen.getByLabelText("Day report"), "Called 12 clients");
    await user.click(screen.getByRole("button", { name: "Finish" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ report: "Called 12 clients" });
    expect(toast.success).toHaveBeenCalledWith("Working day finished");
  });
});

describe("attendance page", () => {
  const summary = (id: string, name: string, over: object = {}) => ({
    userId: id, userName: name, avatarUrl: null, daysWorked: 2, expectedDays: 3, missedDays: 1, workedMinutes: 900,
    lateDays: 1, lateMinutes: 30, averageStart: "09:15", autoClosedDays: 1, workingNow: true, ...over,
  });

  it("lists the team for the month and opens a person's days", async () => {
    const { calls } = mockApi([
      { match: /^GET \/attendance\/schedule$/, body: schedule },
      {
        match: /^GET \/attendance\?/,
        body: {
          from: "2026-11-01", to: "2026-11-30",
          people: [summary("u1", "Farrukh"), summary("u2", "Nigina", { missedDays: 0, lateDays: 0, lateMinutes: 0, autoClosedDays: 0, workingNow: false })],
          days: [day({ userId: "u1", userName: "Farrukh", status: "finished", endedAt: "2026-11-16T13:00:00Z", autoClosed: true, report: "Done" })],
        },
      },
    ]);
    const user = userEvent.setup();
    wrap(<AttendanceContent />);
    expect(await screen.findByText("Schedule: 09:00–18:00, Mon, Tue, Wed, Thu, Fri")).toBeInTheDocument();
    // "My day" opens first (design H39a); the team is the next tab
    await user.click(screen.getByRole("tab", { name: "Team" }));
    const row = (await screen.findByText("Farrukh")).closest("tr")!;
    expect(within(row).getByText("2 of 3")).toBeInTheDocument();
    expect(within(row).getByText("1 day · 30 min")).toBeInTheDocument();
    await user.click(row);
    expect(screen.getByText("25 min late")).toBeInTheDocument();
    expect(screen.getByText("closed automatically")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /location/ })).toHaveAttribute("href", expect.stringContaining("mlat=38.56"));
    expect(screen.getByText("«Done»")).toBeInTheDocument();
    const q = calls.find((c) => c.url.pathname === "/attendance")!.url.searchParams;
    const { from, to } = monthRange(0);
    expect([q.get("from"), q.get("to")]).toEqual([from, to]);
  });

  it("ranks managers by what they won", async () => {
    const row = (rank: number, id: string, name: string, wonValue: string, over: object = {}) => ({
      rank, userId: id, userName: name, avatarUrl: null, role: "Sales", wonCount: 2, wonValue, lostCount: 1, newDeals: 3,
      conversionPercent: 67, averageDeal: "750", tasksDone: 4, tasksOverdue: 0, messagesSent: 12, workedMinutes: 600, lateDays: 0, ...over,
    });
    mockApi([
      { match: /^GET \/attendance\/schedule$/, body: schedule },
      { match: /^GET \/attendance\?/, body: { from: "", to: "", people: [], days: [] } },
      {
        match: /^GET \/attendance\/rating/,
        body: { from: "2026-11-01", to: "2026-11-30", currency: "TJS", rows: [row(1, "u2", "Nigina", "4000"), row(2, "u1", "Farrukh", "1500", { tasksOverdue: 2 }), row(3, "u3", "Owner", "0", { wonCount: 0, conversionPercent: null })] },
      },
    ]);
    const user = userEvent.setup();
    wrap(<AttendanceContent />);
    await user.click(await screen.findByRole("tab", { name: "Rating" }));
    const table = await screen.findByRole("table");
    const names = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[1].textContent);
    expect(names).toEqual(["NNigina", "FFarrukh", "OOwner"]);
    expect(within(table).getByText(/2 overdue/)).toBeInTheDocument();
    // Podium: only people who won something.
    expect(screen.getAllByText(/2 deals/).length).toBe(2);
  });
});

describe("monthRange", () => {
  it("gives the first and last day of a month", () => {
    expect(monthRange(0, new Date(2026, 1, 10))).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange(-1, new Date(2026, 0, 15))).toMatchObject({ from: "2025-12-01", to: "2025-12-31" });
  });
});
