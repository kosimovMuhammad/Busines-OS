import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { InvoiceShipping } from "@/components/invoices/invoice-shipping";
import { StockHistoryDialog } from "@/components/inventory/stock-history-dialog";
import type { InvoiceDetail, User } from "@/types/api";
import { mockApi } from "./utils";

// A sale takes the invoice goods out of a warehouse; the stock history explains every movement.

const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
afterEach(() => vi.unstubAllGlobals());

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

const row = (id: string, productId: string | null, name: string, quantity: number) => ({
  id, productId, name, sku: null, quantity, unit: null, unitPrice: 1, discountPercent: 0, taxPercent: 0, net: 1, tax: 0, total: 1,
});
const invoice = {
  id: "i1",
  status: "Sent",
  items: [row("r1", "p1", "Cement", 100), row("r2", null, "Delivery", 1)],
  shippedAt: null,
} as unknown as InvoiceDetail;

describe("invoice shipping", () => {
  it("lists only catalogue goods and ships them from the chosen warehouse", async () => {
    const { calls } = mockApi([
      { match: /^GET \/branches/, body: [{ id: "b1", name: "Dushanbe" }] },
      { match: /^POST \/invoices\/i1\/ship$/, body: { invoiceId: "i1", shippedAt: "2026-11-19T10:00:00Z", branchId: null, lines: [] } },
    ]);
    const user = userEvent.setup();
    wrap(<InvoiceShipping invoice={invoice} />);

    expect(screen.getByText(/have not left the warehouse yet \(1 items\)/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ship from warehouse" }));
    expect(await screen.findByText("Cement")).toBeInTheDocument();
    expect(screen.queryByText("Delivery")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ship" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ branchId: null });
    expect(toast.success).toHaveBeenCalledWith("Goods shipped");
  });

  it("a shipped invoice says when and from where", () => {
    wrap(<InvoiceShipping invoice={{ ...invoice, shippedAt: "2026-11-19T10:00:00Z", shippedFromBranchName: "Khujand" }} />);
    expect(screen.getByText(/Shipped from the warehouse: .*Khujand/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("services alone have nothing to ship", () => {
    const { container } = wrap(<InvoiceShipping invoice={{ ...invoice, items: [row("r2", null, "Delivery", 1)] }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("stock history", () => {
  it("names each movement and shows its sign", async () => {
    mockApi([
      {
        match: /^GET \/inventory\/s1$/,
        body: {
          id: "s1", productId: "p1", productName: "Cement", productSku: "CEM", branchId: null, branchName: null, quantity: 70,
          createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-19T00:00:00Z",
          recentMovements: [
            { id: "m1", direction: "Out", quantity: 30, reason: "sale", reference: "INV-0019", userId: null, userName: "Farhod", createdAt: "2026-11-19T09:00:00Z" },
            { id: "m2", direction: "In", quantity: 100, reason: "purchase_order_received", reference: null, userId: null, userName: null, createdAt: "2026-11-18T09:00:00Z" },
          ],
        },
      },
    ]);
    wrap(<StockHistoryDialog recordId="s1" onClose={() => {}} />);
    expect(await screen.findByText("On hand: 70")).toBeInTheDocument();
    expect(screen.getByText("Sale")).toBeInTheDocument();
    expect(screen.getByText(/INV-0019/)).toBeInTheDocument();
    expect(screen.getByText("Purchase order received")).toBeInTheDocument();
    expect(screen.getByText("−30")).toBeInTheDocument();
    expect(screen.getByText("+100")).toBeInTheDocument();
  });
});
