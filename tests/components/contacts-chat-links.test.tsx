import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import chatMessages from "@/messages/chat/en.json";
import { ContactsTable } from "@/components/contacts/contacts-table";
import type { Contact, User } from "@/types/api";
import { mockApi } from "./utils";

// Contacts table: a contact's channel icons open that chat in the CRM inbox, and the row actions sit in a
// three-dot menu.

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/contacts",
}));
afterEach(() => {
  vi.unstubAllGlobals();
  push.mockReset();
});

const anna = {
  id: "k1",
  companyId: "c1",
  firstName: "Anna",
  lastName: null,
  email: null,
  phone: null,
  position: null,
  companyName: null,
  notes: null,
  ownerId: null,
  ownerName: null,
  tags: [],
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
  isArchived: false,
  branchId: null,
  branchName: null,
} as unknown as Contact;

const chat = {
  id: "conv-1",
  channel: "Instagram",
  channelAccountId: "a",
  contactId: "k1",
  isLinked: true,
  displayName: "Anna",
  username: "anna.k",
  avatarUrl: null,
  isVerified: false,
  lastMessagePreview: "hi",
  lastMessageAt: "2026-11-20T10:00:00Z",
  lastMessageDirection: "Inbound",
  lastMessageStatus: "Received",
  lastInboundAt: "2026-11-20T10:00:00Z",
  unreadCount: 0,
  isArchived: false,
  assignedUserId: null,
  assignedUserName: null,
  windowExpiresAt: null,
  createdAt: "2026-11-01T00:00:00Z",
};

function wrap(handlers: Partial<Record<"onEdit" | "onDelete" | "onArchive" | "onOpen", (c: Contact) => void>> = {}) {
  const store = makeStore();
  store.dispatch(setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User }));
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={{ ...enMessages, chat: chatMessages }} timeZone="Asia/Dushanbe">
        <ContactsTable
          contacts={[anna]}
          isLoading={false}
          selectedIds={new Set()}
          sortDir="asc"
          onSort={() => {}}
          onToggle={() => {}}
          onToggleAll={() => {}}
          onOpen={handlers.onOpen ?? (() => {})}
          onEdit={handlers.onEdit ?? (() => {})}
          onDelete={handlers.onDelete ?? (() => {})}
          onArchive={handlers.onArchive ?? (() => {})}
          onRestore={() => {}}
        />
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("contacts table", () => {
  it("opens the contact's Instagram chat inside the inbox, without opening the row", async () => {
    mockApi([
      { match: /^GET \/conversations/, body: { items: [chat], nextCursor: null } },
      { match: /^GET \/deals/, body: [] },
    ]);
    const onOpen = vi.fn();
    wrap({ onOpen });

    const buttons = await screen.findAllByRole("button", { name: "Open the Instagram chat" });
    fireEvent.click(buttons[0]);

    expect(push).toHaveBeenCalledWith("/communications?channel=Instagram&c=conv-1");
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("keeps edit / archive / delete in a three-dot menu", async () => {
    mockApi([
      { match: /^GET \/conversations/, body: { items: [], nextCursor: null } },
      { match: /^GET \/deals/, body: [] },
    ]);
    const onDelete = vi.fn();
    wrap({ onDelete });

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Contact actions" }));
    expect(await screen.findByRole("menuitem", { name: /Edit/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Archive/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: /Delete/ }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(anna));
  });
});
