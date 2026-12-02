import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { mockApi } from "./utils";
import { DealDetailContent } from "@/components/deals/detail/deal-detail-content";
import type { User } from "@/types/api";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/deals/d1",
}));

afterEach(() => vi.unstubAllGlobals());

const stages = [
  { id: "s1", pipelineId: "p1", name: "Lead", order: 0, defaultProbability: 10, color: "#94a3b8", type: "Open", dealCount: 1 },
  { id: "s2", pipelineId: "p1", name: "Negotiation", order: 1, defaultProbability: 75, color: "#f59e0b", type: "Open", dealCount: 0 },
  { id: "s3", pipelineId: "p1", name: "Lost", order: 2, defaultProbability: 0, color: "#ef4444", type: "Lost", dealCount: 0 },
];

const deal = {
  id: "d1",
  companyId: "c1",
  contactId: "k1",
  contactName: "Anna Petrova",
  title: "Website redesign",
  value: "12000",
  currency: "TJS",
  stage: "Lead",
  probability: 10,
  expectedCloseDate: "2026-12-01T00:00:00Z",
  ownerId: "u1",
  ownerName: "Sam Seller",
  createdAt: "2026-11-01T10:00:00Z",
  updatedAt: "2026-11-01T10:00:00Z",
  pipelineId: "p1",
  stageId: "s1",
  stageName: "Lead",
  stageType: "Open",
  stageColor: "#94a3b8",
  lostReason: null,
  rowVersion: "v1",
  tasks: [],
};

const routes = () => [
  { match: /^GET \/deals\/d1$/, body: deal },
  { match: /^GET \/pipelines/, body: [{ id: "p1", name: "Sales", isDefault: true, order: 0, stages }] },
  { match: /^GET \/users/, body: [{ id: "u1", name: "Sam Seller", role: "Sales", email: "s@x.test" }] },
  { match: /^GET \/contacts/, body: { data: [], total: 0, page: 1, limit: 200 } },
  {
    match: /^GET \/deals\/d1\/stage-history/,
    body: [
      { id: "h2", dealId: "d1", fromStageId: "s2", fromStageName: "Negotiation", toStageId: "s3", toStageName: "Lost", changedById: "u1", changedByName: "Sam Seller", lostReason: "No budget", changedAt: "2026-11-03T10:00:00Z" },
      { id: "h1", dealId: "d1", fromStageId: null, fromStageName: null, toStageId: "s1", toStageName: "Lead", changedById: "u1", changedByName: "Sam Seller", lostReason: null, changedAt: "2026-11-01T10:00:00Z" },
    ],
  },
  { match: /^GET \/deals\/d1\/timeline/, body: [] },
  { match: /^GET \/tasks\?/, body: [{ id: "t1", title: "Call Anna", status: "Todo", dueDate: null, dealId: "d1" }] },
  { match: /^GET \/invoices/, body: { data: [{ id: "i1", invoiceNumber: "INV-001", amount: "500", currency: "TJS", status: "Sent" }], total: 1, page: 1, limit: 20 } },
  { match: /^GET \/files/, body: [{ id: "f1", filename: "offer.pdf", sizeBytes: 2048, downloadUrl: "https://files.test/offer.pdf" }] },
  { match: /^GET \/meetings/, body: [] },
  {
    // The server filters by contactId now; the mock honours it so the test proves the query is sent.
    match: /^GET \/conversations/,
    body: ({ url }: { url: URL }) => {
      const all = [
        { id: "cv1", channel: "Telegram", contactId: "k1", displayName: "Anna", lastMessagePreview: "Hi", lastMessageAt: null },
        { id: "cv2", channel: "Telegram", contactId: "other", displayName: "Someone else", lastMessagePreview: "x", lastMessageAt: null },
      ];
      const wanted = url.searchParams.get("contactId");
      return { items: wanted ? all.filter((c) => c.contactId === wanted) : all, nextCursor: null, hasMore: false };
    },
  },
];

function renderDetail(role: User["role"]) {
  const store = makeStore();
  store.dispatch(
    setCredentials({
      accessToken: "t",
      user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role } as User,
    })
  );
  render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <DealDetailContent id="d1" />
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("Deal detail page", () => {
  it("shows the header facts and the stage history", async () => {
    mockApi(routes());
    renderDetail("Owner");

    expect(await screen.findByRole("heading", { name: "Website redesign" })).toBeInTheDocument();
    expect(screen.getAllByText("Anna Petrova").length).toBeGreaterThan(0);
    expect(screen.getByText("Sam Seller")).toBeInTheDocument();
    expect(screen.getByText("10 %")).toBeInTheDocument();
    expect(await screen.findByText("Moved from Negotiation to Lost")).toBeInTheDocument();
    expect(screen.getByText("Created in Lead")).toBeInTheDocument();
    expect(screen.getByText(/Reason: No budget/)).toBeInTheDocument();
  });

  it("a ReadOnly user sees the deal but no edit, stage change or note controls", async () => {
    mockApi(routes());
    renderDetail("ReadOnly");

    await screen.findByRole("heading", { name: "Website redesign" });
    await screen.findByText("Created in Lead");
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Stage" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add note" })).not.toBeInTheDocument();
  });

  it("an Owner gets the edit button, the quick stage select and the note box", async () => {
    mockApi(routes());
    renderDetail("Owner");

    expect(await screen.findByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Stage" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add note" })).toBeInTheDocument();
  });

  it("tabs list the deal's tasks, invoices and files, and only this contact's conversations", async () => {
    mockApi(routes());
    renderDetail("Owner");
    await screen.findByRole("heading", { name: "Website redesign" });

    await userEvent.click(screen.getByRole("tab", { name: "Tasks" }));
    expect(await screen.findByText("Call Anna")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Invoices" }));
    expect(await screen.findByText("INV-001")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Files" }));
    expect(await screen.findByRole("link", { name: "offer.pdf" })).toHaveAttribute("href", "https://files.test/offer.pdf");

    await userEvent.click(screen.getByRole("tab", { name: "Conversations" }));
    expect(await screen.findByRole("link", { name: /Anna . Telegram/ })).toHaveAttribute("href", "/communications?c=cv1");
    expect(screen.queryByText("Someone else")).not.toBeInTheDocument();
  });

  it("moving to a Lost stage asks for a reason and sends it", async () => {
    const { calls } = mockApi([
      ...routes(),
      { match: /^POST \/deals\/d1\/move/, body: { ...deal, stageId: "s3", stageName: "Lost", stageType: "Lost", lostReason: "No budget" } },
    ]);
    renderDetail("Owner");

    await userEvent.click(await screen.findByRole("combobox", { name: "Stage" }));
    await userEvent.click(await screen.findByRole("option", { name: "Lost" }));

    const confirm = await screen.findByRole("button", { name: "Mark as lost" });
    expect(confirm).toBeDisabled();
    expect(calls.some((c) => c.method === "POST")).toBe(false);

    await userEvent.type(screen.getByLabelText("Lost reason"), "No budget");
    await userEvent.click(confirm);

    await waitFor(() => {
      const move = calls.find((c) => c.method === "POST" && c.url.pathname === "/deals/d1/move");
      expect(move?.body).toEqual({ stageId: "s3", lostReason: "No budget", rowVersion: "v1" });
    });
  });
});
