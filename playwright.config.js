// @ts-check
const { defineConfig, devices } = require("@playwright/test");
const PORT = 4173;

module.exports = defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: "cs-CZ", timezoneId: "Europe/Prague", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: { command: "node tests/e2e/server.js", url: `http://127.0.0.1:${PORT}/index.html`, reuseExistingServer: !process.env.CI, env: { PORT: String(PORT) } },
});
