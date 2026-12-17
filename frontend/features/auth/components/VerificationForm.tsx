"use client";

import "@/styles/pages/auth.css";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { ErrorAlert, SuccessAlert } from "@/components/ui/StateBlocks";
import { AuthForm } from "@/features/auth/components/AuthForm";
import { AuthInput } from "@/features/auth/components/AuthInput";
import { ApiError } from "@/lib/apiClient";
import { getAuthSession, saveAuthSession } from "@/lib/authStorage";
import {
  clearPendingVerificationContacts,
  getPendingVerificationSnapshot,
  getServerPendingVerificationSnapshot,
  markPendingVerificationCodesSent,
  parsePendingVerificationContacts,
  sendVerificationCodes,
  subscribeToPendingVerification,
  verifyRegistration,
} from "@/features/auth/services/verificationService";
import { isValidEmail, isValidPhone } from "@/utils/validation";

const getRetryAfterSeconds = (error: unknown) => {
  if (!(error instanceof ApiError) || typeof error.data !== "object" || !error.data) {
    return 0;
  }
  return "retryAfterSeconds" in error.data &&
    typeof error.data.retryAfterSeconds === "number" &&
    error.data.retryAfterSeconds > 0
    ? error.data.retryAfterSeconds
    : 0;
};

export default function VerificationForm() {
  const pendingVerificationRaw = useSyncExternalStore(
    subscribeToPendingVerification,
    getPendingVerificationSnapshot,
    getServerPendingVerificationSnapshot
  );
  const pendingContacts = useMemo(
    () => parsePendingVerificationContacts(pendingVerificationRaw),
    [pendingVerificationRaw]
  );
  const [enteredEmail, setEnteredEmail] = useState("");
  const [enteredPhone, setEnteredPhone] = useState("");
  const [code, setCode] = useState("");
  const [codesSentAfterRequest, setCodesSentAfterRequest] = useState(false);
  const [verified, setVerified] = useState(false);
  const [verifiedFromRegistration, setVerifiedFromRegistration] =
    useState(false);
  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const autoSendStarted = useRef(false);
  const email = pendingContacts?.email ?? enteredEmail;
  const phone = pendingContacts?.phone ?? enteredPhone;
  const codesSent = Boolean(pendingContacts?.codesSent) || codesSentAfterRequest;
  const contactsReady = pendingVerificationRaw !== undefined;
  const contactsFromRegistration =
    Boolean(pendingContacts) || verifiedFromRegistration;

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(
      () => setResendSeconds((seconds) => Math.max(0, seconds - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const sendCodes = useCallback(async () => {
    setError("");
    setMessage("");
    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!isValidPhone(phone)) {
      setError("Enter a valid phone number.");
      return;
    }

    setLoading(true);
    try {
      const response = await sendVerificationCodes({ email, phone });
      setCodesSentAfterRequest(true);
      markPendingVerificationCodesSent();
      setCode("");
      setMessage(response.message);
      setResendSeconds(response.data?.resendAfterSeconds ?? 60);
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Unable to send verification codes."
      );
      setResendSeconds(getRetryAfterSeconds(sendError));
    } finally {
      setLoading(false);
    }
  }, [email, phone]);

  useEffect(() => {
    if (
      !pendingContacts ||
      pendingContacts.codesSent ||
      autoSendStarted.current
    ) {
      return;
    }
    autoSendStarted.current = true;
    void sendCodes();
  }, [pendingContacts, sendCodes]);

  const handleSendCodes = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendCodes();
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the six-digit verification code sent to your contacts.");
      return;
    }

    setLoading(true);
    try {
      const response = await verifyRegistration({
        email,
        phone,
        code,
      });

      setVerifiedFromRegistration(Boolean(pendingContacts));
      clearPendingVerificationContacts();
      const currentSession = getAuthSession();
      if (
        currentSession?.accountType === "user" &&
        "accountStatus" in currentSession.account
      ) {
        saveAuthSession(currentSession.token, "user", {
          ...currentSession.account,
          phone,
          isEmailVerified: true,
          isPhoneVerified: true,
        });
      }

      setVerified(true);
      setMessage(response.message);
    } catch (verifyError) {
      setError(
        verifyError instanceof Error
          ? verifyError.message
          : "Unable to verify your account."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = codesSent ? handleVerify : handleSendCodes;

  return (
    <AuthForm
      title="Verify your email and phone"
      description="One six-digit code verifies both your email and phone. It expires after 10 minutes."
      onSubmit={handleSubmit}
      footer={
        <p className="text-center text-sm text-slate-500">
          Return to{" "}
          <Link href="/auth/login" className="ct-auth-link">
            sign in
          </Link>
        </p>
      }
    >
      {error && <ErrorAlert message={error} />}
      {message && !verified && <SuccessAlert message={message} />}
      {verified && (
        <SuccessAlert
          message={
            message ||
            "Verification complete. You can now sign in if your account is active."
          }
        />
      )}

      {contactsReady && contactsFromRegistration ? (
        <p className="ct-auth-note">
          Using the email address and phone number from your registration.
        </p>
      ) : contactsReady ? (
        <>
          <AuthInput
            id="verification-email"
            label="Email Address"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEnteredEmail(event.target.value)}
            disabled={codesSent || verified}
            required
          />
          <AuthInput
            id="verification-phone"
            label="Phone Number"
            type="tel"
            autoComplete="tel"
            placeholder="+919876543210"
            value={phone}
            onChange={(event) => setEnteredPhone(event.target.value)}
            disabled={codesSent || verified}
            required
          />
        </>
      ) : (
        <p className="text-sm text-slate-500">Loading registration details...</p>
      )}

      {contactsReady && !verified && (
        <>
          <AuthInput
            id="verification-code"
            label="One-time verification code"
            hint="Enter the same six-digit code sent to your email and phone."
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) =>
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            required
          />
          {codesSent && (
            <Button
              type="button"
              variant="soft"
              fullWidth
              disabled={loading || resendSeconds > 0}
              onClick={() => void sendCodes()}
            >
              {resendSeconds > 0
                ? `Resend code in ${resendSeconds}s`
                : "Resend code"}
            </Button>
          )}
        </>
      )}

      {!verified && (
        <Button
          type="submit"
          loading={loading}
          disabled={
            !contactsReady || loading || (!codesSent && resendSeconds > 0)
          }
          fullWidth
        >
          {codesSent ? "Verify one-time code" : "Send verification code"}
        </Button>
      )}

      {verified && (
        <Link
          href="/auth/login"
          className="ct-btn ct-btn--primary ct-btn--md ct-btn--full"
        >
          Continue to Sign In
        </Link>
      )}
    </AuthForm>
  );
}
