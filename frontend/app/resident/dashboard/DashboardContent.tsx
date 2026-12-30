"use client";

import { useCallback } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StatCard } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
} from "@/components/ui/StateBlocks";
import { getMyIssues } from "@/features/resident/services/residentService";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { ResidentIssue } from "@/types";
import { formatDate, formatResidentStatusLabel, getPopulatedName } from "@/utils/formatters";

export default function ResidentDashboardContent() {
  const fetchIssues = useCallback(() => getMyIssues({ page: 1, limit: 5 }), []);
  const { data, loading, error, refresh } = useAsyncData(
    fetchIssues,
    "Failed to load your complaint dashboard."
  );

  const columns: DataTableColumn<ResidentIssue>[] = [
    {
      key: "complaint",
      header: "Complaint",
      render: (issue) => (
        <>
          <p className="ct-table__primary">{issue.title}</p>
        </>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (issue) => getPopulatedName(issue.categoryId),
    },
    {
      key: "status",
      header: "Status",
      render: (issue) => (
        <Badge variant={statusBadgeVariant(issue.status)}>
          {formatResidentStatusLabel(issue.status)}
        </Badge>
      ),
    },
    {
      key: "submitted",
      header: "Submitted",
      render: (issue) => formatDate(issue.submittedAt),
    },
  ];

  const status = data?.summary;

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Resident Dashboard"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              disabled={loading}
            >
              Refresh
            </Button>
            <Link
              href="/resident/report"
              className="ct-btn ct-btn--primary ct-btn--md"
            >
              Report a New Problem
            </Link>
          </>
        }
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}

      {loading && !data ? (
        <LoadingState message="Loading your complaint summary..." />
      ) : error && !data ? null : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Total reports"
              value={status?.total ?? 0}
              sublabel="Submitted by you"
              accent="blue"
            />
            <StatCard
              label="Awaiting review"
              value={(status?.statusCounts.submitted ?? 0) + (status?.statusCounts.reopened ?? 0)}
              sublabel="Submitted or reopened"
              accent="amber"
            />
            <StatCard
              label="In progress"
              value={status?.inProgress ?? 0}
              sublabel="Being handled"
              accent="amber"
            />
            <StatCard
              label="Resolved"
              value={status?.resolved ?? 0}
              sublabel="Completed complaints"
              accent="teal"
            />
            <StatCard
              label="Rejected"
              value={status?.statusCounts.rejected ?? 0}
              sublabel="Not accepted by the department"
              accent="red"
            />
            <StatCard
              label="Expired"
              value={status?.expired ?? 0}
              sublabel="Past category deadline"
              accent="red"
            />
          </div>

          <section className="min-w-0">
            {data?.data.length ? (
              <DataTable
                title="Recent reports"
                subtitle={`Showing the latest ${data.data.length} of ${data.total}.`}
                columns={columns}
                rows={data.data}
                rowKey={(issue) => issue._id}
              />
            ) : (
              <EmptyState
                title="No complaints submitted yet"
                description="Submit your first complaint to start tracking progress here."
                action={
                  <Link href="/resident/report" className="ct-btn ct-btn--primary ct-btn--sm">
                    Report a Problem
                  </Link>
                }
              />
            )}
            <div className="mt-4">
              <Link href="/resident/issues" className="ct-btn ct-btn--outline ct-btn--sm">
                View all complaints
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
