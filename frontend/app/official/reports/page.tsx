"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useState } from "react";
import { Card, StatCard } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/common/PageHeader";
import { TextInput } from "@/components/ui/Input";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getOfficialDepartmentReports,
  getOfficialReportSummary,
  type OfficialAnalyticsSummary,
  type OfficialDepartmentAnalytics,
} from "@/features/official/services/officialService";

interface ReportData {
  summary: OfficialAnalyticsSummary;
  departments: OfficialDepartmentAnalytics[];
}

export default function OfficialReportsPage() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const fetchReports = useCallback(async (): Promise<ReportData> => {
    const query = {
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    };
    const [summary, departments] = await Promise.all([
      getOfficialReportSummary(query),
      getOfficialDepartmentReports(query),
    ]);
    return { summary: summary.data, departments: departments.data };
  }, [startDate, endDate]);
  const { data, loading, error, refresh } = useAsyncData(
    fetchReports,
    "Failed to load constituency analytics."
  );

  const maxDepartmentIssues = Math.max(
    1,
    ...(data?.departments.map((department) => department.totalIssues) ?? [0])
  );

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Constituency Reports & Analytics"
        subtitle="Department-level complaint volume, resolution rates, and overdue cases for your assigned jurisdiction."
        actions={<Button variant="outline" size="sm" onClick={refresh} disabled={loading}>Refresh reports</Button>}
      />

      <Card className="ct-filter-bar">
        <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <label className="ct-field">
            <span className="ct-field__label">From date</span>
            <TextInput type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <label className="ct-field">
            <span className="ct-field__label">To date</span>
            <TextInput type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} />
          </label>
          <Button variant="ghost" onClick={() => { setStartDate(""); setEndDate(""); }} disabled={loading || (!startDate && !endDate)}>Clear dates</Button>
        </div>
      </Card>

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {loading && !data && <LoadingState message="Loading constituency analytics..." />}

      {!error && data && data.summary.totalIssues === 0 ? (
        <EmptyState
          title="No complaint data for this period"
          description="There are no complaints in your assigned jurisdiction for the selected dates. Try clearing the date filters."
        />
      ) : !error && data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Complaints" value={data.summary.totalIssues} sublabel="In selected period" icon="▤" accent="blue" />
            <StatCard label="Resolved" value={data.summary.resolvedIssues} sublabel={`${data.summary.resolutionRate}% resolution rate`} icon="✓" accent="teal" />
            <StatCard label="In Progress" value={data.summary.inProgressIssues} sublabel="Currently in progress" icon="◷" accent="amber" />
            <StatCard label="Overdue" value={data.summary.overdueIssues} sublabel="Unresolved past due date" icon="!" accent="red" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="ct-summary-card">
              <h2 className="ct-summary-card__title">Resolution overview</h2>
              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div><dt className="ct-profile-grid__label">Pending</dt><dd className="ct-profile-grid__value">{data.summary.pendingIssues}</dd></div>
                <div><dt className="ct-profile-grid__label">Rejected</dt><dd className="ct-profile-grid__value">{data.summary.rejectedIssues}</dd></div>
                <div><dt className="ct-profile-grid__label">Resolution rate</dt><dd className="ct-profile-grid__value">{data.summary.resolutionRate}%</dd></div>
                <div><dt className="ct-profile-grid__label">Average resolution time</dt><dd className="ct-profile-grid__value">{data.summary.averageResolutionTime == null ? "—" : `${data.summary.averageResolutionTime} days`}</dd></div>
              </dl>
            </Card>

            <Card className="ct-summary-card">
              <h2 className="ct-summary-card__title">Complaints by department</h2>
              {data.departments.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600">No active department records are linked to complaints in this period.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {data.departments.map((department) => (
                    <div key={department.departmentId}>
                      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                        <span className="font-semibold text-[#173b57]">{department.departmentName}</span>
                        <span className="text-slate-600">{department.totalIssues} · {department.resolutionRate}% resolved</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={`${department.departmentName} complaint volume`} aria-valuemin={0} aria-valuemax={maxDepartmentIssues} aria-valuenow={department.totalIssues}>
                        <div className="h-full rounded-full bg-teal-600" style={{ width: `${(department.totalIssues / maxDepartmentIssues) * 100}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{department.resolvedIssues} resolved · {department.pendingIssues} pending · {department.inProgressIssues} in progress · {department.rejectedIssues} rejected · Average {department.averageResolutionTime == null ? "—" : `${department.averageResolutionTime} days`}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
