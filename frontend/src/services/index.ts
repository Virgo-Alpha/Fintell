import type { ApiMode, BlogServices } from "./contracts";
import { createHttpServices } from "./http/httpServices";
import { SYNTHETIC_DEMO_CREDENTIALS } from "./mock/fixtures";
import { createMockServices } from "./mock/mockServices";

export * from "./contracts";

// Static check allows Vite to dead-code-eliminate the mock adapter when VITE_API_MODE=http.
export const apiMode: ApiMode =
  import.meta.env.VITE_API_MODE === "http" ? "http" : "mock";

const showLocalDemoAccounts =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === "true";

export const services: BlogServices = (() => {
  if (apiMode === "mock") return createMockServices();
  const httpServices = createHttpServices();
  return showLocalDemoAccounts
    ? { ...httpServices, demoAccounts: SYNTHETIC_DEMO_CREDENTIALS }
    : httpServices;
})();
