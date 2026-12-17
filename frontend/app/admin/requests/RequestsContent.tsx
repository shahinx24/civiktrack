"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useState } from "react";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import {
  Badge,
  formatStatusLabel,
  statusBadgeVariant,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { SelectInput } from "@/components/ui/Input";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
} from "@/components/ui/StateBlocks";
import { OfficialRequestReviewModal } from "@/features/admin/components/OfficialRequestReviewModal";
import { getAllOfficialRequests } from "@/features/admin/services/adminService";
import { useAsyncData } from "@/hooks/useAsyncData";
import type {
  OfficialRequestItem,
  OfficialRequestStatus,
  OfficialRequestType,
} from "@/types";
import {
  formatDate,
  getApplicantSummary,
  getPopulatedName,
} from "@/utils/formatters";

export default function AdminOfficialRequestsPage() {
  const [statusFilter, setStatusFilter] = useState<OfficialRequestStatus | "">("");
  const [typeFilter, setTypeFilter] = useState<OfficialRequestType | "">("");
  const [page, setPage] = useState(1);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    null
  );

  const fetchRequests = useCallback(() => {
    return getAllOfficialRequests({
      status: statusFilter,
      requestType: typeFilter,
      page,
      limit: 10,
    });
  }, [statusFilter, typeFilter, page]);

  const { data, loading, error, refresh, setLoading } = useAsyncData(
    fetchRequests,
    "Failed to load official requests."
  );

  const requests = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, data?.totalPages || 1);

  const columns: DataTableColumn<OfficialRequestItem>[] = [
    {
      key: "applicant",
      header: "Applicant",
      render: (item) => {
        const applicant = getApplicantSummary(item.userId);
        return (
          <>
            <p className="ct-table__primary">{applicant.name}</p>
            <p className="ct-table__secondary">{applicant.email}</p>
          </>
        );
      },
    },
    {
      key: "requestedRole",
      header: "Requested Role",
      render: (item) => formatStatusLabel(item.requestedRole),
    },
    {
      key: "requestType",
      header: "Type",
      render: (item) => formatStatusLabel(item.requestType),
    },
    {
      key: "designation",
      header: "Designation",
      render: (item) => item.designation || "—",
    },
    {
      key: "constituency",
      header: "Constituency",
      render: (item) => getPopulatedName(item.constituencyId),
    },
    {
      key: "createdAt",
      header: "Submitted",
      render: (item) => formatDate(item.createdAt),
    },
    {
      key: "status",
      header: "Status",
      render: (item) => (
        <Badge variant={statusBadgeVariant(item.status)}>
          {formatStatusLabel(item.status)}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (item) => (
        <Button
          variant="soft"
          size="sm"
          onClick={() => setSelectedRequestId(item._id)}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Official Requests"
        subtitle="Review, approve, or reject MLA registration and role-change requests."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={loading}
          >
            ↻ Refresh
          </Button>
        }
      />

      <FilterBar>
        <SelectInput
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setLoading(true);
            setStatusFilter(e.target.value as OfficialRequestStatus | "");
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </SelectInput>

        <SelectInput
          aria-label="Filter by request type"
          value={typeFilter}
          onChange={(e) => {
            setLoading(true);
            setTypeFilter(e.target.value as OfficialRequestType | "");
            setPage(1);
          }}
        >
          <option value="">All Request Types</option>
          <option value="registration">Registration</option>
          <option value="role_change">Role Change</option>
          <option value="jurisdiction_change">Jurisdiction Change</option>
          <option value="permission_change">Permission Change</option>
        </SelectInput>

        <div className="flex items-center justify-end text-xs font-semibold text-slate-500">
          Total matching requests: {total}
        </div>
      </FilterBar>

      {error && <ErrorAlert message={error} onRetry={refresh} />}

      {loading ? (
        <LoadingState message="Fetching official requests..." />
      ) : requests.length === 0 ? (
        <EmptyState
          title="No official requests found"
          description="No requests match the selected filters."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={requests}
          rowKey={(item) => item._id}
          pagination={{
            page,
            totalPages,
            onPageChange: (nextPage) => {
              setLoading(true);
              setPage(nextPage);
            },
          }}
        />
      )}

      <OfficialRequestReviewModal
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        onUpdated={refresh}
      />
    </div>
  );
}
