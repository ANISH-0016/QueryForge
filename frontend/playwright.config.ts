import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";

const python = process.env.QUERYFORGE_PYTHON || "python";
export default defineConfig({
  testDir: "./tests",
  timeout: 30000,
  workers: 2,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5173",
    viewport: { width: 1440, height: 1000 },
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command:
        '"' +
        python +
        '" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000',
      cwd: resolve(".."),
      url: "http://127.0.0.1:8000/api/health",
      reuseExistingServer: !process.env.CI,
      timeout: 45000,
    },
    {
      command: "npm run dev -- --port 5173 --strictPort",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: !process.env.CI,
      timeout: 45000,
    },
  ],
});
