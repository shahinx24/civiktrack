"use client";

import React from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import {
  DashboardShell,
  type DashboardNavItem,
} from "@/components/layout/DashboardShell";

const AUTHORIZED_NAV: DashboardNavItem[] = [
  { label: "Dashboard", href: "/authorized/dashboard", icon: "▦" },
  { label: "Assigned Cases", href: "/authorized/complaints", icon: "▤" },
  { label: "Update History", href: "/authorized/history", icon: "◷" },
  { label: "Notifications", href: "/authorized/notifications", icon: "♧" },
  { label: "Profile", href: "/authorized/profile", icon: "○" },
];

export default function AuthorizedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={["authorized"]}>
      <DashboardShell
        workspaceLabel="Department workspace"
        navItems={AUTHORIZED_NAV}
      >
        {children}
      </DashboardShell>
    </ProtectedRoute>
  );
}
