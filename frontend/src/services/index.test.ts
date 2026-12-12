import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("service adapter selection", () => {
  it("selects HTTP services without demo shortcuts outside development", async () => {
    vi.stubEnv("VITE_API_MODE", "http");
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_SHOW_DEMO_ACCOUNTS", "false");

    const { apiMode, services } = await import("./index");

    expect(apiMode).toBe("http");
    expect(services.mode).toBe("http");
    expect("demoAccounts" in services).toBe(false);
  });
});
