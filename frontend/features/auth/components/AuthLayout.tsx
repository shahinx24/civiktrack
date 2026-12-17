import "@/styles/pages/auth.css";
import "@/styles/pages/home.css";
import React from "react";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  narrow?: boolean;
}

export function AuthLayout({
  title,
  subtitle,
  children,
  narrow = false,
}: AuthLayoutProps) {
  return (
    <div className="ct-auth-page">
      <PublicHeader />
      <main className="ct-auth-main">
        <div
          className={`ct-auth-wrapper ${
            narrow ? "ct-auth-wrapper--narrow" : ""
          }`.trim()}
        >
          <div className="ct-auth-head">
            <span className="ct-eyebrow">CivicTrack Portal</span>
            <h1 className="ct-auth-head__title">{title}</h1>
            <p className="ct-auth-head__subtitle">{subtitle}</p>
          </div>
          {children}
          <div className="mt-6 text-center">
            <Link href="/" className="ct-auth-back-link">
              ← Back to CivicTrack Home
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export default AuthLayout;
