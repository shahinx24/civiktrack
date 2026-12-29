"use client";

import { useCallback, useEffect, useState } from "react";
import "@/styles/pages/workspace.css";
import "@/styles/components/button.css";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Card, StatCard } from "@/components/ui/Card";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  getAuthorizedIssues,
  getAuthorizedResponsibilities,
  type AuthorizedIssue,
} from "@/features/authorized/services/authorizedService";

export default function AuthorizedDashboardPage() {
  const { account } = useAuth();
  const [assignedTotal, setAssignedTotal] = useState(0);
  const [activeResponsibilities, setActiveResponsibilities] = useState(0);
  const [recentIssues, setRecentIssues] = useState<AuthorizedIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [issueResponse, responsibilityResponse] = await Promise.all([
        getAuthorizedIssues({ page: 1, limit: 5 }),
        getAuthorizedResponsibilities({ status: "active", page: 1, limit: 1 }),
      ]);
      setAssignedTotal(issueResponse.pagination.total);
      setRecentIssues(issueResponse.data);
      setActiveResponsibilities(responsibilityResponse.pagination.total);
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
        subtitle={`Welcome${account?.name ? `, ${account.name}` : ""}. Complaints are scoped to your approved assignments.`}
        actions={<Link href="/authorized/complaints" className="ct-btn ct-btn--primary ct-btn--md">View Assigned Complaints</Link>}
      />
      {error && <ErrorAlert message={error} onRetry={() => { void loadDashboard(); }} />}
      {loading ? <LoadingState message="Loading your assigned work..." /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Assigned complaints" value={assignedTotal} sublabel="Current assignments" icon="▤" accent="blue" />
            <StatCard label="Active responsibilities" value={activeResponsibilities} sublabel="Approved department scopes" icon="◈" accent="teal" />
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
