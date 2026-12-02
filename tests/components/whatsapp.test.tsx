import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderChat, type Route } from "./utils";
import { ConversationList } from "@/components/communications/conversation-list";
import { ChannelTabs } from "@/components/communications/channel-tabs";
import { TemplatesPanel } from "@/components/communications/templates-popover";
import { ChatPicker } from "@/components/communications/chat-picker";
import { Composer } from "@/components/communications/composer";
import { CHANNEL_THEME } from "@/lib/chat/channels";
import type { ChannelCapabilitiesDto, ConversationDto, WhatsAppTemplateDto } from "@/lib/chat/types";

/**
 * WhatsApp has no conversations in the e2e account (no Cloud API number connected), so its logic is
 * covered here against fixtures: empty state, tab badge, approved-template picker with variables,
 * the 24 h window gate in the composer.
 */

afterEach(() => vi.unstubAllGlobals());

const emptyPage = { items: [], nextCursor: null, hasMore: false };
const noUnread = { total: 0, totalConversations: 0, channels: [] };

const tpl = (over: Partial<WhatsAppTemplateDto>): WhatsAppTemplateDto => ({
  name: "order_update",
  languageCode: "en",
  category: "UTILITY",
  status: "APPROVED",
  bodyText: "Hi {{1}}, your order {{2}} is ready.",
  variables: ["1", "2"],
  variableFormat: "positional",
  headerFormat: null,
  headerText: null,
  headerVariables: [],
  footerText: null,
  buttons: [],
  ...over,
});

describe("WhatsApp empty state", () => {
  it("conversation list shows the empty state, WhatsApp filters and the WhatsApp search placeholder", async () => {
    const { calls } = mockApi([{ match: /^GET \/conversations\?/, body: emptyPage }]);
    renderChat(<ConversationList channel="Whatsapp" activeId={null} onSelect={() => {}} onChannelChange={() => {}} />);

    expect(await screen.findByText("No conversations yet.")).toBeInTheDocument();
    expect(screen.getByTestId("list-title")).toHaveTextContent("Inbox");
    // the active channel is the selected chip in the channel filter
    expect(await screen.findByRole("tab", { name: "WhatsApp" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByPlaceholderText("Search or start new chat")).toBeInTheDocument();
    for (const f of ["All", "Unread", "Mine", "Archived"]) expect(screen.getByRole("tab", { name: f })).toBeInTheDocument();
    // Instagram folder sub-tabs are not part of the API and must not appear anywhere.
    for (const f of ["Primary", "General", "Requests"]) expect(screen.queryByText(f)).not.toBeInTheDocument();
    expect(screen.queryAllByTestId("conversation-row")).toHaveLength(0);
    const first = calls.find((c) => c.url.pathname === "/conversations" && c.url.searchParams.get("channel") !== "Sms");
    expect(first?.url.searchParams.get("channel")).toBe("Whatsapp");
  });

  it("a search with no hits says so, and the Unread filter requests unreadOnly", async () => {
    const { calls } = mockApi([{ match: /^GET \/conversations\?/, body: emptyPage }]);
    renderChat(<ConversationList channel="Whatsapp" activeId={null} onSelect={() => {}} onChannelChange={() => {}} />);
    await screen.findByText("No conversations yet.");

    await userEvent.click(screen.getByRole("tab", { name: "Unread" }));
    await waitFor(() => expect(calls.some((c) => c.url.searchParams.get("unreadOnly") === "true")).toBe(true));

    await userEvent.type(screen.getByRole("searchbox"), "anna");
    expect(await screen.findByText("No conversations match your search.")).toBeInTheDocument();
    await waitFor(() => expect(calls.some((c) => c.url.searchParams.get("search") === "anna")).toBe(true));
  });

  it("a failed load offers Retry instead of the empty state", async () => {
    mockApi([{ match: /^GET \/conversations\?/, status: 500, body: { statusCode: 500, message: "boom" } }]);
    renderChat(<ConversationList channel="Whatsapp" activeId={null} onSelect={() => {}} onChannelChange={() => {}} />);
    expect(await screen.findByText("Couldn't load conversations.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("tab bar: WhatsApp has no unread badge, other channels keep theirs, SMS stays hidden", async () => {
    mockApi([
      { match: /unread-counts/, body: { total: 3, totalConversations: 1, channels: [{ channel: "Telegram", unreadCount: 3, unreadConversations: 1 }] } },
      { match: /^GET \/conversations\?/, body: emptyPage },
    ]);
    renderChat(<ChannelTabs active="Whatsapp" onChange={() => {}} />);
    expect(await screen.findByTestId("unread-badge-Telegram")).toHaveTextContent("3");
    expect(screen.queryByTestId("unread-badge-Whatsapp")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /WhatsApp/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("tab", { name: /SMS/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
  });
});

describe("WhatsApp approved templates (GET /whatsapp/templates)", () => {
  const panel = (onPick = vi.fn(), windowClosed = false) =>
    renderChat(
      <TemplatesPanel
        channel="Whatsapp"
        accountId="acc-1"
        whatsAppWindowClosed={windowClosed}
        onPickCrmTemplate={() => {}}
        onPickWhatsApp={onPick}
      />
    );
  const crm = { match: /^GET \/templates/, body: [] } satisfies Route;

  it("no connected account (422 no_whatsapp_account) explains it instead of failing silently", async () => {
    mockApi([
      crm,
      {
        match: /^GET \/whatsapp\/templates/,
        status: 422,
        body: { statusCode: 422, message: { code: "no_whatsapp_account", message: "No WhatsApp account is connected." } },
      },
    ]);
    panel();
    expect(await screen.findByTestId("wa-templates-error")).toHaveTextContent("No WhatsApp account is connected.");
  });

  it("no approved templates -> empty message (non-approved ones are filtered out)", async () => {
    mockApi([crm, { match: /^GET \/whatsapp\/templates/, body: [tpl({ status: "PENDING" }), tpl({ name: "x", status: "REJECTED" })] }]);
    panel();
    expect(await screen.findByTestId("wa-templates-empty")).toHaveTextContent("No approved templates yet.");
  });

  it("passes the account id and lists approved templates", async () => {
    const { calls } = mockApi([crm, { match: /^GET \/whatsapp\/templates/, body: [tpl({}), tpl({ name: "later", status: "PENDING" })] }]);
    panel();
    expect(await screen.findAllByTestId("wa-template-item")).toHaveLength(1);
    expect(calls.find((c) => c.url.pathname === "/whatsapp/templates")?.url.searchParams.get("accountId")).toBe("acc-1");
  });

  it("a template without variables is sent as just { name, languageCode }", async () => {
    mockApi([crm, { match: /^GET \/whatsapp\/templates/, body: [tpl({ name: "hello", bodyText: "Hello!", variables: [] })] }]);
    const onPick = vi.fn();
    panel(onPick);
    await userEvent.click(await screen.findByTestId("wa-template-item"));
    expect(onPick).toHaveBeenCalledWith({ ref: { name: "hello", languageCode: "en" }, preview: "Hello!" });
  });

  it("variables: Use is disabled until every field is filled; live preview; values sent in order", async () => {
    mockApi([crm, { match: /^GET \/whatsapp\/templates/, body: [tpl({})] }]);
    const onPick = vi.fn();
    panel(onPick);
    await userEvent.click(await screen.findByTestId("wa-template-item"));

    const use = screen.getByRole("button", { name: "Use this template" });
    expect(use).toBeDisabled();
    expect(screen.getByTestId("wa-template-preview")).toHaveTextContent("Hi {{1}}, your order {{2}} is ready.");

    await userEvent.type(screen.getByLabelText("Variable 1"), "Anna");
    expect(use).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Variable 2"), "A-17");
    expect(use).toBeEnabled();
    expect(screen.getByTestId("wa-template-preview")).toHaveTextContent("Hi Anna, your order A-17 is ready.");

    await userEvent.click(use);
    expect(onPick).toHaveBeenCalledWith({
      ref: { name: "order_update", languageCode: "en", variables: ["Anna", "A-17"] },
      preview: "Hi Anna, your order A-17 is ready.",
    });
  });

  it("named variables keep their order; an IMAGE header needs a public https URL", async () => {
    mockApi([
      crm,
      {
        match: /^GET \/whatsapp\/templates/,
        body: [
          tpl({
            name: "promo",
            bodyText: "Hello {{first_name}}, code {{code}}",
            variables: ["first_name", "code"],
            variableFormat: "named",
            headerFormat: "IMAGE",
          }),
        ],
      },
    ]);
    const onPick = vi.fn();
    panel(onPick);
    await userEvent.click(await screen.findByTestId("wa-template-item"));
    await userEvent.type(screen.getByLabelText("Variable first_name"), "Bob");
    await userEvent.type(screen.getByLabelText("Variable code"), "X9");
    const use = screen.getByRole("button", { name: "Use this template" });
    expect(use).toBeDisabled(); // header media missing
    await userEvent.type(screen.getByLabelText("Header media (public https URL)"), "http://insecure.example/a.png");
    expect(use).toBeDisabled(); // http is not accepted
    await userEvent.clear(screen.getByLabelText("Header media (public https URL)"));
    await userEvent.type(screen.getByLabelText("Header media (public https URL)"), "https://cdn.example/a.png");
    expect(use).toBeEnabled();
    await userEvent.click(use);
    expect(onPick.mock.calls[0][0].ref).toEqual({
      name: "promo",
      languageCode: "en",
      variables: ["Bob", "X9"],
      headerMediaUrl: "https://cdn.example/a.png",
    });
  });

  it("the Back button returns to the list", async () => {
    mockApi([crm, { match: /^GET \/whatsapp\/templates/, body: [tpl({})] }]);
    panel();
    await userEvent.click(await screen.findByTestId("wa-template-item"));
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByTestId("wa-template-item")).toBeInTheDocument();
  });
});

describe("chat picker GIF tab (canSendGif)", () => {
  it("is hidden when the channel cannot send GIFs", () => {
    mockApi([]);
    renderChat(<ChatPicker canSendSticker canSendGif={false} onEmoji={() => {}} onSticker={() => {}} onGif={() => {}} />);
    expect(screen.queryByRole("tab", { name: "GIFs" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Stickers" })).toBeInTheDocument();
  });

  it("shows trending GIFs and sends the mp4 URL", async () => {
    const { calls } = mockApi([
      {
        match: /^GET \/gifs\/trending/,
        body: {
          items: [{ id: "g1", previewUrl: "https://media.giphy.com/p.gif", url: "https://media.giphy.com/u.gif", mp4Url: "https://media.giphy.com/v.mp4", width: 200, height: 100 }],
          next: null,
        },
      },
    ]);
    const onGif = vi.fn();
    renderChat(<ChatPicker canSendSticker={false} canSendGif onEmoji={() => {}} onSticker={() => {}} onGif={onGif} />);
    await userEvent.click(screen.getByRole("tab", { name: "GIFs" }));
    await userEvent.click(await screen.findByTestId("gif-item"));
    expect(onGif).toHaveBeenCalledWith("https://media.giphy.com/v.mp4");
    expect(calls.some((c) => c.url.pathname === "/gifs/trending")).toBe(true);
  });

  it("gifs_not_configured (422) shows a calm unavailable state", async () => {
    mockApi([{ match: /^GET \/gifs\/trending/, status: 422, body: { statusCode: 422, message: { code: "gifs_not_configured", message: "x" } } }]);
    renderChat(<ChatPicker canSendSticker={false} canSendGif onEmoji={() => {}} onSticker={() => {}} onGif={() => {}} />);
    await userEvent.click(screen.getByRole("tab", { name: "GIFs" }));
    expect(await screen.findByText("GIFs are unavailable right now.")).toBeInTheDocument();
  });
});

describe("composer: WhatsApp 24 h window", () => {
  const caps: ChannelCapabilitiesDto = {
    channel: "Whatsapp",
    canEditLocal: true,
    canDeleteLocal: true,
    canEditForCustomer: false,
    canDeleteForCustomer: false,
    canReact: true,
    canReply: true,
    canPin: true,
    canForward: true,
    canSendSticker: true,
    canSendVoice: true,
    canSendImage: true,
    canSendVideo: true,
    canSendFile: true,
    maxFileSizeMb: 100,
    hasMessagingWindow: true,
    canSendGif: false,
  };
  const conv = (windowExpiresAt: string | null): ConversationDto => ({
    id: "c1",
    channel: "Whatsapp",
    channelAccountId: "acc-1",
    contactId: "k1",
    isLinked: true,
    displayName: "Anna",
    username: null,
    avatarUrl: null,
    isVerified: false,
    lastMessagePreview: null,
    lastMessageAt: null,
    lastMessageDirection: null,
    lastMessageStatus: null,
    lastInboundAt: null,
    unreadCount: 0,
    isArchived: false,
    assignedUserId: null,
    assignedUserName: null,
    windowExpiresAt,
    createdAt: new Date().toISOString(),
  });
  const renderComposer = (c: ConversationDto) =>
    renderChat(
      <Composer
        conversation={c}
        capabilities={caps}
        theme={CHANNEL_THEME.Whatsapp}
        replyTo={null}
        editing={null}
        insertText={null}
        onCancelReply={() => {}}
        onCancelEdit={() => {}}
        onSubmitEdit={async () => true}
      />
    );

  it("closed window: banner, input locked to templates, send disabled", async () => {
    mockApi([{ match: /^GET \/templates/, body: [] }, { match: /^GET \/whatsapp\/templates/, body: [] }]);
    renderComposer(conv(new Date(Date.now() - 60_000).toISOString()));
    expect(screen.getByTestId("window-banner")).toHaveTextContent("The 24-hour window is closed");
    const input = screen.getByRole("textbox");
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute("placeholder", "Templates only — the 24-hour window is closed");
    expect(screen.getByRole("button", { name: "Use template" })).toBeInTheDocument();
  });

  it("no window info at all (no inbound message yet) is treated as closed", () => {
    mockApi([]);
    renderComposer(conv(null));
    expect(screen.getByRole("textbox")).toBeDisabled();
  });

  it("open window: shows the remaining time and the input is usable", () => {
    mockApi([]);
    renderComposer(conv(new Date(Date.now() + 5 * 3_600_000 + 30 * 60_000).toISOString()));
    expect(screen.getByTestId("window-banner")).toHaveTextContent(/24-hour window: 5h 2\dm left/);
    expect(screen.getByRole("textbox")).toBeEnabled();
  });

  it("closed window: picking an approved template with variables enables sending it", async () => {
    mockApi([
      { match: /^GET \/templates/, body: [] },
      { match: /^GET \/whatsapp\/templates/, body: [tpl({})] },
    ]);
    renderComposer(conv(null));
    await userEvent.click(screen.getByRole("button", { name: "Use template" }));
    await userEvent.click(await screen.findByTestId("wa-template-item"));
    await userEvent.type(screen.getByLabelText("Variable 1"), "Anna");
    await userEvent.type(screen.getByLabelText("Variable 2"), "A-17");
    await userEvent.click(screen.getByRole("button", { name: "Use this template" }));
    // the chosen template shows as a chip and the send button becomes available
    expect(await screen.findByText("WhatsApp: order_update (en)")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("send-button")).toBeEnabled());
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
  });
});

describe("composer look per channel", () => {
  it("WhatsApp composer is the pill with '+' on the left and a mic on the right", () => {
    mockApi([]);
    const conv = {
      id: "c1", channel: "Whatsapp", channelAccountId: "a", contactId: "k", isLinked: true, displayName: "Anna", username: null,
      avatarUrl: null, isVerified: false, lastMessagePreview: null, lastMessageAt: null, lastMessageDirection: null,
      lastMessageStatus: null, lastInboundAt: null, unreadCount: 0, isArchived: false, assignedUserId: null,
      assignedUserName: null, windowExpiresAt: new Date(Date.now() + 3_600_000).toISOString(), createdAt: new Date().toISOString(),
    } as ConversationDto;
    renderChat(
      <Composer
        conversation={conv}
        capabilities={{ channel: "Whatsapp", canSendVoice: true, canSendImage: true, canSendSticker: true, canSendFile: true, hasMessagingWindow: true } as ChannelCapabilitiesDto}
        theme={CHANNEL_THEME.Whatsapp}
        replyTo={null}
        editing={null}
        insertText={null}
        onCancelReply={() => {}}
        onCancelEdit={() => {}}
        onSubmitEdit={async () => true}
      />
    );
    const pill = screen.getByTestId("composer-pill");
    expect(pill).toHaveAttribute("data-variant", "wa");
    expect(screen.getByRole("button", { name: "Attach" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hold to record a voice message" })).toBeInTheDocument();
  });
});
