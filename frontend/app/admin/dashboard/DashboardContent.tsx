"use client";

import "@/styles/pages/admin.css";
import "@/styles/pages/workspace.css";
import { useCallback, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import {
  Badge,
  formatStatusLabel,
  statusBadgeVariant,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, StatCard } from "@/components/ui/Card";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
} from "@/components/ui/StateBlocks";
import { OfficialRequestReviewModal } from "@/features/admin/components/OfficialRequestReviewModal";
import {
  getAdminDashboardStats,
  getPendingOfficialRequests,
} from "@/features/admin/services/adminService";
import { useAsyncData } from "@/hooks/useAsyncData";
import { getApplicantSummary, getPopulatedName } from "@/utils/formatters";

export default function AdminDashboardContent() {
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    null
  );

  const fetchDashboard = useCallback(async () => {
    const [statsRes, pendingRes] = await Promise.all([
      getAdminDashboardStats(),
      getPendingOfficialRequests(),
    ]);
    return { stats: statsRes.data, pending: pendingRes.data };
  }, []);

  const { data, loading, error, refresh } = useAsyncData(
    fetchDashboard,
    "Failed to load admin dashboard data."
  );

  const stats = data?.stats ?? null;
  const pendingRequests = data?.pending ?? [];
  const totalOfficials = stats
    ? stats.users.authorizedOfficials + stats.users.authorizedPersons
    : 0;

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Live platform overview, official accounts, and MLA registration approvals."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={loading}
          >
            ↻ Refresh Stats
          </Button>
        }
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}

      {loading && !stats && (
        <LoadingState message="Loading live platform statistics..." />
      )}

      {stats && (
        <>
          <section>
            <h2 className="ct-admin-section-label">
              Officials &amp; Accounts Overview
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Officials"
                value={totalOfficials}
                sublabel={`${stats.users.authorizedOfficials} MLAs · ${stats.users.authorizedPersons} Personnel`}
                icon="🏛️"
                accent="blue"
              />
              <StatCard
                label="Active MLAs"
                value={stats.users.authorizedOfficials}
                sublabel="Authorized officials"
                icon="✓"
                accent="teal"
              />
              <StatCard
                label="Pending Official Requests"
                value={stats.officialRequests.pending}
                sublabel={`${stats.officialRequests.approved} approved · ${stats.officialRequests.rejected} rejected`}
                icon="◷"
                accent="amber"
              />
              <StatCard
                label="Total Platform Users"
                value={stats.users.total}
                sublabel={`${stats.users.residents} residents · ${stats.users.blacklisted} blacklisted`}
                icon="♙"
                accent="purple"
              />
            </div>
          </section>

          <div className="ct-workspace-split">
            <Card className="ct-summary-card">
              <div className="ct-summary-card__head">
                <div>
                  <h2 className="ct-summary-card__title">
                    Pending Official Requests
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review incoming MLA and official registration requests.
                  </p>
                </div>
                <Link href="/admin/requests" className="ct-auth-link text-xs">
                  View all →
                </Link>
              </div>

              {pendingRequests.length === 0 ? (
                <EmptyState
                  title="No pending official requests"
                  description="All submitted official requests have already been reviewed."
                />
              ) : (
                <div className="space-y-3">
                  {pendingRequests.slice(0, 5).map((reqItem) => {
                    const applicant = getApplicantSummary(reqItem.userId);
                    return (
                      <div key={reqItem._id} className="ct-admin-request-row">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#173b57]">
                            {applicant.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatStatusLabel(reqItem.requestedRole)} ·{" "}
                            {reqItem.designation || "No designation"} ·{" "}
                            {getPopulatedName(reqItem.constituencyId)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={statusBadgeVariant(reqItem.status)}>
                            {formatStatusLabel(reqItem.status)}
                          </Badge>
                          <Button
                            variant="soft"
                            size="sm"
                            onClick={() => setSelectedRequestId(reqItem._id)}
                          >
                            Review
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="ct-summary-card">
              <div className="ct-summary-card__head">
                <div>
                  <h2 className="ct-summary-card__title">
                    Platform Issue Telemetry
                  </h2>
                  <p className="text-xs text-slate-500">
                    Read-only complaint summary across Kerala.
                  </p>
                </div>
                <Badge variant="slate">Read-only</Badge>
              </div>

              <div className="ct-telemetry-grid">
                <div className="ct-telemetry-tile ct-telemetry-tile--neutral">
                  <p className="text-xs opacity-80">Total Issues</p>
                  <p className="ct-telemetry-tile__val">{stats.issues.total}</p>
                </div>
                <div className="ct-telemetry-tile ct-telemetry-tile--amber">
                  <p className="text-xs opacity-80">Open / Pending</p>
                  <p className="ct-telemetry-tile__val">
                    {stats.issues.pending}
                  </p>
                </div>
                <div className="ct-telemetry-tile ct-telemetry-tile--green">
                  <p className="text-xs opacity-80">Resolved</p>
                  <p className="ct-telemetry-tile__val">
                    {stats.issues.resolved}
                  </p>
                </div>
                <div className="ct-telemetry-tile ct-telemetry-tile--red">
                  <p className="text-xs opacity-80">Expired / Rejected</p>
                  <p className="ct-telemetry-tile__val">
                    {stats.issues.expired + stats.issues.rejected}
                  </p>
                </div>
              </div>

              {stats.issues.statistics.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="mb-2 text-xs font-semibold text-slate-500">
                    Status Breakdown
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {stats.issues.statistics.map((item) => (
                      <Badge
                        key={item._id}
                        variant={statusBadgeVariant(item._id)}
                      >
                        {formatStatusLabel(item._id)}: {item.count}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-4 text-[11px] text-slate-500">
                Per CivicTrack governance rules, Platform Admin monitors aggregate telemetry and does not directly handle resident complaints.
              </p>
            </Card>
          </div>

          <section>
            <h2 className="ct-admin-section-label">Quick Actions</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Link href="/admin/requests" className="ct-quick-action-card">
                <h3 className="ct-quick-action-card__title">
                  Review Official Requests
                </h3>
                <p className="ct-quick-action-card__desc">
                  Approve or reject MLA registration and role-change requests.
                </p>
              </Link>
              <Link href="/admin/officials" className="ct-quick-action-card">
                <h3 className="ct-quick-action-card__title">
                  Manage Authorized Officials
                </h3>
                <p className="ct-quick-action-card__desc">
                  Inspect approved MLA accounts and constituency assignments.
                </p>
              </Link>
              <Link href="/admin/users" className="ct-quick-action-card">
                <h3 className="ct-quick-action-card__title">
                  Platform User Summary
                </h3>
                <p className="ct-quick-action-card__desc">
                  View resident, personnel, and official account counts.
                </p>
              </Link>
              <Link href="/admin/config" className="ct-quick-action-card">
                <h3 className="ct-quick-action-card__title">
                  Platform Configuration
                </h3>
                <p className="ct-quick-action-card__desc">
                  Jurisdiction, department, and category setup readiness.
                </p>
              </Link>
            </div>
          </section>
        </>
      )}

      <OfficialRequestReviewModal
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        onUpdated={refresh}
      />
    </div>
  );
}
