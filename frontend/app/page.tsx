"use client";

import "@/styles/pages/home.css";
import "@/styles/components/button.css";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { BackendNotice } from "@/components/ui/StateBlocks";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { checkBackendHealth } from "@/lib/apiClient";

const CIVIC_CATEGORIES = [
  {
    icon: "🛣️",
    title: "Road & Footpath Damage",
    description:
      "Potholes, damaged road surfaces, broken culverts, and unsafe pedestrian paths.",
    iconModifier: "road",
  },
  {
    icon: "💡",
    title: "Public Streetlights",
    description:
      "Non-functioning streetlights, exposed wiring, and poorly lit public junctions.",
    iconModifier: "light",
  },
  {
    icon: "💧",
    title: "Water Supply & Drainage",
    description:
      "Pipeline leaks, supply interruptions, blocked drains, and waterlogging.",
    iconModifier: "water",
  },
  {
    icon: "♻️",
    title: "Waste & Sanitation",
    description:
      "Missed waste collection, illegal dumping, and public sanitation concerns.",
    iconModifier: "waste",
  },
];

const PROCESS_STEPS = [
  {
    num: "01",
    title: "Report a Problem",
    description:
      "Describe the local issue, select its category, and specify the constituency, local body, and ward.",
  },
  {
    num: "02",
    title: "Jurisdiction Routing",
    description:
      "Complaints are routed to authorized personnel responsible for that department and area.",
  },
  {
    num: "03",
    title: "Track Real Progress",
    description:
      "Follow transparent status changes, inspection notes, and category-based resolution deadlines.",
  },
  {
    num: "04",
    title: "Accountable Oversight",
    description:
      "Constituency MLAs monitor overdue and unresolved complaints with full update history.",
  },
];

export default function HomePage() {
  const { isAuthenticated, role, dashboardPath } = useAuth();
  const [apiStatus, setApiStatus] = useState<{
    checked: boolean;
    reachable: boolean;
    message: string;
  }>({
    checked: false,
    reachable: false,
    message: "Checking API connection...",
  });

  useEffect(() => {
    let active = true;
    checkBackendHealth().then((result) => {
      if (!active) return;
      setApiStatus({
        checked: true,
        reachable: result.reachable,
        message: result.message,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const reportHref =
    isAuthenticated && role === "resident"
      ? "/resident/report"
      : isAuthenticated
      ? dashboardPath
      : "/auth/login?role=resident";

  return (
    <div className="ct-home">
      <PublicHeader />

      <main className="flex-1">
        <section className="ct-hero">
          <div className="ct-home-container ct-hero__grid">
            <div>
              <span className="ct-eyebrow">Kerala Community Governance</span>

              <h1 className="ct-hero__title">
                Your Community.
                <br />
                Your Voice.
                <br />
                <span className="ct-hero__accent">Real Progress.</span>
              </h1>

              <p className="ct-hero__desc">
                Report local civic issues across Kerala&apos;s wards, municipalities,
                panchayats, and constituencies. CivicTrack connects residents with
                authorized department personnel and MLA oversight.
              </p>

              <div className="ct-hero__actions">
                <Link href={reportHref} className="ct-btn ct-btn--primary ct-btn--md">
                  ＋ Report a Problem
                </Link>
                <a href="#latest" className="ct-btn ct-btn--outline ct-btn--md">
                  Explore Public Issues ↓
                </a>
              </div>

              <div className="ct-hero__trust">
                <span>✓ Ward-level location routing</span>
                <span>◷ Category-driven SLA deadlines</span>
                <span>⌂ Constituency MLA oversight</span>
              </div>
            </div>

            <div className="ct-hero-visual">
              <div className="ct-hero-card">
                <div className="ct-hero-card__head">
                  <div>
                    <p className="text-sm font-bold text-[#173b57]">
                      CivicTrack Workflow
                    </p>
                    <p className="text-xs text-slate-500">
                      Role-based accountability
                    </p>
                  </div>
                  <Badge variant={apiStatus.reachable ? "green" : "amber"}>
                    {apiStatus.checked
                      ? apiStatus.reachable
                        ? "API Online"
                        : "API Offline"
                      : "Checking API"}
                  </Badge>
                </div>

                <div className="ct-hero-card__steps">
                  <div className="ct-hero-step">
                    <span className="ct-hero-step__num ct-hero-step__num--teal">
                      1
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#173b57]">
                        Residents submit verified issues
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Constituency → Local Body → Ward hierarchy
                      </p>
                    </div>
                  </div>
                  <div className="ct-hero-step">
                    <span className="ct-hero-step__num ct-hero-step__num--blue">
                      2
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#173b57]">
                        Department personnel act within jurisdiction
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Transparent status log & deadline tracking
                      </p>
                    </div>
                  </div>
                  <div className="ct-hero-step">
                    <span className="ct-hero-step__num ct-hero-step__num--purple">
                      3
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#173b57]">
                        MLAs & Admins govern approvals & oversight
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Verified officials & audit-ready history
                      </p>
                    </div>
                  </div>
                </div>

                <div className="ct-hero-card__foot">
                  Backend: {apiStatus.message}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="ct-home-container pt-10">
          <div className="ct-cta-strip">
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">
                Something needs attention in your locality?
              </h2>
              <p className="ct-cta-strip__sub">
                Sign in or create a resident account to submit a report and follow every update.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={reportHref} className="ct-cta-strip__primary">
                Report a Problem →
              </Link>
              {!isAuthenticated && (
                <Link href="/auth/register" className="ct-cta-strip__secondary">
                  Create Account
                </Link>
              )}
            </div>
          </div>
        </section>

        <section id="latest" className="ct-home-container py-14">
          <div className="mb-6">
            <h2 className="ct-section-title">
              Recent Public Issues & Location Explorer
            </h2>
            <p className="ct-section-sub">
              Public complaint listings and Kerala jurisdiction filters populate directly from backend APIs.
            </p>
          </div>

          <BackendNotice
            title="Public issue and platform statistics endpoints are not yet available"
            description="Location lookups are available from the backend. No mock complaints or fabricated platform statistics are displayed; this section will show live issue listings and counts once their public endpoints are implemented."
            missingEndpoints={[
              "GET /api/public/issues",
              "GET /api/public/stats",
            ]}
          />
        </section>

        <section id="categories" className="ct-categories-section">
          <div className="ct-home-container">
            <div className="mb-8">
              <h2 className="ct-section-title">What Can You Report?</h2>
              <p className="ct-section-sub">
                Active categories and their exact resolution SLA deadlines are configured per department in the database.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CIVIC_CATEGORIES.map((cat) => (
                <Card key={cat.title} className="p-5">
                  <div
                    className={`ct-category-icon ct-category-icon--${cat.iconModifier}`}
                  >
                    {cat.icon}
                  </div>
                  <h3 className="text-base font-bold text-[#173b57]">
                    {cat.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {cat.description}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="ct-home-container py-14">
          <div className="mb-8">
            <h2 className="ct-section-title">How CivicTrack Works</h2>
            <p className="ct-section-sub">
              A structured workflow from resident submission to verified resolution.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((step) => (
              <Card key={step.num} className="p-5">
                <div className="ct-step-num">{step.num}</div>
                <h3 className="text-base font-bold text-[#173b57]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {step.description}
                </p>
              </Card>
            ))}
          </div>
        </section>

        <section id="about" className="ct-home-container pb-8">
          <div className="ct-about-box">
            <h2 className="text-2xl font-extrabold leading-tight text-[#173b57] sm:text-3xl">
              Built for Transparent Local Governance in Kerala
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              CivicTrack enforces strict role boundaries across Residents,
              Department Personnel, MLAs (Authorized Officials), and Platform
              Administrators—preserving complete complaint histories and
              jurisdiction accountability.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <h3 className="text-base font-bold text-[#173b57]">Residents</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Submit local issues, monitor timelines, and track every official update.
              </p>
              <Link href="/auth/register?role=resident" className="ct-portal-link">
                Register as Resident →
              </Link>
            </Card>
            <Card className="p-5">
              <h3 className="text-base font-bold text-[#173b57]">
                Authorized Personnel
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Handle assigned complaints strictly within approved department and ward/local-body scope.
              </p>
              <Link href="/auth/register?role=authorized" className="ct-portal-link">
                Apply as Personnel →
              </Link>
            </Card>
            <Card className="p-5">
              <h3 className="text-base font-bold text-[#173b57]">
                Authorized Officials (MLAs)
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Monitor constituency complaint resolution, overdue cases, and personnel requests.
              </p>
              <Link
                href="/auth/register?role=authorized_official"
                className="ct-portal-link"
              >
                Request MLA Account →
              </Link>
            </Card>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
