import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { FinanceContent } from "@/components/finance/finance-content";
import type { User } from "@/types/api";
import { mockApi } from "./utils";

// The Finance page: money owed / late / in / spent, two charts, then invoices and expenses in tabs.

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/invoices",
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/invoices",
}));
afterEach(() => vi.unstubAllGlobals());

const summary = {
  currency: "TJS",
  outstandingAmount: "94300",
  outstandingCount: 9,
  overdueAmount: "43100",
  overdueCount: 3,
  paidThisMonth: "141450",
  totalCount: 24,
  countByStatus: { Draft: 3, Sent: 6, Paid: 10, Overdue: 3, Cancelled: 2 },
  byMonth: [
    { month: "2026-10-01T00:00:00Z", paid: "90000" },
    { month: "2026-11-01T00:00:00Z", paid: "141450" },
  ],
};
const invoice = {
  id: "i1",
  companyId: "c1",
  dealId: null,
  contactId: "k1",
  contactName: "Barakat LLC",
  invoiceNumber: "INV-2026-0144",
  amount: "12600",
  currency: "TJS",
  status: "Paid",
  issueDate: "2026-11-14T00:00:00Z",
  dueDate: "2026-11-28T00:00:00Z",
  notes: null,
  createdAt: "",
  updatedAt: "",
};
const expense = {
  id: "e1",
  description: "Office rent · November",
  amount: "6500",
  currency: "TJS",
  category: "Rent",
  date: "2026-11-17T00:00:00Z",
  paidById: "me",
  paidByName: "Me",
  branchId: null,
  branchName: null,
  receiptFileId: null,
  createdAt: "",
  updatedAt: "",
  isArchived: false,
};

function routes() {
  return mockApi([
    { match: /^GET \/invoices\/summary/, body: summary },
    { match: /^GET \/invoices(\?|$)/, body: { data: [invoice], page: 1, limit: 10, total: 1 } },
    {
      match: /^GET \/expenses\/summary/,
      body: { currency: "TJS", total: "6500", count: 1, byCategory: [{ category: "Rent", amount: "6500", count: 1 }], categories: ["Rent"] },
    },
    { match: /^GET \/expenses(\?|$)/, body: { data: [expense], page: 1, limit: 10, total: 1 } },
    { match: /^GET \/contacts/, body: { data: [{ id: "k1", firstName: "Farid", lastName: "Rahimov", companyName: "Barakat LLC" }], page: 1, limit: 50, total: 1 } },
    { match: /^GET \/users/, body: [{ id: "me", name: "Me" }] },
    { match: /^GET \/branches/, body: [] },
    { match: /^POST \/invoices$/, body: { ...invoice, id: "i2" } },
  ]);
}

function wrap() {
  const store = makeStore();
  store.dispatch(
    setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User })
  );
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        <FinanceContent />
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("finance page", () => {
  it("shows the money cards, the invoices with status counts, and searches on the server", async () => {
    const { calls } = routes();
    wrap();

    expect(await screen.findByText("94,300.00")).toBeInTheDocument();
    expect(screen.getByText("9 invoices awaiting payment")).toBeInTheDocument();
    expect(screen.getByText("3 invoices need attention")).toBeInTheDocument();
    expect(await screen.findByText("INV-2026-0144")).toBeInTheDocument();
    expect(screen.getByText("Barakat LLC")).toBeInTheDocument();
    expect(within(screen.getByRole("tab", { name: /Overdue/ })).getByText("3")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Search by client or invoice no."), { target: { value: "0144" } });
    await waitFor(() => expect(calls.some((c) => c.url.pathname === "/invoices" && c.url.searchParams.get("search") === "0144")).toBe(true));
  });

  it("lists expenses in their tab", async () => {
    routes();
    wrap();
    fireEvent.click(await screen.findByRole("tab", { name: /Expenses/ }));
    expect(await screen.findByText("Office rent · November")).toBeInTheDocument();
    expect(screen.getByText("Company expenses")).toBeInTheDocument();
  });

  it("accepts a payment for what is left, in a dialog", async () => {
    const { calls } = mockApi([
      { match: /^GET \/invoices\/summary/, body: summary },
      { match: /^GET \/invoices(\?|$)/, body: { data: [{ ...invoice, status: "Sent" }], page: 1, limit: 10, total: 1 } },
      {
        match: /^GET \/invoices\/i1$/,
        body: { ...invoice, status: "Sent", amount: "8200", payments: [], contact: { id: "k1", firstName: "Farid", lastName: "Rahimov", companyName: "Barakat LLC" }, deal: null },
      },
      { match: /^GET \/expenses\/summary/, body: { currency: "TJS", total: "0", count: 0, byCategory: [], categories: [] } },
      { match: /^GET \/expenses/, body: { data: [], page: 1, limit: 1, total: 0 } },
      { match: /^POST \/invoices\/i1\/payments$/, body: { id: "p1", invoiceId: "i1", amount: "8200", method: "BankTransfer", paidAt: "", notes: null, createdAt: "" } },
    ]);
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: "Invoice actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Record payment/ }));

    expect(await screen.findByText("INV-2026-0144 · Left 8,200.00 TJS")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount, TJS")).toHaveValue(8200);
    fireEvent.change(screen.getByLabelText("Amount, TJS"), { target: { value: "9000" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    expect(await screen.findByText("More than what is left (8,200.00 TJS)")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Amount, TJS"), { target: { value: "5000" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url.pathname === "/invoices/i1/payments")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ amount: 5000, method: "BankTransfer" });
  });

  it("creates an invoice from lines with discount and tax", async () => {
    const { calls } = routes();
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: /New invoice/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Barakat LLC" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Wholesale goods" } });
    fireEvent.change(screen.getByLabelText("Qty"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Discount %"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Tax %"), { target: { value: "15" } });
    // 1000 - 10% = 900, + 15% tax = 1035
    expect(screen.getByText("1,035.00 TJS")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create invoice" }));

    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url.pathname === "/invoices")).toBe(true));
    const post = calls.find((c) => c.method === "POST" && c.url.pathname === "/invoices")!;
    expect(post.body).toMatchObject({
      contactId: "k1",
      amount: 1035,
      currency: "TJS",
      items: [{ name: "Wholesale goods", quantity: 10, unitPrice: 100, discountPercent: 10, taxPercent: 15 }],
    });
  });
});
