import { defineConfig } from "vitest/config";

// Vitest is only for pure logic (lib/, no DOM). The UI is checked with Playwright on the build (e2e/).
export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname } },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
  },
});
