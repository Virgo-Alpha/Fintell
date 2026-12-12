import { renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { useAuth } from "@/features/auth/AuthContext";
import { createMockServices } from "@/services/mock/mockServices";
import { renderWithProviders } from "@/test/test-utils";

function AuthProbe() {
  const auth = useAuth();
  return (
    <div>
      <output data-testid="auth-user">
        {auth.user?.username ?? "signed out"}
      </output>
      <button onClick={() => void auth.refreshUser()}>Refresh</button>
      <button onClick={() => void auth.logout().catch(() => undefined)}>
        Logout
      </button>
    </div>
  );
}

describe("authentication context edge cases", () => {
  it("requires the provider for useAuth", () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      "useAuth must be used within an AuthProvider",
    );
  });

  it("recovers current-user failures and clears context even when logout rejects", async () => {
    const user = userEvent.setup();
    const services = createMockServices({ latencyMs: 0 });
    await services.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    let shouldFail = false;
    services.auth.getCurrentUser = async () => {
      if (shouldFail) throw new Error("Session unavailable.");
      return {
        id: "elena",
        username: "elena_vance",
        email: "elena@example.test",
        display_name: "Elena Vance",
        bio: "",
        created_at: "2026-01-01T00:00:00Z",
      };
    };
    services.auth.logout = async () => {
      throw new Error("Logout request failed.");
    };

    renderWithProviders(<AuthProbe />, { services });
    expect(await screen.findByText("elena_vance")).toBeInTheDocument();
    shouldFail = true;
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth-user")).toHaveTextContent("signed out"),
    );

    shouldFail = false;
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth-user")).toHaveTextContent("elena_vance"),
    );
    await user.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth-user")).toHaveTextContent("signed out"),
    );
  });

  it("starts signed out when the initial session lookup fails", async () => {
    const services = createMockServices({ latencyMs: 0 });
    services.auth.getCurrentUser = async () => {
      throw new Error("Session lookup failed.");
    };
    renderWithProviders(<AuthProbe />, { services });
    await waitFor(() =>
      expect(screen.getByTestId("auth-user")).toHaveTextContent("signed out"),
    );
  });

  it("ignores pending session results after the provider unmounts", async () => {
    const services = createMockServices({ latencyMs: 0 });
    let finish!: () => void;
    services.auth.getCurrentUser = () =>
      new Promise((resolve) => {
        finish = () => resolve(null);
      });
    const view = renderWithProviders(<AuthProbe />, { services });
    view.unmount();
    finish();
    await Promise.resolve();
  });
});
