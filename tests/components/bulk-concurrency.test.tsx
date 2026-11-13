import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { toast } from "sonner";
import { makeStore } from "@/store/store";
import enMessages from "@/messages/en.json";
import { mockApi } from "./utils";
import { ContactsBulkBar } from "@/components/contacts/contacts-bulk-bar";
import type { Contact } from "@/types/api";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const contact = (id: string, rowVersion?: string) => ({ id, firstName: id, lastName: null, rowVersion }) as Contact;

const routes = (bulkBody: unknown) => [
  { match: /^GET \/users/, body: [{ id: "u1", name: "Sam Seller", role: "Sales", email: "s@x.test" }] },
  { match: /^GET \/branches/, body: [] },
  { match: /^POST \/contacts\/bulk-update/, body: bulkBody },
];

async function pickOwner(selected: Contact[]) {
  render(
    <Provider store={makeStore()}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <ContactsBulkBar selected={selected} onDelete={vi.fn()} onClear={vi.fn()} />
      </NextIntlClientProvider>
    </Provider>
  );
  await userEvent.click(await screen.findByRole("button", { name: "Owner" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Sam Seller" }));
}

describe("contacts bulk update and rowVersion", () => {
  it("sends the version of every selected contact that has one", async () => {
    const { calls } = mockApi(routes({ successCount: 3, failureCount: 0, results: [] }));

    await pickOwner([contact("a", "v-a"), contact("b", "v-b"), contact("c")]);

    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    const body = calls.find((c) => c.method === "POST")?.body as Record<string, unknown>;
    expect(body.ids).toEqual(["a", "b", "c"]);
    expect(body.patch).toEqual({ ownerId: "u1" });
    expect(body.rowVersions).toEqual({ a: "v-a", b: "v-b" });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("tells the user how many contacts were skipped because someone else changed them", async () => {
    mockApi(
      routes({
        successCount: 1,
        failureCount: 2,
        results: [
          { id: "a", success: true, error: null },
          { id: "b", success: false, error: "record_modified" },
          { id: "c", success: false, error: "record_modified" },
        ],
      })
    );

    await pickOwner([contact("a", "v-a"), contact("b", "v-b"), contact("c", "v-c")]);

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("2 contacts were changed by someone else and not updated. The list was refreshed.")
    );
  });

  it("any other per-contact failure shows the generic failure text", async () => {
    mockApi(routes({ successCount: 0, failureCount: 1, results: [{ id: "a", success: false, error: "Contact not found" }] }));

    await pickOwner([contact("a", "v-a")]);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(enMessages.pages.contacts.bulk.failed));
  });
});
