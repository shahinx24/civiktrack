"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AUTH_CHANGE_EVENT,
  clearAuthSession,
  getAuthSession,
  getDashboardRoute,
} from "@/lib/authStorage";
import type { AppRole, AuthSession } from "@/types";

function subscribeToAuth(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(AUTH_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getClientSnapshot(): AuthSession | null {
  return getAuthSession();
}

function getServerSnapshot(): AuthSession | null {
  return null;
}

const subscribeReady = () => () => {};

export function useAuth() {
  const router = useRouter();
  const session = useSyncExternalStore(
    subscribeToAuth,
    getClientSnapshot,
    getServerSnapshot
  );
  const ready = useSyncExternalStore(
    subscribeReady,
    () => true,
    () => false
  );

  const logout = useCallback(() => {
    clearAuthSession();
    router.push("/auth/login");
  }, [router]);

  const role: AppRole | null = session?.account.role ?? null;
  const dashboardPath = role ? getDashboardRoute(role) : "/auth/login";

  return {
    session,
    account: session?.account ?? null,
    accountType: session?.accountType ?? null,
    role,
    isAuthenticated: Boolean(session?.token),
    ready,
    dashboardPath,
    logout,
  };
}
