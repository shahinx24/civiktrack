"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { SelectInput, TextInput } from "@/components/ui/Input";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getOfficialIssues,
  type OfficialIssueItem,
} from "@/features/official/services/officialService";
import type { IssueStatus } from "@/types";
import { formatDate, getPopulatedName } from "@/utils/formatters";

const ISSUE_STATUSES: IssueStatus[] = [
  "submitted", "under_review", "under_inspection", "in_progress",
  "awaiting_resources", "resolved", "rejected", "expired", "reopened",
];

export default function OfficialComplaintsPage() {
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [status, setStatus] = useState<IssueStatus | "">("");
  const [categoryId, setCategoryId] = useState("");
  const [localBodyId, setLocalBodyId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const initialSearch = new URLSearchParams(window.location.search).get("search");
    if (!initialSearch) return;
    const timer = window.setTimeout(() => setSearch(initialSearch), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSubmittedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchIssues = useCallback(
    () => getOfficialIssues({ page, limit: 10, search: submittedSearch, status, categoryId, localBodyId, areaId }),
    [page, submittedSearch, status, categoryId, localBodyId, areaId]
  );
  const { data, loading, error, refresh } = useAsyncData(
    fetchIssues,
    "Failed to load constituency complaints."
  );

  const setFilter = <T extends string>(
    setter: Dispatch<SetStateAction<T>>,
    value: T
  ) => {
    setter(value);
    setPage(1);
  };

  const columns: DataTableColumn<OfficialIssueItem>[] = [
    {
      key: "complaint",
      header: "Complaint",
      render: (issue) => <><p className="ct-table__primary">{issue.issueNumber}</p><p>{issue.title}</p><p className="text-xs text-slate-500">{issue.description}</p></>,
    },
    { key: "category", header: "Category", render: (issue) => getPopulatedName(issue.categoryId) },
    { key: "location", header: "Location", render: (issue) => <>{getPopulatedName(issue.localBodyId)}<br />{getPopulatedName(issue.areaId)}<br />{issue.address}</> },
    { key: "status", header: "Status", render: (issue) => <Badge variant={statusBadgeVariant(issue.status)}>{formatStatusLabel(issue.status)}</Badge> },
    { key: "dates", header: "Submitted / Due", render: (issue) => <>{formatDate(issue.submittedAt)}<br /><span className="text-xs text-slate-500">Due: {formatDate(issue.dueDate)}</span></> },
    { key: "resolution", header: "Resolution", render: (issue) => issue.resolutionNote || issue.rejectionReason || "—" },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Constituency Complaints & Overdue Monitoring"
        subtitle="Track active, overdue, and expired complaints across your assigned jurisdiction."
        actions={<Button variant="outline" size="sm" onClick={refresh} disabled={loading}>Refresh</Button>}
      />

      <FilterBar>
        <TextInput aria-label="Search complaints" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search issue number or title..." />
        <SelectInput aria-label="Filter by local body" value={localBodyId} onChange={(event) => setFilter(setLocalBodyId, event.target.value)}>
          <option value="">All local bodies</option>
          {data?.data.localBodies.map((body) => <option key={body._id} value={body._id}>{body.name}</option>)}
        </SelectInput>
        <SelectInput aria-label="Filter by status" value={status} onChange={(event) => setFilter(setStatus, event.target.value as IssueStatus | "")}>
          <option value="">All statuses</option>
          {ISSUE_STATUSES.map((value) => <option key={value} value={value}>{formatStatusLabel(value)}</option>)}
        </SelectInput>
        <SelectInput aria-label="Filter by category" value={categoryId} onChange={(event) => setFilter(setCategoryId, event.target.value)}>
          <option value="">All categories</option>
          {data?.data.categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
        </SelectInput>
        <SelectInput aria-label="Filter by area" value={areaId} onChange={(event) => setFilter(setAreaId, event.target.value)}>
          <option value="">All areas / wards</option>
          {data?.data.areas.map((area) => <option key={area._id} value={area._id}>{area.wardNumber ? `Ward ${area.wardNumber} · ` : ""}{area.name}</option>)}
        </SelectInput>
      </FilterBar>

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {loading && !data ? <LoadingState message="Loading constituency complaints..." /> : null}
      {data && data.data.issues.length > 0 && (
        <DataTable
          title="Complaints"
          subtitle={`${data.data.pagination.total} complaint${data.data.pagination.total === 1 ? "" : "s"} in this result.`}
          columns={columns}
          rows={data.data.issues}
          rowKey={(issue) => issue._id}
          pagination={{ page: data.data.pagination.page, totalPages: data.data.pagination.totalPages, onPageChange: setPage }}
        />
      )}
      {data && data.data.issues.length === 0 && (
        <EmptyState title="No complaints match these filters" description="Try changing the search or filters. Complaints from outside your assigned jurisdiction are never included." />
      )}
    </div>
  );
}
