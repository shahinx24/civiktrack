"use client";

import "@/styles/layouts/dashboard.css";
import "@/styles/components/button.css";
import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getDashboardRoute } from "@/lib/authStorage";
import type { AppRole } from "@/types";

interface ProtectedRouteProps {
  allowedRoles: AppRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: ProtectedRouteProps) {
  const router = useRouter();
  const { ready, isAuthenticated, role } = useAuth();

  useEffect(() => {
    if (!ready) return;

    if (!isAuthenticated || !role) {
      router.replace("/auth/login");
      return;
    }

    if (!allowedRoles.includes(role)) {
      router.replace(getDashboardRoute(role));
    }
  }, [ready, isAuthenticated, role, allowedRoles, router]);

  const canAccess = ready && isAuthenticated && role && allowedRoles.includes(role);

  return (
    <>
      {!canAccess && (
        <div className="ct-dash-guard-screen">
          <div className="ct-dash-guard-box">
            <div className="ct-spinner ct-spinner--lg" aria-hidden="true" />
            <p>Verifying your session...</p>
          </div>
        </div>
      )}
      <div hidden={!canAccess} aria-hidden={!canAccess}>
        {children}
      </div>
    </>
  );
}
