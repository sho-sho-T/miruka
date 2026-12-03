import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Miniflare（D1）の起動に時間がかかることがある
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
