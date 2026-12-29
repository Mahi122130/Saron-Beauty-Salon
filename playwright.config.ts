import { defineConfig, devices } from "@playwright/test";

const PORT = 3200;

// Each run keeps its own folder, so a later run cannot erase the trace of an earlier failure.
process.env.E2E_RUN ??= new Date().toISOString().replace(/[:.]/g, "-");

export default defineConfig({
  outputDir: `test-results/${process.env.E2E_RUN}`,
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0, // a flaky test is a problem to investigate
  workers: 3, // with four, a full run can make password checks take longer than a test waits
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "en-US", trace: "retain-on-failure" },
  projects: [
    { name: "setup", testMatch: "admin.setup.ts" },
    { name: "mobile", dependencies: ["setup"], use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    { name: "desktop", dependencies: ["setup"], use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "npx tsx --conditions=react-server tests/e2e/server.ts",
    url: `http://localhost:${PORT}/api/health`,
    env: { E2E_PORT: String(PORT) },
    timeout: 90_000,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
  },
});
