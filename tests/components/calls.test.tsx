import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderChat } from "./utils";
import { CallButtons } from "@/components/calls/call-buttons";
import { visibleUsers } from "@/lib/users/e2e";
import { setCredentials } from "@/store/authSlice";

const startCall = vi.fn();
vi.mock("@/lib/calls/call-store", () => ({
  useCall: () => ({ state: { phase: "idle" }, startCall }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  startCall.mockClear();
});

const presence = (agentOnline: boolean) => [
  {
    match: /^GET \/presence\/users/,
    body: [
      { userId: "agent", name: "E2E Agent", isOnline: agentOnline, lastSeenAt: agentOnline ? null : "2026-11-07T10:00:00Z" },
      { userId: "me", name: "Me", isOnline: true, lastSeenAt: null },
    ],
  },
];

describe("CallButtons (presence decides)", () => {
  it("online colleague: both buttons enabled and the call starts for exactly that person", async () => {
    mockApi(presence(true));
    renderChat(<CallButtons userId="agent" name="E2E Agent" />);
    // presence loads asynchronously: the buttons re-render from disabled to enabled
    await waitFor(() => expect(screen.getByTestId("call-voice-agent")).toBeEnabled());
    await userEvent.click(screen.getByTestId("call-voice-agent"));
    expect(startCall).toHaveBeenCalledWith("agent", "E2E Agent", false);
    await userEvent.click(screen.getByTestId("call-video-agent"));
    expect(startCall).toHaveBeenLastCalledWith("agent", "E2E Agent", true);
  });

  it("offline colleague: disabled, nothing is started, tooltip text is offered", async () => {
    mockApi(presence(false));
    renderChat(<CallButtons userId="agent" name="E2E Agent" />);
    const voice = await screen.findByTestId("call-voice-agent");
    expect(voice).toBeDisabled();
    expect(screen.getByTestId("call-video-agent")).toBeDisabled();
    expect(screen.getAllByTestId("call-offline-hint").length).toBeGreaterThan(0);
    expect(screen.getByTestId("call-buttons-agent")).toHaveAttribute("data-online", "false");
    expect(startCall).not.toHaveBeenCalled();
  });

  it("you cannot call yourself (no buttons for your own user id)", async () => {
    mockApi(presence(true));
    const { store } = renderChat(<CallButtons userId="me" name="Me" />);
    store.dispatch(setCredentials({ accessToken: "t", user: { id: "me" } as never }));
    await waitFor(() => expect(screen.queryByTestId("call-buttons-me")).not.toBeInTheDocument());
  });
});

describe("e2e users are hidden from lists", () => {
  const users = [{ email: "a@x.com" }, { email: "e2e-owner@e2e.test" }, { email: "E2E-AGENT@E2E.TEST" }];
  it("hidden by default, shown with NEXT_PUBLIC_SHOW_E2E_USERS=true", () => {
    expect(visibleUsers(users, false)).toEqual([{ email: "a@x.com" }]);
    expect(visibleUsers(users, true)).toHaveLength(3);
  });
});
