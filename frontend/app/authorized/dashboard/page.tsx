"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Card, StatCard } from "@/components/ui/Card";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import {
  getAuthorizedDashboardStats,
  getAuthorizedIssues,
  type AuthorizedIssue,
} from "@/features/authorized/services/authorizedService";

export default function AuthorizedDashboardPage() {
  const [stats, setStats] = useState<Awaited<ReturnType<typeof getAuthorizedDashboardStats>>["data"] | null>(null);
  const [recentIssues, setRecentIssues] = useState<AuthorizedIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsResponse, issueResponse] = await Promise.all([
        getAuthorizedDashboardStats(),
        getAuthorizedIssues({ page: 1, limit: 5 }),
      ]);
      setStats(statsResponse.data);
      setRecentIssues(issueResponse.data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load your personnel dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadDashboard(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Department Personnel Dashboard"
        actions={<Link href="/authorized/complaints" className="ct-btn ct-btn--primary ct-btn--md">View Assigned Complaints</Link>}
      />
      {error && <ErrorAlert message={error} onRetry={() => { void loadDashboard(); }} />}
      {loading ? <LoadingState message="Loading your assigned work..." /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <StatCard label="Assigned complaints" value={stats?.total ?? 0} sublabel="Current and past assignments" accent="blue" />
            <StatCard label="Pending" value={stats?.pending ?? 0} sublabel="Awaiting completion" accent="amber" />
            <StatCard label="In progress" value={stats?.inProgress ?? 0} sublabel="Work underway" accent="blue" />
            <StatCard label="Rejected" value={stats?.rejected ?? 0} sublabel="Not accepted reports" accent="red" />
            <StatCard label="Resolved" value={stats?.resolved ?? 0} sublabel="Completed complaints" accent="teal" />
            <StatCard label="Expired" value={stats?.expired ?? 0} sublabel="Past category deadline" accent="red" />
            <StatCard label="Active responsibilities" value={stats?.activeResponsibilities ?? 0} sublabel="Approved department scopes" accent="teal" />
          </div>
          {recentIssues.length === 0 ? (
            <EmptyState title="No assigned complaints" description="Complaints assigned to your active responsibilities will appear here." />
          ) : (
            <Card className="ct-summary-card">
              <div className="ct-summary-card__head">
                <h2 className="ct-summary-card__title">Recent assigned complaints</h2>
                <Badge variant="blue">Latest 5</Badge>
              </div>
              <ul className="mt-4 divide-y divide-slate-100">
                {recentIssues.map((issue) => (
                  <li key={issue._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-xs font-semibold text-teal-700">{issue.issueNumber}</p>
                      <p className="mt-1 font-semibold text-[#173b57]">{issue.title}</p>
                      <p className="mt-1 text-xs text-slate-600"><span className="font-semibold">Reported Location:</span> {issue.address?.trim() || "Location not provided"}</p>
                      <p className="mt-1 text-xs text-slate-500">Ward: {typeof issue.areaId === "object" ? issue.areaId.name : "—"} · Local Body: {typeof issue.localBodyId === "object" ? issue.localBodyId.name : "—"}</p>
                    </div>
                    <Badge variant={statusBadgeVariant(issue.status)}>{formatStatusLabel(issue.status)}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
