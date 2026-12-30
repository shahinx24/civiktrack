"use client";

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
import { formatDate, getPopulatedName } from "@/utils/formatters";

export default function OfficialDashboardPage() {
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
        actions={<><Button variant="outline" size="sm" onClick={refresh} disabled={loading}>Refresh</Button><Link href="/official/approvals" className="ct-btn ct-btn--outline ct-btn--sm">Personnel Requests</Link><Link href="/official/complaints" className="ct-btn ct-btn--primary ct-btn--sm">Monitor Complaints →</Link></>}
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {loading && !data ? <LoadingState message="Loading constituency dashboard..." /> : null}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <StatCard label="Total complaints" value={data.stats.totalIssues} sublabel="In your constituency" accent="blue" />
            <StatCard label="Pending" value={data.stats.pending} sublabel="Awaiting completion" accent="amber" />
            <StatCard label="Assigned" value={data.stats.assigned} sublabel="With active personnel" accent="purple" />
            <StatCard label="In progress" value={data.stats.inProgress} sublabel="Active department work" accent="amber" />
            <StatCard label="Resolved" value={data.stats.resolved} sublabel="Completed cases" accent="teal" />
            <StatCard label="Rejected" value={data.stats.rejected} sublabel="Not accepted reports" accent="red" />
            <StatCard label="Expired" value={data.stats.expired} sublabel="Past resolution deadline" accent="red" />
            <StatCard label="Overdue" value={data.stats.overdue} sublabel="Unresolved past due date" accent="red" />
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

    </div>
  );
}
