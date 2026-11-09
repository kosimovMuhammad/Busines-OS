import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import chatMessages from "@/messages/chat/en.json";
import { mockApi } from "./utils";
import { DetailsPanel } from "@/components/communications/details-panel";
import type { ConversationDto } from "@/lib/chat/types";
import type { User } from "@/types/api";

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/communications",
}));

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockClear();
});

const conversation = {
  id: "cv1",
  channel: "Telegram",
  channelAccountId: "a1",
  contactId: "k1",
  isLinked: true,
  displayName: "Anna Petrova",
  username: null,
  avatarUrl: null,
  isVerified: false,
  lastMessagePreview: "hi",
  lastMessageAt: null,
  lastMessageDirection: null,
  lastMessageStatus: null,
  lastInboundAt: null,
  unreadCount: 0,
  isArchived: false,
  assignedUserId: null,
  assignedUserName: null,
  windowExpiresAt: null,
  createdAt: "2026-11-01T10:00:00Z",
} as ConversationDto;

const stages = [
  { id: "s1", pipelineId: "p1", name: "Lead", order: 0, defaultProbability: 10, color: "#94a3b8", type: "Open", dealCount: 0 },
  { id: "s2", pipelineId: "p1", name: "Won", order: 1, defaultProbability: 100, color: "#22c55e", type: "Won", dealCount: 0 },
];

const deal = (over: Record<string, unknown>) => ({
  id: "d",
  companyId: "c1",
  contactId: "k1",
  title: "Deal",
  value: "100",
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
  stageColor: "#94a3b8",
  ...over,
});

const routes = () => [
  { match: /^GET \/contacts\/k1/, body: { id: "k1", firstName: "Anna", lastName: "Petrova", email: null, phone: null, tags: [] } },
  {
    match: /^GET \/deals\?/,
    body: [
      deal({ id: "d1", title: "Website", value: "5000" }),
      deal({ id: "d2", title: "Support plan", value: "900", stage: "Proposal", stageName: "Demo", stageColor: "#8b5cf6" }),
      deal({ id: "d3", title: "Old deal", stage: "Won", stageName: "Won", stageType: "Won", stageId: "s2" }),
    ],
  },
  { match: /^GET \/pipelines/, body: [{ id: "p1", name: "Sales", isDefault: true, order: 0, stages }] },
  { match: /^GET \/tasks/, body: [] },
  { match: /^GET \/meetings/, body: [] },
  { match: /^GET \/users/, body: [] },
  { match: /^GET \/presence/, body: [] },
];

function renderPanel(role: User["role"]) {
  const store = makeStore();
  store.dispatch(
    setCredentials({
      accessToken: "t",
      user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role } as User,
    })
  );
  render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={{ ...enMessages, chat: chatMessages, topbar: enMessages.topbar }}>
        <DetailsPanel conversation={conversation} onClose={vi.fn()} />
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("Communications details panel: deals", () => {
  it("lists every open deal of the contact with its pipeline stage, and skips closed ones", async () => {
    mockApi(routes());
    renderPanel("Owner");

    const cards = await screen.findAllByTestId("deal-card");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText("Website")).toBeInTheDocument();
    expect(within(cards[1]).getByText("Demo")).toBeInTheDocument(); // custom stage name, not the legacy enum
    expect(screen.queryByText("Old deal")).not.toBeInTheDocument();
  });

  it("opens the deal page from a card", async () => {
    mockApi(routes());
    renderPanel("Owner");

    await userEvent.click((await screen.findAllByTestId("deal-card"))[1]);
    expect(push).toHaveBeenCalledWith("/deals/d2");
  });

  it("Create deal opens the deal form with the contact already chosen", async () => {
    mockApi(routes());
    renderPanel("Owner");

    await userEvent.click(await screen.findByTestId("create-deal"));

    expect(await screen.findByText("New Deal")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /contact/i })).toHaveTextContent("Anna Petrova");
  });

  it("a ReadOnly user sees the deals but no Create deal button", async () => {
    mockApi(routes());
    renderPanel("ReadOnly");

    expect(await screen.findAllByTestId("deal-card")).toHaveLength(2);
    expect(screen.queryByTestId("create-deal")).not.toBeInTheDocument();
  });
});
