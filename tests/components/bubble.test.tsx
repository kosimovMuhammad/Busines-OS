import { describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderChat } from "./utils";
import { MessageBubble } from "@/components/communications/message-bubble";
import { CHANNEL_THEME } from "@/lib/chat/channels";
import type { MessageDto } from "@/lib/chat/types";

const msg = (over: Partial<MessageDto>): MessageDto => ({
  id: "m1",
  conversationId: "c1",
  contactId: null,
  channel: "Instagram",
  direction: "Inbound",
  content: "Hello",
  status: "Received",
  errorCode: null,
  timestamp: "2026-11-07T10:00:00Z",
  senderUserId: null,
  senderName: null,
  senderExternalId: null,
  replyTo: null,
  forwardedFromMessageId: null,
  reactions: [],
  attachments: [],
  isEdited: false,
  editedAt: null,
  isDeleted: false,
  deletedAt: null,
  isPinned: false,
  pinnedAt: null,
  deliveredAt: null,
  readAt: null,
  ...over,
});

const base = {
  theme: CHANNEL_THEME.Instagram,
  channel: "Instagram" as const,
  peerName: "YOQUBJON",
  peerAvatarUrl: null,
  isFirstInGroup: true,
  isLastInGroup: true,
  selectionMode: false,
  selected: false,
  canReact: true,
  canReply: true,
  flash: false,
  searchQuery: "",
  statusLine: null,
  onOpenMenu: vi.fn(),
  onToggleSelect: vi.fn(),
  onToggleReaction: vi.fn(),
  onReply: vi.fn(),
  onJumpTo: vi.fn(),
};

describe("Instagram-style bubble", () => {
  it("shows the sender avatar on the last incoming bubble of a group, none for outgoing", () => {
    const { unmount } = renderChat(<MessageBubble {...base} message={msg({})} />);
    expect(screen.getByText("Y")).toBeInTheDocument(); // initials avatar
    unmount();
    renderChat(<MessageBubble {...base} message={msg({ direction: "Outbound" })} />);
    expect(screen.queryByText("Y")).not.toBeInTheDocument();
  });

  it("has no visible time inside the bubble (the time lives in the hover actions)", () => {
    renderChat(<MessageBubble {...base} message={msg({})} />);
    expect(within(screen.getByTestId("bubble")).queryByText(/\d:\d\d/)).not.toBeInTheDocument();
  });

  it("hover actions: react (quick picker), reply, more", async () => {
    const onReply = vi.fn();
    const onToggleReaction = vi.fn();
    const onOpenMenu = vi.fn();
    renderChat(<MessageBubble {...base} message={msg({})} onReply={onReply} onToggleReaction={onToggleReaction} onOpenMenu={onOpenMenu} />);
    await userEvent.click(screen.getByTestId("action-reply"));
    expect(onReply).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByTestId("action-more"));
    expect(onOpenMenu).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByTestId("action-react"));
    await userEvent.click(within(screen.getByTestId("quick-reactions")).getByRole("button", { name: "🔥" }));
    expect(onToggleReaction).toHaveBeenCalledWith(expect.objectContaining({ id: "m1" }), "🔥");
  });

  it("reply label + faded quote, from both sides", () => {
    const replyTo = { id: "p", senderName: null, direction: "Outbound", preview: "У сайтут чокадай", isDeleted: false, hasAttachment: false };
    const { unmount } = renderChat(<MessageBubble {...base} message={msg({ replyTo })} />);
    expect(screen.getByTestId("reply-label")).toHaveTextContent("YOQUBJON replied to you");
    expect(screen.getByTestId("reply-quote")).toHaveTextContent("У сайтут чокадай");
    unmount();
    renderChat(
      <MessageBubble {...base} message={msg({ direction: "Outbound", replyTo: { ...replyTo, direction: "Inbound" } })} />
    );
    expect(screen.getByTestId("reply-label")).toHaveTextContent("You replied to YOQUBJON");
  });

  it("reaction badge overlaps the bubble; count only above 1", () => {
    renderChat(
      <MessageBubble
        {...base}
        message={msg({ reactions: [{ emoji: "❤️", count: 1, reactedByMe: false, userIds: [] }, { emoji: "👍", count: 3, reactedByMe: true, userIds: [] }] })}
      />
    );
    const badge = screen.getByTestId("reactions");
    expect(badge.className).toContain("absolute");
    expect(within(badge).getAllByRole("button")).toHaveLength(2);
    expect(badge).toHaveTextContent("3");
  });

  it("status line (Seen just now) appears under the message", () => {
    renderChat(<MessageBubble {...base} message={msg({ direction: "Outbound" })} statusLine="Seen just now" />);
    expect(screen.getByTestId("message-status")).toHaveTextContent("Seen just now");
  });

  it("photo-only messages are a bare media card (no bubble background)", () => {
    renderChat(
      <MessageBubble
        {...base}
        message={msg({
          content: "",
          attachments: [{ id: "a", type: "Image", mimeType: "image/png", sizeBytes: 1, fileName: "x.png", durationSec: null, waveform: null, width: 10, height: 10, url: "https://x/y.png" }],
        })}
      />
    );
    expect(screen.getByTestId("bubble").style.background).toBe("");
  });
});
