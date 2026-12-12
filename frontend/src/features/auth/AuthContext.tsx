import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServices } from "@/features/services/ServicesContext";
import { postKeys } from "@/features/posts/hooks";
import type {
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  MessageResponse,
  RegisterPayload,
  UpdateProfilePayload,
} from "@/services";

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<AuthUser>;
  changePassword: (payload: ChangePasswordPayload) => Promise<MessageResponse>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const services = useServices();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearPrivateQueries = useCallback(() => {
    queryClient.removeQueries({ queryKey: postKeys.mineAll() });
    queryClient.removeQueries({ queryKey: postKeys.details() });
  }, [queryClient]);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const current = await services.auth.getCurrentUser();
      setUser(current);
      return current;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [services]);

  useEffect(() => {
    let active = true;
    services.auth
      .getCurrentUser()
      .then((current) => {
        if (active) setUser(current);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [services]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthUser> => {
      clearPrivateQueries();
      const authenticated = await services.auth.login(payload);
      setUser(authenticated);
      return authenticated;
    },
    [services, clearPrivateQueries],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthUser> => {
      clearPrivateQueries();
      const created = await services.auth.register(payload);
      setUser(created);
      return created;
    },
    [services, clearPrivateQueries],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await services.auth.logout();
    } finally {
      setUser(null);
      clearPrivateQueries();
    }
  }, [services, clearPrivateQueries]);

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload): Promise<AuthUser> => {
      const updated = await services.auth.updateProfile(payload);
      setUser(updated);
      queryClient.invalidateQueries({
        queryKey: ["authors", updated.username],
      });
      queryClient.invalidateQueries({ queryKey: postKeys.all });
      return updated;
    },
    [services, queryClient],
  );

  const changePassword = useCallback(
    async (payload: ChangePasswordPayload): Promise<MessageResponse> => {
      return services.auth.changePassword(payload);
    },
    [services],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      refreshUser,
    }),
    [
      user,
      isLoading,
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
