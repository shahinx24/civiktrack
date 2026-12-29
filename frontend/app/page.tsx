"use client";

import "@/styles/pages/home.css";
import "@/styles/components/button.css";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Badge, statusBadgeVariant, formatStatusLabel } from "@/components/ui/Badge";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { checkBackendHealth } from "@/lib/apiClient";
import { getPublicIssues, getPublicStats, type PublicIssue, type PublicStatsResponse } from "@/features/resident/services/publicService";

const categories = [
  { icon: "road", title: "Roads & footpaths", description: "Potholes, damaged surfaces, unsafe crossings and walkways." },
  { icon: "light", title: "Street lighting", description: "Outages, exposed wiring and poorly lit public spaces." },
  { icon: "water", title: "Water & drainage", description: "Leaks, interruptions, blocked drains and waterlogging." },
  { icon: "waste", title: "Waste & sanitation", description: "Missed collection, illegal dumping and public sanitation." },
];

const steps = [
  { title: "Tell us what happened", detail: "Add a description, category and location so the issue is easy to understand." },
  { title: "It reaches the right team", detail: "Your ward and department determine which authorized personnel receive the report." },
  { title: "Follow every update", detail: "See status changes, notes and progress in one clear history." },
  { title: "Keep progress visible", detail: "Authorized officials can oversee overdue work and accountable follow-through." },
];

function CategoryIcon({ name }: { name: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<string, ReactNode> = {
    road: <><path d="M8 20 10 4M16 20 14 4"/><path d="M12 6v2m0 4v2m0 4v2"/></>,
    light: <><path d="M9 18h6m-5 3h4m-2-19a6 6 0 0 0-3.5 10.9c.9.7 1.5 1.5 1.5 2.1h4c0-.6.6-1.4 1.5-2.1A6 6 0 0 0 12 2Z"/></>,
    water: <><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/><path d="M9 15a3 3 0 0 0 3 3"/></>,
    waste: <><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" {...common}>{paths[name]}</svg>;
}

export default function HomePage() {
  const { isAuthenticated, role, dashboardPath } = useAuth();
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);
  const [issues, setIssues] = useState<PublicIssue[]>([]);
  const [stats, setStats] = useState<PublicStatsResponse["data"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    checkBackendHealth().then((result) => { if (active) setApiReachable(result.reachable); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getPublicIssues(), getPublicStats()]).then(([issueResult, statsResult]) => {
      if (!active) return;
      setIssues(issueResult.data);
      setStats(statsResult.data);
      setError("");
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Could not load public data.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  const reportHref = isAuthenticated && role === "resident" ? "/resident/report" : isAuthenticated ? dashboardPath : "/auth/login?role=resident";

  return (
    <div className="ct-home">
      <PublicHeader />
      <main className="flex-1">
        <section className="ct-home-hero">
          <div className="ct-home-container ct-home-hero__inner">
            <div className="ct-home-hero__copy">
              <p className="ct-home-kicker"><span className="ct-live-dot" /> A clearer way to improve your neighbourhood</p>
              <h1>Local issues.<br /><span>Visible progress.</span></h1>
              <p className="ct-home-hero__description">Report a problem in your community and follow it from the right department to resolution.</p>
              <div className="ct-home-hero__actions">
                <Link href={reportHref} className="ct-btn ct-btn--primary ct-btn--md">Report a problem <span aria-hidden="true">↗</span></Link>
                <a href="#latest" className="ct-home-text-link">Explore public issues <span aria-hidden="true">↓</span></a>
              </div>
              <p className="ct-home-hero__trust"><span>Kerala-wide jurisdiction routing</span><span>Public status history</span><span>Official oversight</span></p>
            </div>

            <div className="ct-routing-visual" aria-label="Illustration of a report routed from a local ward to the responsible department">
              <div className="ct-routing-visual__top"><span>How to Report a Problem</span><span className="ct-routing-status"><i /> {apiReachable === null ? "Connecting" : apiReachable ? "Service online" : "Service unavailable"}</span></div>
              <div className="ct-routing-map" aria-hidden="true">
                <svg viewBox="0 0 480 250" role="presentation"><path className="ct-map-line" d="M18 82 93 42l78 25 58-42 84 36 65-19 84 41M14 159l68-33 61 29 72-36 66 29 61-42 52 17 75-28M46 226l46-58 81 11 56-31 66 37 74-25 61 35"/><path className="ct-map-route" d="M118 161c42-12 51-71 112-73s76 57 131 48"/></svg>
                <span className="ct-map-pin ct-map-pin--one"><b>01</b></span><span className="ct-map-pin ct-map-pin--two"><b>02</b></span><span className="ct-map-pin ct-map-pin--three"><b>03</b></span>
                <span className="ct-map-label ct-map-label--one">YOUR WARD</span><span className="ct-map-label ct-map-label--two">LOCAL BODY</span><span className="ct-map-label ct-map-label--three">DEPARTMENT</span>
              </div>
              <div className="ct-routing-visual__caption"><span className="ct-routing-visual__check">✓</span><div><strong>Sent to the right people</strong><small>Location and category guide the route</small></div><span className="ct-routing-visual__arrow">↗</span></div>
              <div className="ct-routing-visual__foot"><span>REPORT</span><i /><span>ROUTE</span><i /><span>RESOLVE</span></div>
            </div>
          </div>
          <div className="ct-home-container ct-home-hero__bottom"><span>Built for everyday civic participation</span><span>Designed around Kerala&apos;s local governance structure</span></div>
        </section>

        <section id="latest" className="ct-public-overview ct-home-container">
          <div className="ct-section-heading"><div><p className="ct-section-eyebrow">PUBLIC RECORD</p><h2>See what&apos;s moving</h2><p>Public reports make community needs and progress easier to follow.</p></div><Link href={reportHref} className="ct-home-text-link">Add a report <span aria-hidden="true">↗</span></Link></div>
          {loading ? <LoadingState message="Loading public issues and statistics..." /> : error ? <ErrorAlert message={error} onRetry={() => { setLoading(true); setRefreshKey((key) => key + 1); }} /> : <div className="ct-overview-layout">
            <div className="ct-issue-feed">
              <div className="ct-issue-feed__head"><h3>Recent public issues</h3><span>{issues.length} latest reports</span></div>
              {issues.length ? issues.slice(0, 6).map((issue) => <article className="ct-public-issue" key={issue._id}>
                {issue.images?.[0]?.url ? <Image src={issue.images[0].url} alt="" width={96} height={76} unoptimized className="ct-public-issue__image" /> : <span className="ct-public-issue__marker" aria-hidden="true"><CategoryIcon name="road" /></span>}
                <div className="ct-public-issue__body"><div className="ct-public-issue__meta"><span>{issue.categoryId?.name ?? "Civic issue"}</span><span className="ct-public-issue__dot">·</span><span>{issue.areaId?.name}{issue.areaId?.wardNumber ? ` / Ward ${issue.areaId.wardNumber}` : ""}</span></div><h4>{issue.title}</h4><p>{issue.description}</p><small>{issue.localBodyId?.name ? `${issue.localBodyId.name} · ` : ""}{new Date(issue.submittedAt).toLocaleDateString()}</small></div>
                <Badge variant={statusBadgeVariant(issue.status)}>{formatStatusLabel(issue.status)}</Badge>
              </article>) : <EmptyState title="No public issues yet" description="There are no issues to display right now." />}
              {issues.length > 6 && <Link className="ct-issue-feed__more" href="/auth/login?role=resident">Sign in to explore more public issues <span aria-hidden="true">↗</span></Link>}
            </div>
            {stats && <aside className="ct-impact-panel"><p className="ct-section-eyebrow">COMMUNITY SNAPSHOT</p><h3>Every report adds visibility.</h3><p className="ct-impact-panel__intro">A live view of issues shared through CivicTrack.</p><div className="ct-impact-stat ct-impact-stat--total"><strong>{stats.total}</strong><span>Reports submitted</span></div><div className="ct-impact-stat-grid"><div className="ct-impact-stat"><strong>{stats.resolved}</strong><span>Resolved</span></div><div className="ct-impact-stat"><strong>{stats.inProgress}</strong><span>In progress</span></div><div className="ct-impact-stat"><strong>{stats.pending}</strong><span>Pending review</span></div></div><div className="ct-impact-panel__foot"><span className="ct-live-dot" /> Updated from public records</div></aside>}
          </div>}
        </section>

        <section id="categories" className="ct-category-section"><div className="ct-home-container"><div className="ct-section-heading"><div><p className="ct-section-eyebrow">START WITH THE ISSUE</p><h2>What needs attention?</h2><p>Choose the closest match when you report. The department can refine it if needed.</p></div><Link href={reportHref} className="ct-home-text-link">Report a problem <span aria-hidden="true">↗</span></Link></div><div className="ct-category-list">{categories.map((category, index) => <Link href={reportHref} className="ct-category-row" key={category.title}><span className="ct-category-row__number">0{index + 1}</span><span className={`ct-category-row__icon ct-category-row__icon--${category.icon}`}><CategoryIcon name={category.icon} /></span><span className="ct-category-row__text"><strong>{category.title}</strong><small>{category.description}</small></span><span className="ct-category-row__arrow" aria-hidden="true">↗</span></Link>)}</div></div></section>

        <section id="how-it-works" className="ct-process-section ct-home-container"><div className="ct-section-heading"><div><p className="ct-section-eyebrow">FROM REPORT TO RESOLUTION</p><h2>A simple path forward</h2><p>Clear ownership helps a local concern become trackable public work.</p></div></div><ol className="ct-process-flow">{steps.map((step, index) => <li key={step.title}><span className="ct-process-flow__index">0{index + 1}</span><span className="ct-process-flow__connector" aria-hidden="true" /><h3>{step.title}</h3><p>{step.detail}</p></li>)}</ol></section>

        <section id="about" className="ct-governance-section"><div className="ct-home-container"><div className="ct-governance-intro"><div><p className="ct-section-eyebrow">SHARED RESPONSIBILITY</p><h2>One community.<br /><span>Clear roles.</span></h2></div><p>Each person has a defined part in moving public issues forward, with the report history visible along the way.</p></div><div className="ct-governance-flow"><article><span className="ct-governance-flow__icon">01</span><small>COMMUNITY</small><h3>Residents</h3><p>Report a local issue and follow its progress.</p></article><span className="ct-governance-flow__link" aria-hidden="true">→</span><article><span className="ct-governance-flow__icon">02</span><small>DELIVERY</small><h3>Authorized personnel</h3><p>Review and update assigned department work.</p></article><span className="ct-governance-flow__link" aria-hidden="true">→</span><article><span className="ct-governance-flow__icon">03</span><small>OVERSIGHT</small><h3>Authorized officials</h3><p>Monitor progress, overdue cases and accountability.</p></article></div></div></section>
      </main>
      <PublicFooter />
    </div>
  );
}
