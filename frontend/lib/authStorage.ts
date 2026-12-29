import type { AccountType, AppRole, AuthAdmin, AuthSession, AuthUser, JwtPayload } from "@/types";

const TOKEN_KEY = "token";
const SESSION_USER_KEY = "civictrack_account";
const SESSION_TYPE_KEY = "civictrack_account_type";
export const AUTH_CHANGE_EVENT = "civictrack-auth-change";

let cachedToken: string | null = null;
let cachedRawAccount: string | null = null;
let cachedSession: AuthSession | null = null;

function notifyAuthChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  return atob(padded);
}

export function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payloadJson = decodeBase64Url(parts[1]);
    const parsed = JSON.parse(payloadJson) as Partial<JwtPayload>;
    if (!parsed.id || !parsed.role || !parsed.accountType) {
      return null;
    }
    return parsed as JwtPayload;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) return true;
  if (!payload.exp) return false;
  return Date.now() >= payload.exp * 1000;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  if (isTokenExpired(token)) {
    clearAuthSession();
    return null;
  }
  return token;
}

export function saveAuthSession(
  token: string,
  accountType: AccountType,
  account: AuthUser | AuthAdmin
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(SESSION_TYPE_KEY, accountType);
  window.localStorage.setItem(
    SESSION_USER_KEY,
    JSON.stringify({
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      ...("accountStatus" in account
        ? {
            phone: account.phone,
            accountStatus: account.accountStatus,
            isEmailVerified: account.isEmailVerified,
            isPhoneVerified: account.isPhoneVerified,
          }
        : {}),
    })
  );
  cachedSession = null;
  notifyAuthChange();
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  const token = getStoredToken();
  if (!token) {
    cachedToken = null;
    cachedRawAccount = null;
    cachedSession = null;
    return null;
  }

  const rawAccount = window.localStorage.getItem(SESSION_USER_KEY);
  if (
    cachedSession &&
    cachedToken === token &&
    cachedRawAccount === rawAccount
  ) {
    return cachedSession;
  }

  const payload = decodeJwtPayload(token);
  if (!payload) {
    clearAuthSession();
    return null;
  }

  let account: AuthUser | AuthAdmin | null = null;
  try {
    if (rawAccount) {
      account = JSON.parse(rawAccount) as AuthUser | AuthAdmin;
    }
  } catch {
    account = null;
  }

  if (!account || account.role !== payload.role) {
    // Fall back safely to verified claims inside the JWT if display cache is missing or stale
    if (payload.accountType === "admin" && payload.role === "admin") {
      account = {
        id: payload.id,
        name: "Platform Admin",
        email: "",
        role: "admin",
      };
    } else if (payload.accountType === "user" && payload.role !== "admin") {
      account = {
        id: payload.id,
        name: "CivicTrack User",
        email: "",
        role: payload.role,
        accountStatus: "active",
        isEmailVerified: true,
        isPhoneVerified: false,
      };
    } else {
      clearAuthSession();
      return null;
    }
  }

  cachedToken = token;
  cachedRawAccount = rawAccount;
  cachedSession = {
    token,
    accountType: payload.accountType,
    account,
  };
  return cachedSession;
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(SESSION_USER_KEY);
  window.localStorage.removeItem(SESSION_TYPE_KEY);
  cachedToken = null;
  cachedRawAccount = null;
  cachedSession = null;
  notifyAuthChange();
}

export function getDashboardRoute(role: AppRole): string {
  switch (role) {
    case "admin":
      return "/admin/dashboard";
    case "resident":
      return "/resident/dashboard";
    case "authorized":
      return "/authorized/dashboard";
    case "authorized_official":
      return "/official/dashboard";
  }
}

export function getRoleLabel(role: AppRole): string {
  switch (role) {
    case "admin":
      return "Administrator";
    case "resident":
      return "Resident";
    case "authorized":
      return "Authorized Personnel";
    case "authorized_official":
      return "Authorized Official (MLA)";
  }
}
