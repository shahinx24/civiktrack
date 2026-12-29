import type { ReactNode } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import {
  DashboardShell,
  type DashboardNavItem,
} from "@/components/layout/DashboardShell";

const ADMIN_NAV: DashboardNavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: "▦" },
  { label: "Manage Officials", href: "/admin/officials", icon: "◫" },
  { label: "Official Requests", href: "/admin/requests", icon: "✓" },
  { label: "Platform Users", href: "/admin/users", icon: "♙" },
  { label: "Notifications", href: "/admin/notifications", icon: "♧" },
  { label: "Configuration", href: "/admin/config", icon: "⚙" },
];

export const instant = false;

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardShell
        workspaceLabel="Platform administration"
        navItems={ADMIN_NAV}
      >
        {children}
      </DashboardShell>
    </ProtectedRoute>
  );
}
