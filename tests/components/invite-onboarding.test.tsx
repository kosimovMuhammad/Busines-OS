import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import AcceptInvitePage from "@/app/[locale]/(auth)/accept-invite/page";
import WelcomePage from "@/app/[locale]/(onboarding)/welcome/page";
import { ageOn } from "@/lib/auth/age";
import type { User } from "@/types/api";
import { mockApi } from "./utils";

// Invite flow: email link -> /accept-invite (email + code) -> /welcome (name, phone, birth date, address,
// password) -> dashboard. Email, role and branch come from the invite and are only shown.

const replace = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => "/accept-invite",
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

const invited: User = {
  id: "u1", companyId: "c1", name: "sam", email: "sam@acme.test", role: "Sales", avatarUrl: null, coverUrl: null,
  status: "Active", hasPassword: false, isPlatformAdmin: false, lastLoginAt: null, createdAt: "", updatedAt: "",
  profileCompleted: false, branchId: "b1",
};

function renderWith(ui: React.ReactElement, user?: User) {
  const store = makeStore();
  if (user) store.dispatch(setCredentials({ accessToken: "t", user }));
  render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        {ui}
      </NextIntlClientProvider>
    </Provider>
  );
  return store;
}

beforeEach(() => replace.mockReset());
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("accept invite", () => {
  it("takes the email from the link, signs in with the code and goes to the profile form", async () => {
    window.history.replaceState(null, "", "/accept-invite?email=sam%40acme.test");
    const { calls } = mockApi([{ match: /^POST \/auth\/login-code$/, body: { accessToken: "a", user: invited } }]);
    const store = renderWith(<AcceptInvitePage />);

    expect(await screen.findByDisplayValue("sam@acme.test")).toBeInTheDocument();
    // six one-digit boxes: a pasted code fills them all, letters dropped
    await userEvent.click(screen.getByLabelText("Code from the email 1"));
    await userEvent.paste("12a3456");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/welcome"));
    expect(calls.find((c) => c.url.pathname === "/auth/login-code")?.body).toEqual({ email: "sam@acme.test", code: "123456" });
    expect(store.getState().auth.user?.id).toBe("u1");
  });

  it("a wrong code shows an error and stays on the page", async () => {
    window.history.replaceState(null, "", "/accept-invite?email=sam%40acme.test");
    mockApi([{ match: /^POST \/auth\/login-code$/, status: 401, body: { statusCode: 401, message: "Invalid or expired code" } }]);
    renderWith(<AcceptInvitePage />);

    await screen.findByDisplayValue("sam@acme.test");
    await userEvent.click(screen.getByLabelText("Code from the email 1"));
    await userEvent.paste("000000");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByText("The code is wrong or has expired. Ask for a new one.")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("welcome (complete profile)", () => {
  it("shows email, role and branch read-only, validates, saves and opens the dashboard", async () => {
    const { calls } = mockApi([
      { match: /^GET \/branches/, body: [{ id: "b1", name: "North", address: null, city: null, country: null }] },
      { match: /^POST \/users\/me\/complete-profile$/, body: { ...invited, name: "Samir Karimov", profileCompleted: true } },
    ]);
    const store = renderWith(<WelcomePage />, invited);

    expect(screen.getByText("sam@acme.test")).toBeInTheDocument();
    expect(await screen.findByText("North")).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue(""); // the email prefix placeholder is not offered as a name

    await userEvent.click(screen.getByRole("button", { name: "Save and start" }));
    expect(screen.getAllByText("Required").length).toBeGreaterThan(0);
    expect(calls.some((c) => c.url.pathname === "/users/me/complete-profile")).toBe(false);

    await userEvent.type(screen.getByLabelText("Full name"), "Samir Karimov");
    await userEvent.type(screen.getByLabelText("Phone number"), "+992 90 123 4567");
    await userEvent.type(screen.getByLabelText("Date of birth"), "1998-05-01");
    await userEvent.type(screen.getByLabelText("Address"), "Dushanbe, Rudaki 10");
    await userEvent.type(screen.getByLabelText("Password"), "s3cret-pass");
    await userEvent.type(screen.getByLabelText("Repeat password"), "s3cret-pass");
    await userEvent.click(screen.getByRole("button", { name: "Save and start" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
    expect(calls.find((c) => c.url.pathname === "/users/me/complete-profile")?.body).toEqual({
      name: "Samir Karimov", phone: "+992 90 123 4567", birthDate: "1998-05-01", address: "Dushanbe, Rudaki 10", password: "s3cret-pass",
    });
    expect(store.getState().auth.user?.profileCompleted).toBe(true);
  });

  it("refuses a too-young age and mismatching passwords before calling the API", async () => {
    const { calls } = mockApi([{ match: /^GET \/branches/, body: [] }]);
    renderWith(<WelcomePage />, invited);
    const recent = new Date();
    const tooYoung = `${recent.getFullYear() - 10}-01-01`;

    await userEvent.type(screen.getByLabelText("Full name"), "Sam");
    await userEvent.type(screen.getByLabelText("Phone number"), "+992901234567");
    await userEvent.type(screen.getByLabelText("Date of birth"), tooYoung);
    await userEvent.type(screen.getByLabelText("Address"), "Dushanbe");
    await userEvent.type(screen.getByLabelText("Password"), "s3cret-pass");
    await userEvent.type(screen.getByLabelText("Repeat password"), "other-pass");
    await userEvent.click(screen.getByRole("button", { name: "Save and start" }));

    expect(screen.getByText("Age must be between 14 and 100")).toBeInTheDocument();
    expect(screen.getByText("The passwords do not match")).toBeInTheDocument();
    expect(calls.some((c) => c.url.pathname === "/users/me/complete-profile")).toBe(false);
  });

  it("counts age in full years", () => {
    expect(ageOn("2000-06-15", new Date(2026, 5, 14))).toBe(25);
    expect(ageOn("2000-06-15", new Date(2026, 5, 15))).toBe(26);
    expect(ageOn("nope")).toBeNull();
  });
});

describe("session guard", () => {
  it("sends a signed-in person with an unfinished profile to /welcome and renders nothing else", async () => {
    const { SessionProvider } = await import("@/components/shared/session-provider");
    mockApi([]);
    renderWith(
      <SessionProvider>
        <p>dashboard content</p>
      </SessionProvider>,
      invited
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/welcome"));
    expect(screen.queryByText("dashboard content")).toBeNull();
  });
});
