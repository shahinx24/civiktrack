"use client";

import "@/styles/layouts/dashboard.css";
import "@/styles/layouts/sidebar.css";
import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getRoleLabel } from "@/lib/authStorage";
import { getInitials } from "@/utils/formatters";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: string;
}

interface DashboardShellProps {
  workspaceLabel: string;
  navItems: DashboardNavItem[];
  children: React.ReactNode;
}

function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

export function DashboardShell({
  workspaceLabel,
  navItems,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const { account, role, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const displayName = account?.name || "CivicTrack User";
  const roleLabel = role ? getRoleLabel(role) : "Account";

  return (
    <div className="ct-dash-shell">
        <aside className="ct-sidebar" aria-label={`${workspaceLabel} navigation`}>
        <Link href="/" className="ct-sidebar__brand">
          <span className="ct-brand__mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/></svg></span>
          CivicTrack
        </Link>

        <p className="ct-sidebar__section">{workspaceLabel}</p>

        <nav className="ct-sidebar__nav" aria-label={workspaceLabel}>
          {navItems.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`ct-sidebar__link ${
                  active ? "ct-sidebar__link--active" : ""
                }`.trim()}
                aria-current={active ? "page" : undefined}
              >
                <span className="ct-sidebar__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ct-sidebar__footer">
          <Link href="/" className="ct-sidebar__link">
            <span aria-hidden="true">↪</span>
            <span>Back to Website</span>
          </Link>
        </div>
      </aside>

      <div className="ct-dash-main">
        <header className="ct-dash-topbar">
          <div className="ct-dash-topbar__left">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="ct-dash-topbar__menu-btn"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="workspace-mobile-menu"
            >
              ☰
            </button>
            <span className="ct-dash-topbar__mobile-title">
              CivicTrack · {workspaceLabel}
            </span>
            <span className="ct-dash-topbar__desktop-label">
              {workspaceLabel}
            </span>
          </div>

          <div className="ct-dash-topbar__right">
            <div className="ct-user-chip">
              <div className="ct-avatar">{getInitials(displayName)}</div>
              <div className="ct-user-chip__details">
                <p className="ct-user-chip__name">{displayName}</p>
                <p className="ct-user-chip__role">{roleLabel}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className="ct-btn ct-btn--outline ct-btn--sm"
            >
              Logout
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="ct-mobile-drawer-nav" id="workspace-mobile-menu">
            <nav className="ct-sidebar__nav">
              {navItems.map((item) => {
                const active = isNavActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`ct-sidebar__link ${
                      active ? "ct-sidebar__link--active" : ""
                    }`.trim()}
                    aria-current={active ? "page" : undefined}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="ct-sidebar__link"
              >
                <span>↪</span>
                <span>Back to Website</span>
              </Link>
            </nav>
          </div>
        )}

        <main className="ct-dash-content">{children}</main>
      </div>

    </div>
  );
}
