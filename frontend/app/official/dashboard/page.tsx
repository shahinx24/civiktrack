"use client";

import "@/styles/pages/workspace.css";
import "@/styles/components/button.css";
import { useCallback } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, StatCard } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getOfficialDashboardStats,
  getOfficialIssues,
  type OfficialIssueItem,
} from "@/features/official/services/officialService";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { formatDate, getPopulatedName } from "@/utils/formatters";

export default function OfficialDashboardPage() {
  const { account } = useAuth();
  const fetchDashboard = useCallback(async () => {
    const [stats, issues] = await Promise.all([
      getOfficialDashboardStats(),
      getOfficialIssues({ page: 1, limit: 5 }),
    ]);
    return { stats: stats.data, issues: issues.data.issues };
  }, []);
  const { data, loading, error, refresh } = useAsyncData(
    fetchDashboard,
    "Failed to load constituency dashboard data."
  );

  const columns: DataTableColumn<OfficialIssueItem>[] = [
    {
      key: "issue",
      header: "Complaint",
      render: (issue) => <><p className="ct-table__primary">{issue.issueNumber}</p><p>{issue.title}</p></>,
    },
    { key: "location", header: "Local Body / Area", render: (issue) => `${getPopulatedName(issue.localBodyId)} · ${getPopulatedName(issue.areaId)}` },
    { key: "status", header: "Status", render: (issue) => <Badge variant={statusBadgeVariant(issue.status)}>{formatStatusLabel(issue.status)}</Badge> },
    { key: "submitted", header: "Submitted", render: (issue) => formatDate(issue.submittedAt) },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Constituency Overview"
        subtitle={`Welcome${account?.name ? `, ${account.name}` : ""}. Monitor complaints, overdue cases, and personnel requests in your constituency.`}
        actions={<><Button variant="outline" size="sm" onClick={refresh} disabled={loading}>Refresh</Button><Link href="/official/approvals" className="ct-btn ct-btn--outline ct-btn--sm">Personnel Requests</Link><Link href="/official/complaints" className="ct-btn ct-btn--primary ct-btn--sm">Monitor Complaints →</Link></>}
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {loading && !data ? <LoadingState message="Loading constituency dashboard..." /> : null}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Constituency Issues" value={data.stats.totalIssues} sublabel="Total reported" icon="▤" accent="blue" />
            <StatCard label="Assigned" value={data.stats.assigned} sublabel="With active personnel" icon="✓" accent="purple" />
            <StatCard label="Resolved" value={data.stats.resolved} sublabel="Completed cases" icon="✓" accent="teal" />
            <StatCard label="In Progress" value={data.stats.inProgress} sublabel="Active department work" icon="◷" accent="amber" />
            <StatCard label="Expired" value={data.stats.expired} sublabel="Past resolution deadline" icon="!" accent="red" />
            <StatCard label="Overdue" value={data.stats.overdue} sublabel="Unresolved past due date" icon="!" accent="red" />
          </div>

          {data.issues.length ? (
            <DataTable
              title="Recent constituency complaints"
              subtitle="Latest reports in your assigned jurisdiction."
              columns={columns}
              rows={data.issues}
              rowKey={(issue) => issue._id}
            />
          ) : (
            <EmptyState title="No constituency complaints yet" description="New complaints in your assigned jurisdiction will appear here." />
          )}
        </>
      )}

      <Card className="ct-summary-card">
        <div className="ct-summary-card__head"><h2 className="ct-summary-card__title">MLA Authority Scope</h2><Badge variant="purple">Authorized Official</Badge></div>
        <ul className="ct-policy-list">
          <li className="ct-policy-item">Approve or reject authorized personnel requests within your assigned jurisdiction.</li>
          <li className="ct-policy-item">Monitor overdue and expired complaints and authorize reopening where justified.</li>
          <li className="ct-policy-item">Platform-level administration remains restricted to Admin.</li>
        </ul>
      </Card>
    </div>
  );
}
