"use client";

import React from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import {
  DashboardShell,
  type DashboardNavItem,
} from "@/components/layout/DashboardShell";

const OFFICIAL_NAV: DashboardNavItem[] = [
  { label: "Dashboard", href: "/official/dashboard", icon: "▦" },
  { label: "Complaints", href: "/official/complaints", icon: "▤" },
  { label: "Personnel Approvals", href: "/official/approvals", icon: "✓" },
  { label: "Personnel", href: "/official/personnel", icon: "♙" },
  { label: "Constituency Reports", href: "/official/reports", icon: "▥" },
  { label: "Notifications", href: "/official/notifications", icon: "♧" },
];

export default function OfficialLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={["authorized_official"]}>
      <DashboardShell
        workspaceLabel="Constituency oversight"
        navItems={OFFICIAL_NAV}
      >
        {children}
      </DashboardShell>
    </ProtectedRoute>
  );
}
