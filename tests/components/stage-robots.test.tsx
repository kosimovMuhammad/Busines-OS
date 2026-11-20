import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { StageRobotsSheet } from "@/components/deals/robots/stage-robots-sheet";
import { kindsFor, robotConfig, robotRequest, validate } from "@/components/deals/robots/robot-model";
import type { Pipeline, StageRobot, User } from "@/types/api";
import { mockApi } from "./utils";

// Stage robots: what runs when a deal enters a stage, shown per stage and added from the deals board.

const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
afterEach(() => vi.unstubAllGlobals());

const stage = (id: string, name: string, order: number, type: "Open" | "Won" | "Lost" = "Open") => ({
  id, pipelineId: "p1", name, order, defaultProbability: 10, color: "#888", type, dealCount: 0,
});
const pipeline: Pipeline = {
  id: "p1", name: "Sales", isDefault: true, order: 0,
  stages: [stage("s1", "New", 0), stage("s2", "Proposal", 1), stage("s3", "Won", 2, "Won")],
};
const users = { match: /^GET \/users$/, body: [{ id: "u1", name: "Farrukh" }] };

const callRobot: StageRobot = {
  id: "w1", stageId: "s2", name: "Proposal → Task", isActive: true,
  actions: [{ id: "a1", type: "CreateTask", configJson: JSON.stringify({ title: "Call back", dueInDays: "2", dueTime: "11:00", assignTo: "u1" }), orderIndex: 0 }],
  createdAt: "2026-11-01T00:00:00Z", runsLast30Days: 3, lastRunAt: "2026-11-19T08:00:00Z", lastRunStatus: "Failed",
};

function wrap() {
  const store = makeStore();
  store.dispatch(setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User }));
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        <StageRobotsSheet open onOpenChange={() => {}} pipeline={pipeline} stages={pipeline.stages} />
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("robot model", () => {
  it("builds a workflow that runs when a deal enters the stage", () => {
    const req = robotRequest("s2", "task", { title: " Call ", dueInDays: "", dueTime: "10:00", assignTo: "recordOwner" }, "Proposal → Task");
    expect(req.trigger).toEqual({ type: "RecordStatusChanged", configJson: JSON.stringify({ entityType: "Deal", field: "StageId", toStatus: "s2" }) });
    expect(req.actions?.[0].type).toBe("CreateTask");
    // No days: no deadline, so the time is dropped too.
    expect(JSON.parse(req.actions![0].configJson!)).toEqual({ title: "Call", assignTo: "recordOwner" });
  });

  it("checks the form and offers repeat sales on closed stages only", () => {
    expect(validate("task", { title: "" })).toBe("needTitle");
    expect(validate("task", { title: "x", dueInDays: "400" })).toBe("badDays");
    expect(validate("repeat", { followUpInDays: "30" })).toBeNull();
    expect(validate("owner", { userId: "" })).toBe("needUser");
    expect(robotConfig("repeat", { title: "{{deal.title}}", followUpInDays: "30", copyProducts: "false", junk: "x" })).toEqual({
      title: "{{deal.title}}", followUpInDays: "30", copyProducts: "false",
    });
    expect(kindsFor({ type: "Open" })).not.toContain("repeat");
    expect(kindsFor({ type: "Won" })).toContain("repeat");
  });
});

describe("stage robots sheet", () => {
  it("shows each stage's robots with what they do and how the last run went", async () => {
    mockApi([users, { match: /^GET \/workflows\/stage-robots\?pipelineId=p1$/, body: [callRobot] }]);
    wrap();
    const proposal = await screen.findByRole("region", { name: "Proposal" });
    expect(await within(proposal).findByText("Task for the owner")).toBeInTheDocument();
    expect(within(proposal).getByText("«Call back»")).toBeInTheDocument();
    expect(await within(proposal).findByText("in 2 days, 11:00 · Farrukh")).toBeInTheDocument();
    expect(within(proposal).getByText(/Last 30 days: 3 runs .* · failed/)).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "New" })).queryByText("Task for the owner")).toBeNull();
  });

  it("adds a task robot to a stage", async () => {
    const { calls } = mockApi([
      users,
      { match: /^GET \/workflows\/stage-robots/, body: [] },
      { match: /^POST \/workflows$/, body: { id: "w2" } },
    ]);
    const user = userEvent.setup();
    wrap();
    const fresh = await screen.findByRole("region", { name: "New" });
    await user.click(within(fresh).getByRole("button", { name: /Add robot/ }));
    const dialog = await screen.findByRole("dialog", { name: "New robot" });
    expect(within(dialog).queryByText("Repeat sale")).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: /Task for the owner/ }));
    await user.click(within(dialog).getByRole("button", { name: "Add" }));

    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    const body = calls.find((c) => c.method === "POST")!.body as { name: string; trigger: { configJson: string }; actions: { type: string; configJson: string }[] };
    expect(body.name).toBe("New → Task for the owner");
    expect(JSON.parse(body.trigger.configJson).toStatus).toBe("s1");
    expect(body.actions[0].type).toBe("CreateTask");
    expect(JSON.parse(body.actions[0].configJson)).toMatchObject({ title: "Contact the client", dueInDays: "1", dueTime: "10:00", assignTo: "recordOwner" });
    expect(toast.success).toHaveBeenCalledWith("Robot added");
  });

  it("offers a repeat sale on the won stage", async () => {
    mockApi([users, { match: /^GET \/workflows\/stage-robots/, body: [] }]);
    const user = userEvent.setup();
    wrap();
    const won = await screen.findByRole("region", { name: "Won" });
    await user.click(within(won).getByRole("button", { name: /Add robot/ }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /Repeat sale/ }));
    expect(within(dialog).getByLabelText("Contact in, days")).toHaveValue("30");
    expect(within(dialog).getByText("Copy the goods and amount")).toBeInTheDocument();
  });
});
