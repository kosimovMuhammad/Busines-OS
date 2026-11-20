import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { CompaniesContent } from "@/components/companies/companies-content";
import { CompanyDetailContent } from "@/components/companies/company-detail-content";
import type { ClientCompany, User } from "@/types/api";
import { mockApi } from "./utils";

// Client companies: list with debt, one-click import from contact company names, the company page.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/companies",
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
afterEach(() => {
  vi.unstubAllGlobals();
  toast.success.mockReset();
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

const pamir = {
  id: "cc1", name: "Pamir Stroy", taxId: "020012345", phone: "+992900000001", email: null, address: "Dushanbe", industry: "Construction",
  notes: null, ownerId: null, ownerName: null, contactCount: 2, openDeals: 1, openDealsValue: "1000", wonValue: "5000",
  debt: "700", overdue: "500", isArchived: false, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z",
} as unknown as ClientCompany;
const settings = { match: /^GET \/settings\/company$/, body: { name: "Acme", timezone: "Asia/Dushanbe", locale: "en", currency: "TJS", autoCreateLeadDeals: false } };

describe("client companies list", () => {
  it("shows people, open deals and the overdue part of the debt", async () => {
    mockApi([settings, { match: /^GET \/client-companies/, body: { data: [pamir], page: 1, limit: 20, total: 1 } }]);
    wrap(<CompaniesContent />);
    expect(await screen.findByRole("link", { name: "Pamir Stroy" })).toHaveAttribute("href", "/companies/cc1");
    expect(screen.getByText(/Tax ID 020012345/)).toBeInTheDocument();
    expect(screen.getByText(/overdue: .*500/)).toBeInTheDocument();
  });

  it("creates companies from the names typed on contacts", async () => {
    const { calls } = mockApi([
      settings,
      { match: /^GET \/client-companies/, body: { data: [], page: 1, limit: 20, total: 0 } },
      { match: /^POST \/client-companies\/import-from-contacts$/, body: { created: 3, linked: 7 } },
    ]);
    const user = userEvent.setup();
    wrap(<CompaniesContent />);
    await screen.findByText(/No companies yet/);
    await user.click(screen.getAllByRole("button", { name: /Create from contacts/ })[0]);
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(toast.success).toHaveBeenCalledWith("Companies created: 3, contacts linked: 7");
  });
});

describe("company page", () => {
  it("lists its people, deals and invoices with what is left to pay", async () => {
    mockApi([
      settings,
      {
        match: /^GET \/client-companies\/cc1$/,
        body: {
          company: pamir,
          contacts: [{ id: "k1", firstName: "Nigina", lastName: null, position: "Buyer", phone: null, email: null }],
          deals: [{ id: "d1", title: "School", stageName: "Proposal", stageType: "Open", value: "1000", currency: "TJS", contactId: "k1" }],
          invoices: [{ id: "i1", invoiceNumber: "INV-0001", status: "Sent", amount: "800", paid: "300", currency: "TJS", dueDate: "2026-01-01T00:00:00Z", contactId: "k1" }],
        },
      },
    ]);
    wrap(<CompanyDetailContent id="cc1" />);
    expect(await screen.findByRole("heading", { name: "Pamir Stroy" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nigina" })).toHaveAttribute("href", "/contacts/k1");
    expect(screen.getByRole("link", { name: "School" })).toHaveAttribute("href", "/deals/d1");
    expect(screen.getByRole("link", { name: "INV-0001" })).toBeInTheDocument();
    expect(screen.getAllByText(/500/).length).toBeGreaterThan(0);
  });
});
