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
      <aside className="ct-sidebar">
        <Link href="/" className="ct-sidebar__brand">
          <span className="ct-brand__mark">⌖</span>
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
          <button type="button" onClick={logout} className="ct-sidebar__logout">
            <span aria-hidden="true">⎋</span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="ct-dash-main">
        <header className="ct-dash-topbar">
          <div className="ct-dash-topbar__left">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="ct-dash-topbar__menu-btn"
              aria-label="Toggle navigation menu"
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
              className="ct-btn ct-btn--outline ct-btn--sm md:hidden"
            >
              Logout
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="ct-mobile-drawer-nav">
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

      <nav aria-label="Mobile quick navigation" className="ct-mobile-bottom">
        {navItems.slice(0, 4).map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`ct-mobile-bottom__link ${
                active ? "ct-mobile-bottom__link--active" : ""
              }`.trim()}
            >
              <span className="ct-mobile-bottom__icon">{item.icon}</span>
              <span className="ct-mobile-bottom__label">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
