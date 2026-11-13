import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { vi } from "vitest";
import { makeStore } from "@/store/store";
import { setCredentials } from "@/store/authSlice";
import type { User } from "@/types/api";
import chatMessages from "@/messages/chat/en.json";
import enMessages from "@/messages/en.json";

export type Route = {
  /** Matches `METHOD /path?query` of the request, e.g. "GET /conversations". */
  match: RegExp;
  status?: number;
  body: unknown | ((req: { url: URL; method: string; body: unknown }) => unknown);
};

/** Real Redux store + RTK Query endpoints; only `fetch` is replaced by the given fixture routes. */
export function mockApi(routes: Route[]) {
  const calls: { method: string; url: URL; body: unknown }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : null;
    const url = new URL(req ? req.url : String(input), "http://api.test");
    const method = (req?.method ?? init?.method ?? "GET").toUpperCase();
    let body: unknown = null;
    try {
      const raw = req ? await req.clone().text() : (init?.body as string | undefined);
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }
    calls.push({ method, url, body });
    const key = `${method} ${url.pathname}${url.search}`;
    const route = routes.find((r) => r.match.test(key));
    if (!route) {
      return new Response(JSON.stringify({ statusCode: 404, message: "not mocked: " + key }), {
        status: 404,
        headers: { "content-type": "application/json" },
      });
    }
    const payload = typeof route.body === "function" ? (route.body as (r: unknown) => unknown)({ url, method, body }) : route.body;
    return new Response(JSON.stringify(payload), {
      status: route.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

export function renderChat(ui: ReactElement, role: User["role"] = "Owner") {
  const store = makeStore();
  // Chat controls follow the user's permissions; by default render as an Owner (who holds everything).
  store.dispatch(
    setCredentials({
      accessToken: "t",
      user: { id: "me", companyId: "c1", name: "Me", email: "me@x.test", role } as User,
    })
  );
  const utils = render(
    <Provider store={store}>
      <NextIntlClientProvider locale="en" messages={{ chat: chatMessages, topbar: enMessages.topbar }}>
        {ui}
      </NextIntlClientProvider>
    </Provider>
  );
  return { store, ...utils };
}
