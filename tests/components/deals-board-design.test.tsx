import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { dealCode, dealKpis, isOverdue } from "@/components/deals/deal-visuals";
import { DealsTable } from "@/components/deals/deals-table";
import { DealQuickSheet } from "@/components/deals/deal-quick-sheet";
import type { Deal, PipelineStage, User } from "@/types/api";
import { mockApi } from "./utils";

// The redesigned deals page: headline numbers, the table view and the deal panel.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/deals",
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

const stages: PipelineStage[] = [
  { id: "s1", pipelineId: "p1", name: "Lead", order: 0, defaultProbability: 10, color: "#888888", type: "Open", dealCount: 0 },
  { id: "s2", pipelineId: "p1", name: "Proposal", order: 1, defaultProbability: 50, color: "#8a5cf6", type: "Open", dealCount: 0 },
  { id: "s3", pipelineId: "p1", name: "Won", order: 2, defaultProbability: 100, color: "#22c55e", type: "Won", dealCount: 0 },
  { id: "s4", pipelineId: "p1", name: "Lost", order: 3, defaultProbability: 0, color: "#ef4444", type: "Lost", dealCount: 0 },
];

const deal = (id: string, over: Partial<Deal> = {}): Deal => ({
  id, companyId: "c1", contactId: "k1", title: `Deal ${id}`, value: 1000, currency: "TJS", stage: "Lead", probability: 50,
  expectedCloseDate: null, ownerId: "u1", createdAt: "2026-11-10T00:00:00Z", updatedAt: "2026-11-10T00:00:00Z",
  pipelineId: "p1", stageId: "s1", stageName: "Lead", stageType: "Open", stageColor: "#888888", rowVersion: "v1", ...over,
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

describe("headline numbers", () => {
  it("sums open and weighted value, this month's wins and compares with last month", () => {
    const now = new Date(2026, 10, 20);
    const k = dealKpis(
      [
        deal("a", { value: 1000, probability: 50, createdAt: "2026-11-05T00:00:00Z" }),
        deal("b", { value: 3000, probability: 20, stageId: "s2", createdAt: "2026-10-05T00:00:00Z" }),
        deal("c", { value: 500, stageId: "s3", stageType: "Won", updatedAt: "2026-11-12T00:00:00Z", createdAt: "2026-10-01T00:00:00Z" }),
        deal("d", { value: 9000, stageId: "s4", stageType: "Lost", createdAt: "2026-11-01T00:00:00Z" }),
      ],
      stages,
      now
    );
    expect(k.open.value).toBe(4000);
    expect(k.weighted.value).toBe(1100);
    expect(k.wonThisMonth.value).toBe(500);
    expect(k.wonThisMonth.trend).toBeNull(); // nothing won last month to compare with
    expect(k.count.value).toBe(4);
    expect(k.count.trend).toBe(0); // 2 created this month, 2 last month
    expect(k.open.series).toHaveLength(8);
  });

  it("codes and overdue dates", () => {
    expect(dealCode("29ba158b-8feb")).toBe("D-29BA");
    expect(isOverdue({ expectedCloseDate: "2020-01-01", stageType: "Open" })).toBe(true);
    expect(isOverdue({ expectedCloseDate: "2020-01-01", stageType: "Won" })).toBe(false);
  });
});

describe("table view", () => {
  it("lists deals with client, stage, amount and an overdue close date, and opens one", async () => {
    const open = vi.fn();
    const user = userEvent.setup();
    wrap(
      <DealsTable
        deals={[deal("29ba0000", { expectedCloseDate: "2020-01-01" })]}
        clientById={new Map([["k1", "Pamir Stroy"]])}
        ownerNameById={new Map([["u1", "Farrukh"]])}
        selected={new Set()}
        onSelectedChange={vi.fn()}
        onOpen={open}
      />
    );
    const row = screen.getByText("Deal 29ba0000").closest("tr")!;
    expect(within(row).getByText("D-29BA")).toBeInTheDocument();
    expect(within(row).getByText("Pamir Stroy")).toBeInTheDocument();
    expect(within(row).getByText("Farrukh")).toBeInTheDocument();
    expect(within(row).getByText("50%")).toBeInTheDocument();
    expect(within(row).getAllByRole("cell").at(-1)).toHaveClass("text-danger");
    await user.click(row);
    expect(open).toHaveBeenCalled();
  });
});

describe("deal panel", () => {
  it("moves the deal by clicking a stage and shows goods with totals and the tasks", async () => {
    const { calls } = mockApi([
      {
        match: /^GET \/deals\/d1\/products$/,
        body: {
          rows: [{ id: "r1", productId: null, name: "Main package", quantity: "1", unit: null, unitPrice: "1000", discountPercent: "5", taxPercent: "14", sortOrder: 0, gross: "1000", discount: "50", net: "950", tax: "133", total: "1083" }],
          totals: { gross: "1000", discount: "50", net: "950", tax: "133", total: "1083" },
          currency: "TJS",
        },
      },
      { match: /^GET \/tasks\?dealId=d1/, body: [{ id: "t1", title: "Send the offer", status: "Completed" }, { id: "t2", title: "Agree payment", status: "Todo" }] },
      { match: /^POST \/deals\/d1\/move$/, body: deal("d1", { stageId: "s2" }) },
      { match: /^PATCH \/tasks\/t2\/status$/, body: {} },
    ]);
    const user = userEvent.setup();
    wrap(
      <DealQuickSheet
        deal={deal("d1", { value: 214000 })}
        stages={stages}
        clientName="Khatlon Agro"
        contactName="Gulrukh"
        ownerName="Zarina"
        onClose={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onLost={vi.fn()}
      />
    );
    expect(await screen.findByText("Main package")).toBeInTheDocument();
    expect(screen.getByText("Total").nextElementSibling).toHaveTextContent(/1,083/);
    expect(screen.queryByRole("button", { name: "Lost" })).toBeNull(); // lost is not a step on the track

    await user.click(screen.getByRole("button", { name: "Proposal" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ stageId: "s2", rowVersion: "v1" });

    await user.click(screen.getByRole("tab", { name: "Tasks" }));
    expect(await screen.findByRole("checkbox", { name: "Send the offer" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("checkbox", { name: "Agree payment" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
  });
});
