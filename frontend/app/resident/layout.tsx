import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import {
  DashboardShell,
  type DashboardNavItem,
} from "@/components/layout/DashboardShell";

const RESIDENT_NAV: DashboardNavItem[] = [
  { label: "Dashboard", href: "/resident/dashboard", icon: "▦" },
  { label: "Report Problem", href: "/resident/report", icon: "＋" },
  { label: "My Complaints", href: "/resident/issues", icon: "▤" },
  { label: "Notifications", href: "/resident/notifications", icon: "♧" },
  { label: "My Profile", href: "/resident/profile", icon: "○" },
];

export const instant = false;

export default function ResidentLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={["resident"]}>
      <DashboardShell
        workspaceLabel="Resident workspace"
        navItems={RESIDENT_NAV}
      >
        {children}
      </DashboardShell>
    </ProtectedRoute>
  );
}
