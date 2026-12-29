"use client";

import "@/styles/layouts/public-shell.css";
import "@/styles/components/button.css";
import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";

export function PublicHeader() {
  const { isAuthenticated, dashboardPath, account, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const navigation = [
    { href: "/", label: "Home" },
    { href: "/#latest", label: "Public issues" },
    { href: "/#categories", label: "Categories" },
    { href: "/#how-it-works", label: "How it works" },
  ];

  return (
    <header className="ct-public-header">
      <div className="ct-public-header__inner">
        <Link href="/" className="ct-brand">
          <span className="ct-brand__mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/></svg></span>
          CivicTrack
        </Link>

        <nav className="ct-public-nav">
          {navigation.map((item) => <Link key={item.href} href={item.href} aria-current={pathname === "/" && item.href === "/" ? "page" : undefined}>{item.label}</Link>)}
        </nav>

        <div className="ct-public-actions">
          {isAuthenticated ? (
            <>
              <Link href={dashboardPath} className="ct-btn ct-btn--primary ct-btn--md">
                {account?.name
                  ? `${account.name.split(" ")[0]} · Dashboard`
                  : "Go to Dashboard"}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="ct-btn ct-btn--outline ct-btn--md"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="ct-btn ct-btn--outline ct-btn--md">
                Login
              </Link>
              <Link href="/auth/register" className="ct-btn ct-btn--primary ct-btn--md">
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="ct-public-menu-btn"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="public-mobile-menu"
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>

      {menuOpen && (
        <div className="ct-public-mobile-drawer" id="public-mobile-menu">
          <nav>
            {navigation.map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</Link>)}
            <div className="ct-public-mobile-drawer__actions">
              {isAuthenticated ? (
                <>
                  <Link
                    href={dashboardPath}
                    onClick={() => setMenuOpen(false)}
                    className="ct-btn ct-btn--primary ct-btn--md flex-1"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="ct-btn ct-btn--outline ct-btn--md"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/auth/login"
                    onClick={() => setMenuOpen(false)}
                    className="ct-btn ct-btn--outline ct-btn--md flex-1"
                  >
                    Login
                  </Link>
                  <Link
                    href="/auth/register"
                    onClick={() => setMenuOpen(false)}
                    className="ct-btn ct-btn--primary ct-btn--md flex-1"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
