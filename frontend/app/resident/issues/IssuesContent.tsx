"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { SelectInput, TextInput } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
} from "@/components/ui/StateBlocks";
import { getRegistrationCategories } from "@/features/auth/services/registrationLookupService";
import {
  getMyIssues,
  getResidentIssue,
  getResidentIssueUpdates,
} from "@/features/resident/services/residentService";
import { useAsyncData } from "@/hooks/useAsyncData";
import type {
  IssueStatus,
  IssueUpdateItem,
  ResidentIssue,
  ResidentIssueResponse,
} from "@/types";
import { formatDate, formatDateTime, getPopulatedName } from "@/utils/formatters";

const ISSUE_STATUSES: IssueStatus[] = [
  "submitted",
  "under_review",
  "under_inspection",
  "in_progress",
  "awaiting_resources",
  "resolved",
  "rejected",
  "expired",
  "reopened",
];

export default function ResidentIssuesContent() {
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "">("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedIssueId, setSelectedIssueId] = useState("");
  const [issueDetail, setIssueDetail] = useState<ResidentIssueResponse | null>(
    null
  );
  const [issueUpdates, setIssueUpdates] = useState<IssueUpdateItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const detailRequestId = useRef(0);

  const fetchIssues = useCallback(
    () =>
      getMyIssues({
        status: statusFilter,
        categoryId: categoryFilter,
        q: search,
        page,
        limit: 10,
      }),
    [statusFilter, categoryFilter, search, page]
  );
  const {
    data,
    loading,
    error,
    refresh,
    setLoading,
  } = useAsyncData(fetchIssues, "Failed to load your complaints.");

  const fetchCategories = useCallback(() => getRegistrationCategories(), []);
  const {
    data: categories,
    loading: categoriesLoading,
    error: categoriesError,
  } = useAsyncData(fetchCategories, "Failed to load issue categories.");

  const openDetails = async (id: string) => {
    const requestId = ++detailRequestId.current;
    setSelectedIssueId(id);
    setIssueDetail(null);
    setIssueUpdates([]);
    setDetailError("");
    setDetailLoading(true);
    try {
      const [issue, updates] = await Promise.all([
        getResidentIssue(id),
        getResidentIssueUpdates(id),
      ]);
      if (detailRequestId.current === requestId) {
        setIssueDetail(issue);
        setIssueUpdates(updates.data);
      }
    } catch (err) {
      if (detailRequestId.current === requestId) {
        setDetailError(
          err instanceof Error ? err.message : "Failed to load complaint details."
        );
      }
    } finally {
      if (detailRequestId.current === requestId) setDetailLoading(false);
    }
  };

  const closeDetails = () => {
    detailRequestId.current += 1;
    setSelectedIssueId("");
    setIssueDetail(null);
    setIssueUpdates([]);
    setDetailError("");
    setDetailLoading(false);
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const changeFilter = (update: () => void) => {
    setLoading(true);
    setPage(1);
    update();
  };

  const issues = data?.data ?? [];
  const totalPages = Math.max(1, data?.totalPages ?? 1);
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
      key: "location",
      header: "Location",
      render: (issue) => (
        <>
          <p>{getPopulatedName(issue.areaId)}</p>
          <p className="ct-table__secondary">
            {getPopulatedName(issue.localBodyId)}
          </p>
        </>
      ),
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
    {
      key: "due",
      header: "Due date",
      render: (issue) => formatDate(issue.dueDate),
    },
    {
      key: "actions",
      header: "Details",
      align: "right",
      render: (issue) => (
        <Button
          variant="soft"
          size="sm"
          onClick={() => void openDetails(issue._id)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="My Submitted Complaints"
        subtitle="Track complaint status, deadlines, and chronological updates."
        actions={
          <Link
            href="/resident/report"
            className="ct-btn ct-btn--primary ct-btn--md"
          >
            ＋ Report Issue
          </Link>
        }
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {categoriesError && <ErrorAlert message={categoriesError} />}

      <FilterBar>
        <form className="flex flex-wrap gap-2" onSubmit={submitSearch}>
          <TextInput
            aria-label="Search complaints"
            placeholder="Search issue number or title"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
        <SelectInput
          aria-label="Filter complaints by status"
          value={statusFilter}
          onChange={(event) =>
            changeFilter(() =>
              setStatusFilter(event.target.value as IssueStatus | "")
            )
          }
        >
          <option value="">All statuses</option>
          {ISSUE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatStatusLabel(status)}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          aria-label="Filter complaints by category"
          value={categoryFilter}
          disabled={categoriesLoading || Boolean(categoriesError)}
          onChange={(event) =>
            changeFilter(() => setCategoryFilter(event.target.value))
          }
        >
          <option value="">All categories</option>
          {(categories ?? []).map((category) => (
            <option key={category._id} value={category._id}>
              {category.name}
            </option>
          ))}
        </SelectInput>
        <Button
          variant="outline"
          size="sm"
          onClick={refresh}
          disabled={loading}
        >
          ↻ Refresh
        </Button>
      </FilterBar>

      {loading ? (
        <LoadingState message="Loading your complaints..." />
      ) : issues.length === 0 ? (
        <EmptyState
          title="No complaints found"
          description="Submit a complaint or adjust your search and filters."
          action={
            <Link
              href="/resident/report"
              className="ct-btn ct-btn--primary ct-btn--sm"
            >
              Report a Problem
            </Link>
          }
        />
      ) : (
        <DataTable
          title={`${data?.total ?? 0} matching complaints`}
          columns={columns}
          rows={issues}
          rowKey={(issue) => issue._id}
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

      <Modal
        open={Boolean(selectedIssueId)}
        onClose={closeDetails}
        title="Complaint details"
        subtitle={issueDetail?.data.issueNumber}
        size="lg"
      >
        {detailLoading ? (
          <div className="p-5">
            <LoadingState message="Loading complaint timeline..." />
          </div>
        ) : detailError ? (
          <div className="p-5">
            <ErrorAlert message={detailError} />
          </div>
        ) : issueDetail ? (
          <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-[#173b57]">
                  {issueDetail.data.title}
                </h3>
                <Badge variant={statusBadgeVariant(issueDetail.data.status)}>
                  {formatStatusLabel(issueDetail.data.status)}
                </Badge>
              </div>
              <p className="whitespace-pre-wrap text-sm text-slate-700">
                {issueDetail.data.description}
              </p>
              <p className="text-sm text-slate-500">
                {getPopulatedName(issueDetail.data.categoryId)} ·{" "}
                {getPopulatedName(issueDetail.data.areaId)},{" "}
                {getPopulatedName(issueDetail.data.localBodyId)}
              </p>
              <p className="text-sm text-slate-500">
                {issueDetail.data.address}
              </p>
              <p className="text-xs text-slate-500">
                Submitted {formatDateTime(issueDetail.data.submittedAt)} · Due{" "}
                {formatDateTime(issueDetail.data.dueDate)}
              </p>
              {issueDetail.data.resolutionNote && (
                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
                  Resolution: {issueDetail.data.resolutionNote}
                </p>
              )}
              {issueDetail.data.resolutionEvidence.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {issueDetail.data.resolutionEvidence.map((item, index) => (
                    <a
                      key={`${item.url}-${index}`}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="ct-auth-link text-sm"
                    >
                      View resolution evidence {index + 1}
                    </a>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h3 className="mb-3 font-semibold text-[#173b57]">
                Status timeline
              </h3>
              {issueUpdates.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No public updates have been recorded yet.
                </p>
              ) : (
                <ol className="space-y-4">
                  {issueUpdates.map((update) => (
                    <li
                      key={update._id}
                      className="border-l-2 border-slate-200 pl-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {update.status && (
                          <Badge variant={statusBadgeVariant(update.status)}>
                            {formatStatusLabel(update.status)}
                          </Badge>
                        )}
                        <time className="text-xs text-slate-500">
                          {formatDateTime(update.createdAt)}
                        </time>
                      </div>
                      <p className="mt-1 text-sm font-medium">
                        {update.description}
                      </p>
                      {update.notes && (
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                          {update.notes}
                        </p>
                      )}
                      {update.attachments.map((attachment, index) =>
                        attachment.url ? (
                          <a
                            key={`${attachment.url}-${index}`}
                            href={attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mr-3 mt-2 inline-block text-sm text-blue-700 underline"
                          >
                            {attachment.type || `Attachment ${index + 1}`}
                          </a>
                        ) : null
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
