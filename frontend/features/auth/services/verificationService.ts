import { apiRequest } from "@/lib/apiClient";
import type {
  SendVerificationRequest,
  SendVerificationResponse,
  VerifyRegistrationRequest,
  VerifyRegistrationResponse,
} from "@/types";

const PENDING_VERIFICATION_KEY = "civictrack_pending_verification";
const PENDING_VERIFICATION_EVENT = "civictrack-pending-verification-change";

export interface PendingVerificationContacts extends SendVerificationRequest {
  codesSent: boolean;
}

function notifyPendingVerificationChange(): void {
  window.dispatchEvent(new Event(PENDING_VERIFICATION_EVENT));
}

export function savePendingVerificationContacts(
  contacts: SendVerificationRequest
): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(
    PENDING_VERIFICATION_KEY,
    JSON.stringify({ ...contacts, codesSent: false })
  );
  notifyPendingVerificationChange();
}

export function parsePendingVerificationContacts(
  raw: string | null | undefined
): PendingVerificationContacts | null {
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("email" in parsed) ||
    typeof parsed.email !== "string" ||
    !("codesSent" in parsed) ||
    typeof parsed.codesSent !== "boolean"
  ) {
    return null;
  }

  return {
    email: parsed.email,
    codesSent: parsed.codesSent,
  };
}

export function subscribeToPendingVerification(
  onStoreChange: () => void
): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(PENDING_VERIFICATION_EVENT, onStoreChange);
  return () =>
    window.removeEventListener(PENDING_VERIFICATION_EVENT, onStoreChange);
}

export function getPendingVerificationSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(PENDING_VERIFICATION_KEY);
}

export function getServerPendingVerificationSnapshot(): undefined {
  return undefined;
}

export function getPendingVerificationContacts():
  | PendingVerificationContacts
  | null {
  if (typeof window === "undefined") return null;
  return parsePendingVerificationContacts(
    window.sessionStorage.getItem(PENDING_VERIFICATION_KEY)
  );
}

export function markPendingVerificationCodesSent(): void {
  const pending = getPendingVerificationContacts();
  if (pending) {
    window.sessionStorage.setItem(
      PENDING_VERIFICATION_KEY,
      JSON.stringify({ ...pending, codesSent: true })
    );
    notifyPendingVerificationChange();
  }
}

export function clearPendingVerificationContacts(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(PENDING_VERIFICATION_KEY);
  notifyPendingVerificationChange();
}

export function sendVerificationCodes(
  request: SendVerificationRequest
): Promise<SendVerificationResponse> {
  return apiRequest<SendVerificationResponse>("/auth/verification/send", {
    method: "POST",
    body: request,
    auth: false,
  });
}

export function resendVerificationCode(
  request: SendVerificationRequest
): Promise<SendVerificationResponse> {
  return apiRequest<SendVerificationResponse>("/auth/verification/resend", {
    method: "POST",
    body: request,
    auth: false,
  });
}

export function verifyRegistration(
  request: VerifyRegistrationRequest
): Promise<VerifyRegistrationResponse> {
  return apiRequest<VerifyRegistrationResponse>("/auth/verification/verify", {
    method: "POST",
    body: request,
    auth: false,
  });
}
