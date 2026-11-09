import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { toast } from "sonner";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import { setErrorMessages } from "@/lib/errorMessages";
import enMessages from "@/messages/en.json";
import { mockApi } from "./utils";
import { DealFormSheet } from "@/components/deals/deal-form-sheet";
import type { Contact, Deal, User } from "@/types/api";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  setErrorMessages({
    generic: "generic",
    conflict: "exists",
    recordModified: enMessages.common.error.recordModified,
    forbidden: "forbidden",
    rateLimited: "slow down",
    aiUnavailable: "",
    aiPlanRequired: "",
    integrationUnavailable: "",
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const stages = [
  { id: "s1", pipelineId: "p1", name: "Lead", order: 0, defaultProbability: 10, color: "#94a3b8", type: "Open", dealCount: 1 },
];

const deal = {
  id: "d1",
  companyId: "c1",
  contactId: "k1",
  title: "Website",
  value: 100,
  currency: "TJS",
  stage: "Lead",
  probability: 10,
  expectedCloseDate: null,
  ownerId: null,
  createdAt: "2026-11-01T10:00:00Z",
  updatedAt: "2026-11-01T10:00:00Z",
  pipelineId: "p1",
  stageId: "s1",
  stageName: "Lead",
  stageType: "Open",
  rowVersion: "v-loaded",
} as Deal;

const contact = { id: "k1", firstName: "Anna", lastName: "Petrova" } as Contact;

const baseRoutes = [
  { match: /^GET \/pipelines/, body: [{ id: "p1", name: "Sales", isDefault: true, order: 0, stages }] },
  { match: /^GET \/users/, body: [] },
];

function renderForm(onOpenChange = vi.fn()) {
  const store = makeStore();
  store.dispatch(
    setCredentials({
      accessToken: "t",
      user: { id: "me", companyId: "c1", name: "Me", email: "m@x.test", role: "Owner" } as User,
    })
  );
  render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <DealFormSheet open onOpenChange={onOpenChange} deal={deal} contacts={[contact]} />
      </NextIntlClientProvider>
    </Provider>
  );
  return onOpenChange;
}

describe("optimistic concurrency in the deal form", () => {
  it("sends the rowVersion it loaded with the update", async () => {
    const { calls } = mockApi([
      ...baseRoutes,
      { match: /^PATCH \/deals\/d1$/, body: { ...deal, rowVersion: "v-new" } },
    ]);
    const onOpenChange = renderForm();

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const patch = calls.find((c) => c.method === "PATCH");
    expect(patch?.body).toMatchObject({ title: "Website", rowVersion: "v-loaded" });
  });

  it("on 409 record_modified it shows the translated toast and closes the stale sheet", async () => {
    mockApi([
      ...baseRoutes,
      {
        match: /^PATCH \/deals\/d1$/,
        status: 409,
        body: { statusCode: 409, error: "Conflict", message: { code: "record_modified", message: "x" } },
      },
    ]);
    const onOpenChange = renderForm();

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toast.error).toHaveBeenCalledWith(enMessages.common.error.recordModified);
  });

  it("an ordinary 409 (duplicate) keeps the sheet open and uses the generic conflict text", async () => {
    mockApi([
      ...baseRoutes,
      { match: /^PATCH \/deals\/d1$/, status: 409, body: { statusCode: 409, error: "Conflict", message: "exists" } },
    ]);
    const onOpenChange = renderForm();

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("exists"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});

describe("rate limiting (429)", () => {
  it("shows the calm translated 'too many requests' toast", async () => {
    mockApi([
      ...baseRoutes,
      { match: /^PATCH \/deals\/d1$/, status: 429, body: { statusCode: 429, message: "Too many requests", error: "Too Many Requests", retryAfter: 12 } },
    ]);
    const onOpenChange = renderForm();

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("slow down"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
