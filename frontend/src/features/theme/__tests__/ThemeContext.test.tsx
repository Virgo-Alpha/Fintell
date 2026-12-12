import { act, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useTheme } from "@/features/theme/ThemeContext";
import { renderWithProviders } from "@/test/test-utils";

function ThemeProbe() {
  const theme = useTheme();
  return (
    <div>
      <output data-testid="resolved-theme">{theme.resolvedTheme}</output>
      <button onClick={() => theme.setPreference("dark")}>Set dark</button>
      <button onClick={theme.toggleTheme}>Toggle</button>
    </div>
  );
}

describe("theme context edge cases", () => {
  it("requires the provider for useTheme", () => {
    expect(() => renderHook(() => useTheme())).toThrow(
      "useTheme must be used within a ThemeProvider",
    );
  });

  it("falls back when matchMedia or storage is unavailable and toggles both directions", async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    window.localStorage.setItem("fintell:theme", "invalid");
    const storageWrite = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("Storage unavailable.");
      });

    try {
      renderWithProviders(<ThemeProbe />);
      expect(screen.getByTestId("resolved-theme")).toHaveTextContent("light");
      await user.click(screen.getByRole("button", { name: "Set dark" }));
      expect(screen.getByTestId("resolved-theme")).toHaveTextContent("dark");
      await user.click(screen.getByRole("button", { name: "Toggle" }));
      expect(screen.getByTestId("resolved-theme")).toHaveTextContent("light");
      await user.click(screen.getByRole("button", { name: "Toggle" }));
      expect(screen.getByTestId("resolved-theme")).toHaveTextContent("dark");
    } finally {
      storageWrite.mockRestore();
      window.matchMedia = originalMatchMedia;
    }
  });

  it("tracks both system color-scheme changes", () => {
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (() => ({
      matches: false,
      media: "(prefers-color-scheme: dark)",
      onchange: null,
      addEventListener: (
        _type: string,
        listener: (event: MediaQueryListEvent) => void,
      ) => listeners.add(listener),
      removeEventListener: (
        _type: string,
        listener: (event: MediaQueryListEvent) => void,
      ) => listeners.delete(listener),
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      renderWithProviders(<ThemeProbe />);
      act(() =>
        listeners.forEach((listener) =>
          listener({ matches: true } as MediaQueryListEvent),
        ),
      );
      expect(screen.getByTestId("resolved-theme")).toHaveTextContent("dark");
      act(() =>
        listeners.forEach((listener) =>
          listener({ matches: false } as MediaQueryListEvent),
        ),
      );
      expect(screen.getByTestId("resolved-theme")).toHaveTextContent("light");
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
