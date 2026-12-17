"use client";

import "@/styles/pages/auth.css";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/Input";
import { ErrorAlert } from "@/components/ui/StateBlocks";
import { ApiError } from "@/lib/apiClient";
import { getDashboardRoute, saveAuthSession } from "@/lib/authStorage";
import { validateLoginFields } from "@/utils/validation";
import { useAuth } from "../hooks/useAuth";
import { loginUser } from "../services/authService";
import { AuthForm } from "./AuthForm";
import { AuthInput } from "./AuthInput";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { ready, isAuthenticated, dashboardPath, account } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [error, setError] = useState("");
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [loading, setLoading] = useState(false);

  const sessionExpired = searchParams.get("reason") === "session_expired";

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setVerificationRequired(false);

    const errors = validateLoginFields({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      const response = await loginUser({ email: email.trim(), password });
      const accountObj =
        response.accountType === "admin" ? response.admin : response.user;

      if (!response.token || !accountObj) {
        setError("Invalid authentication response from server.");
        return;
      }

      saveAuthSession(response.token, response.accountType, accountObj);
      router.push(getDashboardRoute(accountObj.role));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again."
      );
      if (
        err instanceof ApiError &&
        err.status === 403 &&
        typeof err.data === "object" &&
        err.data !== null &&
        "code" in err.data &&
        err.data.code === "VERIFICATION_REQUIRED"
      ) {
        setVerificationRequired(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {ready && isAuthenticated && account && (
        <div className="ct-auth-session-banner">
          <span>
            Signed in as <strong>{account.name}</strong> ({account.role}).
          </span>
          <Link href={dashboardPath} className="ct-auth-link">
            Continue to Dashboard →
          </Link>
        </div>
      )}

      {sessionExpired && (
        <ErrorAlert message="Your session has expired or is no longer valid. Please sign in again." />
      )}

      <AuthForm
        title="Sign in to CivicTrack"
        description="Sign in with your email and password. CivicTrack will identify your account role and open the correct dashboard."
        onSubmit={handleLogin}
        footer={
          <div className="space-y-3">
            <div className="ct-auth-note">
              New to CivicTrack? Create a resident account to submit and track
              complaints.
            </div>
            <p className="text-center text-sm text-slate-500">
              Don&apos;t have an account?{" "}
              <Link
                href="/auth/register"
                className="ct-auth-link"
              >
                Create an account
              </Link>
            </p>
          </div>
        }
      >
        <AuthInput
          id="email"
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) {
              setFieldErrors((p) => ({ ...p, email: undefined }));
            }
          }}
          error={fieldErrors.email}
          required
        />

        <PasswordInput
          id="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((p) => ({ ...p, password: undefined }));
            }
          }}
          error={fieldErrors.password}
          required
        />

        {error && <ErrorAlert message={error} />}
        {verificationRequired && (
          <Link
            href="/auth/verify"
            className="ct-auth-link block text-center text-sm"
          >
            Verify your email and phone number
          </Link>
        )}

        <Button type="submit" loading={loading} fullWidth>
          {loading ? "Signing in..." : "Sign In →"}
        </Button>
      </AuthForm>
    </div>
  );
}
