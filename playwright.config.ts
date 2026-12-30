import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 160000,
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "npm start -- -l 3000",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
  },
});
