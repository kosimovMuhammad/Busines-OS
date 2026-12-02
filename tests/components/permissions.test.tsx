import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { MessageContextMenu } from "@/components/communications/message-context-menu";
import { filterNavEntries } from "@/components/layout/nav-filter";
import { navEntries } from "@/components/layout/nav-config";
import type { ChannelCapabilitiesDto, MessageDto } from "@/lib/chat/types";
import { mockApi, renderChat } from "./utils";

// Controls follow the backend's real permission set (GET /users/{id}/permissions): what the API would
// refuse is not on screen at all.

const SALES_KEYS = [
  "contacts.read", "contacts.create", "contacts.update",
  "communications.read", "communications.create", "communications.update",
  "deals.read", "deals.create", "deals.update", "tasks.read", "invoices.read",
];

function permissionsRoute(keys: string[]) {
  return { match: /^GET \/users\/me\/permissions$/, body: { userId: "me", roleId: "r", roleName: "Member", permissionKeys: keys, overrides: [] } };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const caps: ChannelCapabilitiesDto = {
  channel: "Telegram", canEditLocal: true, canDeleteLocal: true, canEditForCustomer: true, canDeleteForCustomer: true,
  canReact: true, canReply: true, canPin: true, canForward: true, canSendSticker: true, canSendVoice: true,
  canSendImage: true, canSendVideo: true, canSendFile: true, maxFileSizeMb: 50, hasMessagingWindow: false,
};

const message = {
  id: "m1", conversationId: "c1", direction: "Outbound", content: "hello", isDeleted: false, isPinned: false,
  reactions: [], attachments: [],
} as unknown as MessageDto;

describe("permission-driven UI", () => {
  it("a Sales user sees Create but not Delete", async () => {
    mockApi([permissionsRoute(SALES_KEYS)]);
    renderChat(
      <>
        <PermissionGuard module="contacts" action="create"><button>Create contact</button></PermissionGuard>
        <PermissionGuard module="contacts" action="delete"><button>Delete contact</button></PermissionGuard>
        <PermissionGuard module="invoices" action="create"><button>Create invoice</button></PermissionGuard>
      </>,
      "Sales"
    );

    expect(await screen.findByRole("button", { name: "Create contact" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete contact" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Create invoice" })).toBeNull();
  });

  it("before permissions arrive only Owner/Admin see write controls (nothing flashes for others)", () => {
    mockApi([]); // permissions request answers 404
    renderChat(<PermissionGuard module="contacts" action="create"><button>Create contact</button></PermissionGuard>, "Sales");

    expect(screen.queryByRole("button", { name: "Create contact" })).toBeNull();
  });

  it("the message menu hides Delete for a role without communications.delete", async () => {
    mockApi([permissionsRoute(SALES_KEYS)]);
    renderChat(
      <MessageContextMenu message={message} x={10} y={10} capabilities={caps} canEdit onClose={vi.fn()} onReact={vi.fn()} onAction={vi.fn()} />,
      "Sales"
    );

    expect(await screen.findByText("Reply")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Edit")).toBeInTheDocument());
    expect(screen.queryByText("Delete")).toBeNull();
  });

  it("a read-only permission set gets no reply/edit/delete actions at all", async () => {
    mockApi([permissionsRoute(["communications.read"])]);
    renderChat(
      <MessageContextMenu message={message} x={10} y={10} capabilities={caps} canEdit onClose={vi.fn()} onReact={vi.fn()} onAction={vi.fn()} />,
      "Manager"
    );

    expect(await screen.findByText("Copy Text")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Reply")).toBeNull());
    expect(screen.queryByText("Edit")).toBeNull();
    expect(screen.queryByText("Delete")).toBeNull();
  });

  it("the sidebar drops a module the role map allows but the permission set does not", () => {
    const keys = new Set(["dashboard.read", "contacts.read", "communications.read", "tasks.read", "calendar.read"]);
    const labels = filterNavEntries(navEntries, "Manager", (k) => keys.has(k)).flatMap((e) =>
      e.kind === "link" ? [e.item.labelKey] : e.kind === "group" ? e.group.items.map((i) => i.labelKey) : []
    );

    expect(labels).toContain("contacts");
    expect(labels).not.toContain("deals"); // Manager's role map has it, but deals.read was taken away
    expect(labels).not.toContain("reports");
  });
});
