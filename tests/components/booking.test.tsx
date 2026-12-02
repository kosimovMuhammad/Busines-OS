import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import enMessages from "@/messages/en.json";
import { PublicBooking } from "@/components/booking/public-booking";
import { BookingPagesContent } from "@/components/booking/booking-pages-content";
import { bookingProblems } from "@/components/booking/booking-page-sheet";
import type { User } from "@/types/api";
import { mockApi } from "./utils";

// Online booking: the client's page (service, day, time, details) and the team's setup.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/booking",
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
afterEach(() => vi.unstubAllGlobals());

const page = {
  title: "Book a consultation", description: null, location: "Dushanbe, Rudaki 10", color: "#8B1E1E", companyName: "Acme", timezone: "Asia/Dushanbe",
  services: [{ id: "s1", name: "Consultation", durationMinutes: 60, price: "150" }, { id: "s2", name: "Quick call", durationMinutes: 15, price: null }],
  staff: [{ id: "u1", name: "Aziz" }, { id: "u2", name: "Bahrom" }],
  days: ["2026-11-23", "2026-11-24"],
};
const slots = [
  { start: "2026-11-23T04:00:00Z", time: "09:00", staffIds: ["u1", "u2"] },
  { start: "2026-11-23T04:30:00Z", time: "09:30", staffIds: ["u2"] },
];

function renderPublic() {
  return render(
    <NextIntlClientProvider locale="en" messages={{ publicBooking: enMessages.publicBooking }} timeZone="Asia/Dushanbe">
      <PublicBooking bookingKey="KEY" />
    </NextIntlClientProvider>
  );
}

describe("public booking page", () => {
  it("books a service at a free time and confirms it in the company's time", async () => {
    const { calls } = mockApi([
      { match: /^GET \/public\/booking\/KEY$/, body: page },
      { match: /^GET \/public\/booking\/KEY\/slots/, body: slots },
      { match: /^POST \/public\/booking\/KEY$/, body: { start: "2026-11-23T04:30:00Z", end: "2026-11-23T05:30:00Z", service: "Consultation", staff: "Bahrom", location: "Dushanbe, Rudaki 10" } },
    ]);
    const user = userEvent.setup();
    renderPublic();
    expect(await screen.findByRole("heading", { name: "Book a consultation" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Consultation/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/150 TJS/)).toBeInTheDocument();

    await user.click(await screen.findByRole("radio", { name: "09:30" }));
    const q = calls.find((c) => c.url.pathname.endsWith("/slots"))!.url.searchParams;
    expect([q.get("serviceId"), q.get("date"), q.get("staffId")]).toEqual(["s1", "2026-11-23", null]);
    // design A4: the chosen time turns into "Next", then the contact form
    await user.click(screen.getByRole("button", { name: "Next" }));

    await user.type(screen.getByLabelText(/Full name/), "Nigina");
    await user.type(screen.getByLabelText(/Phone/), "+992 90 000 00 01");
    await user.click(screen.getByRole("button", { name: "Book" }));

    expect(await screen.findByText("You are booked")).toBeInTheDocument();
    expect(screen.getByText("Bahrom", { selector: "dd" })).toBeInTheDocument();
    expect(screen.getByText(/09:30/)).toBeInTheDocument(); // 04:30 UTC shown in Dushanbe time
    const body = calls.find((c) => c.method === "POST")!.body as Record<string, unknown>;
    expect(body).toMatchObject({ serviceId: "s1", start: "2026-11-23T04:30:00Z", name: "Nigina", phone: "+992 90 000 00 01" });
    expect(body.staffId).toBeUndefined();
  });

  it("asks the server for one person's times, and reloads when the time was just taken", async () => {
    let slotCalls = 0;
    const { calls } = mockApi([
      { match: /^GET \/public\/booking\/KEY$/, body: page },
      { match: /^GET \/public\/booking\/KEY\/slots/, body: () => (++slotCalls, slots) },
      { match: /^POST \/public\/booking\/KEY$/, status: 409, body: { statusCode: 409, error: "Conflict", message: { code: "slot_taken", message: "gone" } } },
    ]);
    const user = userEvent.setup();
    renderPublic();
    await user.click(await screen.findByRole("radio", { name: "Bahrom" }));
    await waitFor(() => expect(calls.some((c) => c.url.searchParams.get("staffId") === "u2")).toBe(true));
    await user.click(await screen.findByRole("radio", { name: "09:00" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.type(screen.getByLabelText(/Full name/), "Nigina");
    await user.type(screen.getByLabelText(/Phone/), "+992900000001");
    const before = slotCalls;
    await user.click(screen.getByRole("button", { name: "Book" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Someone just took this time");
    await waitFor(() => expect(slotCalls).toBeGreaterThan(before));
    expect(screen.queryByRole("button", { name: "Book" })).toBeNull();
  });

  it("says when the page is gone", async () => {
    mockApi([{ match: /^GET \/public\/booking\/KEY$/, status: 404, body: { statusCode: 404, message: "nope", error: "Not Found" } }]);
    renderPublic();
    expect(await screen.findByText("This booking page is no longer available.")).toBeInTheDocument();
  });
});

describe("booking setup", () => {
  it("checks the form before saving", () => {
    const base = {
      name: "x", title: "y", description: null, location: null, color: "#000000", staffUserIds: ["u1"], slotMinutes: 30, minNoticeMinutes: 60,
      maxDaysAhead: 30, dayStart: null, dayEnd: null, createDeal: false, tag: null, isActive: true,
    };
    const svc = [{ id: null, name: "Consultation", duration: "60", price: "" }];
    expect(bookingProblems(base, svc)).toEqual([]);
    expect(bookingProblems({ ...base, staffUserIds: [] }, svc)).toEqual(["staff"]);
    expect(bookingProblems(base, [{ ...svc[0], duration: "3" }])).toEqual(["services"]);
    expect(bookingProblems({ ...base, dayStart: "15:00", dayEnd: "10:00" }, svc)).toEqual(["hours"]);
  });

  it("lists pages with their upcoming bookings and creates one", async () => {
    const existing = {
      id: "p1", name: "Consultation booking", publicKey: "KEY", title: "Book", description: null, location: null, color: "#8B1E1E",
      staffUserIds: ["u1"], services: [{ id: "s1", name: "Consultation", durationMinutes: 60, price: "150" }], slotMinutes: 30,
      minNoticeMinutes: 60, maxDaysAhead: 30, dayStart: null, dayEnd: null, createDeal: false, tag: "booking", isActive: true, upcomingBookings: 3, createdAt: "2026-11-01T00:00:00Z",
    };
    const store = makeStore();
    store.dispatch(setCredentials({ accessToken: "t", user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role: "Owner" } as User }));
    const { calls } = mockApi([
      { match: /^GET \/booking-pages$/, body: [existing] },
      { match: /^GET \/booking-pages\/p1\/bookings$/, body: [{ meetingId: "m1", title: "Consultation: Nigina", startAt: "2026-11-23T04:00:00Z", endAt: "2026-11-23T05:00:00Z", staffId: "u1", staffName: "Aziz", contactId: "k1", contactName: "Nigina", phone: "+992900000001", status: "Scheduled" }] },
      { match: /^GET \/users$/, body: [{ id: "u1", name: "Aziz" }, { id: "u2", name: "Bahrom" }] },
      { match: /^POST \/booking-pages$/, body: { ...existing, id: "p2" } },
    ]);
    const user = userEvent.setup();
    render(
      <Provider store={store}>
        <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Asia/Dushanbe">
          <BookingPagesContent />
        </NextIntlClientProvider>
      </Provider>
    );
    await user.click(await screen.findByRole("button", { name: "3 upcoming bookings" }));
    expect(await screen.findByRole("link", { name: "Nigina" })).toHaveAttribute("href", "/contacts/k1");
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: /New page/ }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("button", { name: "Create" })).toBeDisabled(); // nobody picked yet
    await user.click(within(sheet).getByRole("checkbox", { name: "Bahrom" }));
    await user.click(within(sheet).getByRole("button", { name: "Create" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({
      name: "Consultation booking", staffUserIds: ["u2"], slotMinutes: 30, services: [{ id: null, name: "Consultation", durationMinutes: 60, price: null }],
    });
  });
});
