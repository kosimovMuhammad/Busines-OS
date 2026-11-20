import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import type { Deal, DealProducts, User } from "@/types/api";
import enMessages from "@/messages/en.json";
import { DealProductsTab } from "@/components/deals/detail/deal-products-tab";
import { lineTotals, rowTotals } from "@/lib/sales/line-math";
import { mockApi } from "./utils";

// Goods on a deal: pick from the catalogue, add a service, totals live, save the table, invoice from the deal.

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/deals/d1",
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockReset();
  toast.success.mockReset();
});

const deal = { id: "d1", contactId: "c1", title: "School", value: 0, currency: "TJS" } as Deal;
const empty: DealProducts = { rows: [], totals: { gross: 0, discount: 0, net: 0, tax: 0, total: 0 }, currency: "TJS" };
const cement = { id: "p1", name: "Cement M400", sku: "CEM-400", price: "65", currency: "TJS", unit: "Piece", isActive: true };

function renderTab() {
  const store = makeStore();
  store.dispatch(setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User }));
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        <DealProductsTab deal={deal} canMutate />
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("line maths (same as the API)", () => {
  it("applies the discount before tax and rounds to dirams", () => {
    expect(rowTotals({ quantity: 3, unitPrice: 33.33, discountPercent: 10, taxPercent: 15 })).toEqual({
      gross: 99.99,
      discount: 10,
      net: 89.99,
      tax: 13.5,
      total: 103.49,
    });
    expect(lineTotals([{ quantity: 1.005, unitPrice: 1, discountPercent: 0, taxPercent: 0 }]).total).toBe(1.01);
  });
});

describe("deal products tab", () => {
  it("adds a catalogue product and a service, shows the total and saves the whole table", async () => {
    const saved: DealProducts = {
      rows: [
        { id: "r1", productId: "p1", name: "Cement M400", sku: "CEM-400", quantity: 10, unit: "Piece", unitPrice: 65, discountPercent: 0, taxPercent: 0, net: 650, tax: 0, total: 650 },
        { id: "r2", productId: null, name: "Delivery", sku: null, quantity: 1, unit: null, unitPrice: 300, discountPercent: 0, taxPercent: 0, net: 300, tax: 0, total: 300 },
      ],
      totals: { gross: 950, discount: 0, net: 950, tax: 0, total: 950 },
      currency: "TJS",
    };
    let current = empty;
    const { calls } = mockApi([
      { match: /^GET \/deals\/d1\/products$/, body: () => current },
      { match: /^PUT \/deals\/d1\/products$/, body: () => ((current = saved), saved) },
      { match: /^GET \/products\?/, body: { data: [cement], page: 1, limit: 8, total: 1 } },
    ]);
    const user = userEvent.setup();
    renderTab();

    await screen.findByText(/Add goods or services/);
    await user.click(screen.getByRole("button", { name: /From catalogue/ }));
    await user.click(await screen.findByRole("button", { name: /Cement M400/ }));

    const qty = screen.getAllByRole("textbox", { name: "Qty" })[0];
    await user.clear(qty);
    await user.type(qty, "10");

    await user.click(screen.getByRole("button", { name: /Service/ }));
    await user.type(screen.getByRole("textbox", { name: "Item" }), "Delivery");
    const price = screen.getAllByRole("textbox", { name: "Price" })[1];
    await user.clear(price);
    await user.type(price, "300");

    expect(screen.getByText("Total due").nextSibling?.textContent).toMatch(/950/);

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.body).toEqual({
      rows: [
        { productId: "p1", name: "Cement M400", quantity: 10, unitPrice: 65, discountPercent: 0, taxPercent: 0, unit: "Piece" },
        { productId: null, name: "Delivery", quantity: 1, unitPrice: 300, discountPercent: 0, taxPercent: 0, unit: null },
      ],
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    // saved: the quote link appears
    expect(await screen.findByRole("link", { name: /Quote/ })).toHaveAttribute("href", "/deals/d1/quote");
  });

  it("creates an invoice from the saved goods and opens it", async () => {
    const withRows: DealProducts = {
      rows: [{ id: "r1", productId: "p1", name: "Cement M400", sku: null, quantity: 2, unit: null, unitPrice: 65, discountPercent: 0, taxPercent: 0, net: 130, tax: 0, total: 130 }],
      totals: { gross: 130, discount: 0, net: 130, tax: 0, total: 130 },
      currency: "TJS",
    };
    const { calls } = mockApi([
      { match: /^GET \/deals\/d1\/products$/, body: withRows },
      { match: /^POST \/invoices\/from-deal\/d1$/, body: { id: "i9", invoiceNumber: "INV-0009", amount: "130" } },
    ]);
    const user = userEvent.setup();
    renderTab();

    const row = await screen.findByText("Cement M400");
    expect(within(row.closest("tr")!).getByText(/130/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Create invoice/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/invoices/i9"));
    expect(calls.some((c) => c.method === "POST" && c.url.pathname === "/invoices/from-deal/d1")).toBe(true);
  });

  it("does not save a service without a name", async () => {
    mockApi([{ match: /^GET \/deals\/d1\/products$/, body: empty }]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText(/Add goods or services/);
    await user.click(screen.getByRole("button", { name: /Service/ }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});
