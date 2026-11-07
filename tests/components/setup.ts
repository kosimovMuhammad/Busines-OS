process.env.NEXT_PUBLIC_API_URL = "http://api.test";
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => cleanup());

// jsdom lacks these browser APIs used by the chat components.
class IO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IO;
window.matchMedia =
  window.matchMedia ||
  ((q: string) =>
    ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }) as unknown as MediaQueryList);
Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});

// jsdom's AbortSignal is rejected by Node's (undici) Request, which RTK Query's fetchBaseQuery
// constructs: drop the signal (requests are served by the stubbed fetch anyway).
const NativeRequest = globalThis.Request;
globalThis.Request = class extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    if (init && "signal" in init) {
      const { signal, ...rest } = init;
      void signal;
      super(input, rest);
    } else super(input, init);
  }
} as typeof Request;
