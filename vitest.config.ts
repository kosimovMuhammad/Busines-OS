import { defineConfig } from "vitest/config";
import path from "node:path";

// Component tests (React Testing Library + jsdom). The node:test suite in tests/chat stays as is.
export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/components/**/*.test.tsx"],
    setupFiles: ["tests/components/setup.ts"],
    css: false,
    // First render of a heavy component can take a few seconds on a busy machine or a small CI runner.
    testTimeout: 15_000,
  },
});
