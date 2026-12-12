import { useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, Moon, PenLine, Search, Sun, X } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useTheme } from "@/features/theme/ThemeContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

function Wordmark() {
  return (
    <Link
      to="/"
      className="font-display text-[1.7rem] font-semibold leading-none tracking-tight"
      data-testid="link-home"
    >
      Fintell<span className="text-primary">.</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    setMobileOpen(false);
    navigate(q ? `/?q=${encodeURIComponent(q)}` : "/");
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate("/");
  };

  const next = encodeURIComponent(`${location.pathname}${location.search}`);
  const navCls = ({ isActive }: { isActive: boolean }) =>
    cn(
      "text-sm transition-colors hover:text-foreground",
      isActive ? "text-foreground" : "text-muted-foreground",
    );

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 sm:px-8">
          <Wordmark />
          <form
            onSubmit={submitSearch}
            role="search"
            className="hidden flex-1 md:block md:max-w-xs"
          >
            <label htmlFor="shell-search" className="sr-only">
              Search articles
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="shell-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Fintell"
                className="h-9 w-full rounded-full border-0 bg-muted pl-9 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                data-testid="input-shell-search"
              />
            </div>
          </form>
          <nav
            aria-label="Primary"
            className="ml-auto hidden items-center gap-5 md:flex"
          >
            {isAuthenticated ? (
              <>
                <NavLink
                  to="/write"
                  className={navCls}
                  data-testid="link-write"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <PenLine className="h-4 w-4" />
                    Write
                  </span>
                </NavLink>
                <NavLink
                  to="/my-posts"
                  className={navCls}
                  data-testid="link-my-posts"
                >
                  My Posts
                </NavLink>
              </>
            ) : (
              <NavLink
                to={`/login?next=${next}`}
                className={navCls}
                data-testid="link-login"
              >
                Sign in
              </NavLink>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              className="rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              data-testid="button-theme-toggle"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            {isAuthenticated && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Account menu"
                    className="flex h-9 w-9 items-center justify-center rounded-full border font-display text-sm font-semibold uppercase hover:border-foreground/40"
                    data-testid="button-account-menu"
                  >
                    {(user.display_name || user.username).charAt(0)}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="font-medium">
                      {user.display_name || user.username}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      @{user.username}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => navigate(`/authors/${user.username}`)}
                    data-testid="menu-profile"
                  >
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => navigate("/my-posts")}
                    data-testid="menu-my-posts"
                  >
                    My Posts
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => navigate("/settings")}
                    data-testid="menu-settings"
                  >
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => void handleLogout()}
                    data-testid="menu-logout"
                  >
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                asChild
                size="sm"
                className="rounded-full px-4"
                data-testid="link-register"
              >
                <Link to="/register">Get started</Link>
              </Button>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-1 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              className="rounded-full p-2 text-muted-foreground"
              data-testid="button-theme-toggle-mobile"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileOpen((o) => !o)}
              className="rounded-full p-2"
              data-testid="button-mobile-menu"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav
            id="mobile-nav"
            aria-label="Mobile"
            className="animate-rise border-t px-5 pb-6 pt-4 md:hidden"
          >
            <form onSubmit={submitSearch} role="search" className="mb-4">
              <label htmlFor="mobile-search" className="sr-only">
                Search articles
              </label>
              <input
                id="mobile-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Fintell"
                className="h-10 w-full rounded-md bg-muted px-4 text-sm outline-none focus:ring-2 focus:ring-ring"
                data-testid="input-mobile-search"
              />
            </form>
            <ul
              className="space-y-1 text-base"
              onClick={() => setMobileOpen(false)}
            >
              <li>
                <Link to="/" className="block py-2">
                  Home
                </Link>
              </li>
              {isAuthenticated && user ? (
                <>
                  <li>
                    <Link to="/write" className="block py-2">
                      Write
                    </Link>
                  </li>
                  <li>
                    <Link to="/my-posts" className="block py-2">
                      My Posts
                    </Link>
                  </li>
                  <li>
                    <Link
                      to={`/authors/${user.username}`}
                      className="block py-2"
                    >
                      Profile
                    </Link>
                  </li>
                  <li>
                    <Link to="/settings" className="block py-2">
                      Settings
                    </Link>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="block py-2 text-muted-foreground"
                    >
                      Sign out
                    </button>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to={`/login?next=${next}`} className="block py-2">
                      Sign in
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="block py-2 text-primary">
                      Get started
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
        )}
      </header>
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            <span className="font-display text-base font-semibold text-foreground">
              Fintell<span className="text-primary">.</span>
            </span>{" "}
            A quiet place for careful prose.
          </p>
          <p className="font-mono text-xs">
            Plain text. No tracking pixels. No hero images.
          </p>
        </div>
      </footer>
    </div>
  );
}
