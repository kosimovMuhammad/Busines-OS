import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { NextStepCounters, NextStepLine, countNextSteps } from "@/components/deals/next-step";
import { DealNextStep } from "@/components/deals/detail/deal-next-step";
import type { Deal, User } from "@/types/api";
import { mockApi } from "./utils";

// Next step: card line, board counters that filter, and the block on the deal page.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/deals",
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
afterEach(() => vi.unstubAllGlobals());

const base = { id: "d1", contactId: "k1", title: "Deal", value: 0, currency: "TJS" } as Deal;
const yesterday = new Date(Date.now() - 86_400_000).toISOString();

function wrap(ui: React.ReactNode, role: User["role"] = "Owner") {
  const store = makeStore();
  store.dispatch(setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role } as User }));
  return render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
        {ui}
      </NextIntlClientProvider>
    </Provider>
  );
}

describe("next step on the board", () => {
  it("counts the deals that need attention and ignores planned and closed ones", () => {
    const deals = [
      { ...base, nextStepState: "none" },
      { ...base, nextStepState: "none" },
      { ...base, nextStepState: "overdue" },
      { ...base, nextStepState: "planned" },
      { ...base, nextStepState: "closed" },
    ] as Deal[];
    expect(countNextSteps(deals)).toEqual({ none: 2, overdue: 1, today: 0 });
  });

  it("a counter chip toggles its filter", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = wrap(<NextStepCounters counts={{ none: 2, overdue: 1, today: 0 }} value="" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: /Overdue/ }));
    expect(onChange).toHaveBeenLastCalledWith("overdue");

    rerender(
      <Provider store={makeStore()}>
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <NextStepCounters counts={{ none: 2, overdue: 1, today: 0 }} value="overdue" onChange={onChange} />
        </NextIntlClientProvider>
      </Provider>
    );
    expect(screen.getByRole("button", { name: /Overdue/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /Overdue/ }));
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("the card warns when nothing is planned and shows a late step", () => {
    wrap(
      <>
        <NextStepLine deal={{ ...base, nextStepState: "none" }} />
        <NextStepLine deal={{ ...base, nextStepState: "overdue", nextStep: { taskId: "t1", title: "Call back", dueDate: yesterday } }} />
        <NextStepLine deal={{ ...base, nextStepState: "closed" }} />
      </>
    );
    expect(screen.getByText("No next step")).toBeInTheDocument();
    expect(screen.getByText("Call back")).toBeInTheDocument();
    expect(screen.getByText(/1 d overdue/)).toBeInTheDocument();
  });
});

describe("next step on the deal page", () => {
  it("marks the step done and then asks for the next one", async () => {
    const { calls } = mockApi([
      { match: /^PATCH \/tasks\/t1\/status$/, body: { id: "t1", status: "Completed" } },
      { match: /^GET \/users/, body: [] },
      { match: /^GET \/contacts/, body: { data: [], total: 0, page: 1, limit: 200 } },
      { match: /^GET \/deals/, body: [] },
    ]);
    const user = userEvent.setup();
    wrap(<DealNextStep deal={{ ...base, nextStepState: "overdue", nextStep: { taskId: "t1", title: "Call back", dueDate: yesterday } }} canMutate />);

    expect(screen.getByText("Call back")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && c.url.pathname === "/tasks/t1/status")).toBe(true));
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ status: "Completed" });
    expect(toast.success).toHaveBeenCalled();
  });

  it("an open deal without a step shows the warning; a read-only user gets no buttons", () => {
    wrap(<DealNextStep deal={{ ...base, nextStepState: "none" }} canMutate={false} />, "ReadOnly");
    expect(screen.getByText(/Nothing is planned for this deal/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
