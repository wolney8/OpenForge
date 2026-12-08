import { defineConfig } from "@playwright/test";

const baseURL = process.env.OPENFORGE_CP117_BASE_URL ?? "http://127.0.0.1:3187";
const authURL = process.env.OPENFORGE_CP117_AUTH_URL ?? "http://127.0.0.1:9187/";
for (const url of [baseURL, authURL]) {
  const endpoint = new URL(url);
  if (endpoint.hostname !== "127.0.0.1" || ["3010", "8010"].includes(endpoint.port)) {
    throw new Error("FTP browser checks require disposable loopback endpoints");
  }
}

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "cp072-ftp-prize.spec.ts",
  workers: 1,
  retries: 0,
  use: { baseURL, viewport: { width: 1440, height: 900 }, trace: "off", video: "off", screenshot: "off" },
});
