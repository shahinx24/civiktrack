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
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
} from "@/components/ui/StateBlocks";
import { getMyIssues } from "@/features/resident/services/residentService";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { ResidentIssue } from "@/types";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { formatDate, getPopulatedName } from "@/utils/formatters";

export default function ResidentDashboardContent() {
  const { account } = useAuth();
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
          <p className="ct-table__primary">{issue.issueNumber}</p>
          <p>{issue.title}</p>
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
          {formatStatusLabel(issue.status)}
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
        subtitle={`Welcome${
          account?.name ? `, ${account.name}` : ""
        }. Report local issues and monitor your submitted complaints.`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              disabled={loading}
            >
              ↻ Refresh
            </Button>
            <Link
              href="/resident/report"
              className="ct-btn ct-btn--primary ct-btn--md"
            >
              ＋ Report a New Problem
            </Link>
          </>
        }
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}

      {loading && !data ? (
        <LoadingState message="Loading your complaint summary..." />
      ) : error && !data ? null : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Complaints"
              value={status?.total ?? 0}
              sublabel="Submitted by your account"
              icon="▤"
              accent="blue"
            />
            <StatCard
              label="In Progress"
              value={status?.inProgress ?? 0}
              sublabel="Active department work"
              icon="◷"
              accent="amber"
            />
            <StatCard
              label="Resolved"
              value={status?.resolved ?? 0}
              sublabel="Completed complaints"
              icon="✓"
              accent="teal"
            />
            <StatCard
              label="Expired / Overdue"
              value={status?.expired ?? 0}
              sublabel="Past category deadline"
              icon="!"
              accent="red"
            />
          </div>

          <div className="ct-workspace-split">
            <section className="min-w-0">
              {data?.data.length ? (
                <DataTable
                  title="Recent complaints"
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
                    <Link
                      href="/resident/report"
                      className="ct-btn ct-btn--primary ct-btn--sm"
                    >
                      Report a Problem
                    </Link>
                  }
                />
              )}
              <div className="mt-4">
                <Link
                  href="/resident/issues"
                  className="ct-btn ct-btn--outline ct-btn--sm"
                >
                  View all complaints →
                </Link>
              </div>
            </section>

            <Card className="ct-summary-card">
              <div className="ct-summary-card__head">
                <h2 className="ct-summary-card__title">Account Summary</h2>
                <Badge variant="teal">Resident</Badge>
              </div>
              <dl className="ct-summary-list">
                <div className="ct-summary-list__row">
                  <dt className="text-slate-500">Name</dt>
                  <dd className="font-semibold text-[#173b57]">
                    {account?.name || "—"}
                  </dd>
                </div>
                <div className="ct-summary-list__row">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="font-semibold text-[#173b57]">
                    {account?.email || "—"}
                  </dd>
                </div>
                <div className="ct-summary-list__row">
                  <dt className="text-slate-500">Account Status</dt>
                  <dd className="font-semibold capitalize text-emerald-700">
                    {"accountStatus" in (account || {})
                      ? (account as { accountStatus: string }).accountStatus
                      : "active"}
                  </dd>
                </div>
              </dl>
              <div className="mt-5">
                <Link href="/resident/profile" className="ct-auth-link text-xs">
                  View Profile Details →
                </Link>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
