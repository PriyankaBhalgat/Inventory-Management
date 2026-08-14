import { create } from "zustand";
import { apiFetch, setToken } from "@/lib/api";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (usernameOrEmail: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loadMe: () => Promise<void>;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,

  login: async (usernameOrEmail, password) => {
    const result = await apiFetch<{ data: { token: string; user: User } }>("/auth/login", {
      method: "POST",
      body: { usernameOrEmail, password },
    });
    setToken(result.data.token);
    set({ user: result.data.user, loading: false });
  },

  logout: async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setToken(null);
    set({ user: null });
  },

  loadMe: async () => {
    try {
      const result = await apiFetch<{ data: { user: User } }>("/auth/me");
      set({ user: result.data.user });
    } catch {
      set({ user: null });
    } finally {
      set({ loading: false });
    }
  },

  setUser: (user) => set({ user }),
}));

export function isSuperAdmin(user: User | null): boolean {
  return user?.role === "SUPER_ADMIN";
}

export function isManager(user: User | null): boolean {
  return user?.role === "DEPARTMENT_MANAGER" || user?.role === "SUPER_ADMIN";
}

export function canManageApprovals(user: User | null): boolean {
  return user?.role === "DEPARTMENT_MANAGER" || user?.role === "SUPER_ADMIN";
}