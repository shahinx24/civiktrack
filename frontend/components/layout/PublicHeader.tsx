"use client";

import "@/styles/layouts/public-shell.css";
import "@/styles/components/button.css";
import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/features/auth/hooks/useAuth";

export function PublicHeader() {
  const { isAuthenticated, dashboardPath, account, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="ct-public-header">
      <div className="ct-public-header__inner">
        <Link href="/" className="ct-brand">
          <span className="ct-brand__mark">⌖</span>
          CivicTrack
        </Link>

        <nav className="ct-public-nav">
          <Link href="/">Home</Link>
          <Link href="/#latest">Public Issues</Link>
          <Link href="/#categories">Categories</Link>
          <Link href="/#how-it-works">How It Works</Link>
          <Link href="/#about">About</Link>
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
          aria-label="Toggle navigation menu"
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>

      {menuOpen && (
        <div className="ct-public-mobile-drawer">
          <nav>
            <Link href="/" onClick={() => setMenuOpen(false)}>
              Home
            </Link>
            <Link href="/#latest" onClick={() => setMenuOpen(false)}>
              Public Issues
            </Link>
            <Link href="/#categories" onClick={() => setMenuOpen(false)}>
              Categories
            </Link>
            <Link href="/#how-it-works" onClick={() => setMenuOpen(false)}>
              How It Works
            </Link>
            <Link href="/#about" onClick={() => setMenuOpen(false)}>
              About
            </Link>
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
