import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  // Tests share one SQLite file, so run them one at a time
  workers: 1,
  // CI keeps an HTML report to upload when a test fails
  reporter: process.env.CI ? [["dot"], ["html", { open: "never" }]] : "list",
  expect: { timeout: 15_000 },
  timeout: 60_000, // the dev server compiles pages on first visit
  use: {
    baseURL: "http://localhost:3000",
    // A fake camera, so the face screens start without a webcam or a permission prompt
    launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
