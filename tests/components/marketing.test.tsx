import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { CampaignSheet } from "@/components/campaigns/campaign-sheet";
import { CampaignsContent } from "@/components/campaigns/campaigns-content";
import { WebFormsContent, embedCode } from "@/components/web-forms/web-forms-content";
import { PublicForm } from "@/components/web-forms/public-form";
import { smsParts } from "@/lib/api/marketing.api";
import type { User } from "@/types/api";
import { mockApi } from "./utils";

// Campaigns (audience preview, sending), website forms (setup, embed code) and the public form a visitor fills in.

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

const lists = [
  { match: /^GET \/users$/, body: [{ id: "u1", name: "Farrukh" }] },
  { match: /^GET \/branches$/, body: [] },
  { match: /^GET \/client-companies/, body: { data: [], page: 1, limit: 100, total: 0 } },
];

describe("helpers", () => {
  it("counts SMS parts the way operators bill them", () => {
    expect(smsParts("")).toBe(0);
    expect(smsParts("a".repeat(160))).toBe(1);
    expect(smsParts("a".repeat(161))).toBe(2);
    expect(smsParts("я".repeat(70))).toBe(1);
    expect(smsParts("я".repeat(71))).toBe(2);
  });

  it("builds the public link and the iframe snippet", () => {
    const { url, iframe } = embedCode("https://crm.tj", "tj", "abc");
    expect(url).toBe("https://crm.tj/tj/f/abc");
    expect(iframe).toContain('src="https://crm.tj/tj/f/abc"');
  });
});

describe("new campaign", () => {
  it("shows who it will reach and sends after a confirmation", async () => {
    const { calls } = mockApi([
      ...lists,
      { match: /^POST \/campaigns\/preview$/, body: { matched: 5, reachable: 4, unreachable: 1, sample: ["Nigina Karimova"], channelProblem: null } },
      { match: /^POST \/campaigns$/, body: { id: "c1", total: 5, skipped: 1 } },
    ]);
    const created = vi.fn();
    const user = userEvent.setup();
    wrap(<CampaignSheet open onOpenChange={() => {}} onCreated={created} />);

    expect(await screen.findByText(/Will reach 4 of 5/)).toBeInTheDocument();
    expect(screen.getByText(/1 without a number/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), "Winter");
    await user.type(screen.getByLabelText("Tags"), "vip");
    await user.click(screen.getByRole("button", { name: "+ First name" }));
    await user.type(screen.getByLabelText("Text"), ", 10% off");
    expect(screen.getByText("Nigina, 10% off")).toBeInTheDocument(); // the example with the first contact

    await user.click(screen.getByRole("button", { name: /^Send$/ }));
    expect(screen.getByText("Send to 4 people?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yes, send" }));

    await waitFor(() => expect(created).toHaveBeenCalledWith("c1"));
    const body = calls.filter((c) => c.method === "POST" && c.url.pathname === "/campaigns")[0].body as Record<string, unknown>;
    expect(body).toMatchObject({ name: "Winter", channel: "Sms", text: "{{contact.firstName}}, 10% off", audience: { tags: ["vip"] } });
    expect(toast.success).toHaveBeenCalledWith("Campaign started: 4 recipients");
  });

  it("will not send when the channel is not connected", async () => {
    mockApi([
      ...lists,
      { match: /^POST \/campaigns\/preview$/, body: { matched: 3, reachable: 3, unreachable: 0, sample: [], channelProblem: "no_whatsapp_account" } },
    ]);
    const user = userEvent.setup();
    wrap(<CampaignSheet open onOpenChange={() => {}} onCreated={() => {}} />);
    await user.click(await screen.findByRole("radio", { name: /WhatsApp/ }));
    expect(await screen.findByText(/WhatsApp is not connected/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), "x");
    await user.type(screen.getByLabelText("Text"), "hi");
    expect(screen.getByRole("button", { name: /^Send$/ })).toBeDisabled();
  });
});

describe("campaign list", () => {
  it("shows progress and failures, and opens the per-person results", async () => {
    const campaign = {
      id: "c1", name: "Winter", channel: "Sms", subject: null, text: "Hi", status: "Completed", createdById: "me", createdByName: "Me",
      total: 3, sent: 1, failed: 1, skipped: 1, pending: 0, createdAt: "2026-11-20T08:00:00Z", completedAt: "2026-11-20T08:01:00Z",
    };
    mockApi([
      { match: /^GET \/campaigns$/, body: [campaign] },
      {
        match: /^GET \/campaigns\/c1$/,
        body: {
          campaign,
          recipients: [
            { id: "r1", contactId: "k1", contactName: "Abror", status: "Failed", error: "whatsapp_window_expired", sentAt: null },
            { id: "r2", contactId: "k2", contactName: "Nigina", status: "Sent", error: null, sentAt: "2026-11-20T08:00:30Z" },
          ],
        },
      },
    ]);
    const user = userEvent.setup();
    wrap(<CampaignsContent />);
    expect(await screen.findByText("Sent: 1 of 3")).toBeInTheDocument();
    expect(screen.getByText(/1 failed/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Winter/ }));
    expect(await screen.findByText(/the client has not written in 24 hours/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });
});

describe("website forms", () => {
  it("lists forms with their requests and gives the embed code", async () => {
    mockApi([
      {
        match: /^GET \/web-forms$/,
        body: [{
          id: "f1", name: "Price request", publicKey: "KEY1", title: "Get a price", description: null, buttonText: "Send", successMessage: "Thanks",
          askEmail: false, askPhone: true, askCompany: false, askMessage: true, createDeal: true, pipelineId: null, stageId: null, ownerId: null,
          tag: "site", color: "#8B1E1E", isActive: true, submissions: 12, lastSubmissionAt: null, createdAt: "2026-11-01T00:00:00Z",
        }],
      },
    ]);
    const user = userEvent.setup();
    wrap(<WebFormsContent />);
    expect(await screen.findByText("Price request")).toBeInTheDocument();
    // design E23a: a table row with the submission count in its own column
    const row = screen.getByText("Price request").closest("tr")!;
    expect(within(row).getByText("12")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Website code/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/\/en\/f\/KEY1"/)).toBeInTheDocument();
  });
});

describe("public form", () => {
  const publicForm = {
    title: "Get a price", description: "We answer within an hour", buttonText: "Send", successMessage: "Thanks, we will call you",
    askEmail: false, askPhone: true, askCompany: false, askMessage: true, color: "#8B1E1E", companyName: "Acme",
  };

  function renderPublic() {
    return render(
      <NextIntlClientProvider locale="en" messages={{ publicForm: enMessages.publicForm }}>
        <PublicForm formKey="KEY1" />
      </NextIntlClientProvider>
    );
  }

  it("sends the answer with the ad tags and thanks the visitor", async () => {
    window.history.pushState({}, "", "/en/f/KEY1?utm_source=instagram&utm_campaign=winter");
    const { calls } = mockApi([
      { match: /^GET \/public\/forms\/KEY1$/, body: publicForm },
      { match: /^POST \/public\/forms\/KEY1$/, body: { message: "Thanks, we will call you" } },
    ]);
    const user = userEvent.setup();
    renderPublic();
    expect(await screen.findByRole("heading", { name: "Get a price" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your name");
    await user.type(screen.getByLabelText("Your name"), "Nigina");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your phone number");

    await user.type(screen.getByLabelText("Phone"), "+992 90 000 00 01");
    await user.type(screen.getByLabelText("Message"), "Price for 40 t?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Thanks, we will call you")).toBeInTheDocument();
    const body = calls.find((c) => c.method === "POST")!.body as Record<string, unknown>;
    expect(body).toMatchObject({ name: "Nigina", phone: "+992 90 000 00 01", message: "Price for 40 t?", utmSource: "instagram", utmCampaign: "winter" });
    expect(body.website).toBeUndefined();
  });

  it("says when the form is gone", async () => {
    mockApi([{ match: /^GET \/public\/forms\/KEY1$/, status: 404, body: { statusCode: 404, message: "Form not found", error: "Not Found" } }]);
    renderPublic();
    expect(await screen.findByText("This form is no longer available.")).toBeInTheDocument();
  });
});
