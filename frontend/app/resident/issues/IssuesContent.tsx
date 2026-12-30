"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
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
  ResidentIssueResponse,
} from "@/types";
import { formatDate, formatDateTime, formatResidentStatusLabel, getResidentStatusExplanation, getPopulatedName } from "@/utils/formatters";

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
  const rejectionUpdate = issueUpdates.find((update) => update.updateType === "rejection");
  const rejectionReasonFromTimeline = rejectionUpdate?.description.startsWith("Rejection reason:")
    ? rejectionUpdate.description.slice("Rejection reason:".length).trim()
    : rejectionUpdate?.description.trim() && rejectionUpdate.description !== "No rejection reason was provided."
      ? rejectionUpdate.description.trim()
      : "";
  const residentRejectionReason =
    issueDetail?.data.rejectionReason?.trim() || rejectionReasonFromTimeline;
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="My Submitted Complaints"
        subtitle="See your reports and follow each update."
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
            placeholder="Search your reports"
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
              {formatResidentStatusLabel(status)}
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
        <section className="space-y-3" aria-label="Your reports">
          <h2 className="font-semibold text-[#173b57]">{data?.total ?? 0} reports</h2>
          {issues.map((issue) => <article key={issue._id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-[#173b57]">{issue.title}</h3><p className="mt-1 text-sm text-slate-600">{getPopulatedName(issue.areaId)}, {getPopulatedName(issue.localBodyId)}</p></div><Badge variant={statusBadgeVariant(issue.status)}>{formatResidentStatusLabel(issue.status)}</Badge></div>
            <p className="mt-2 text-xs text-slate-500">Reported {formatDate(issue.submittedAt)}</p>
            <p className="mt-2 text-sm text-slate-700">{getResidentStatusExplanation(issue.status)}</p>
            <Button className="mt-3" variant="soft" size="sm" onClick={() => void openDetails(issue._id)}>View report and updates</Button>
          </article>)}
          {totalPages > 1 && <div className="flex items-center justify-between pt-2"><span className="text-sm text-slate-500">Page {page} of {totalPages}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => Math.max(1, value - 1)); }}>Previous</Button><Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setPage((value) => Math.min(totalPages, value + 1)); }}>Next</Button></div></div>}
        </section>
      )}

      <Modal
        open={Boolean(selectedIssueId)}
        onClose={closeDetails}
        title="Complaint details"
        subtitle={issueDetail?.data.title}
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
                  {formatResidentStatusLabel(issueDetail.data.status)}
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
              {issueDetail.data.status === "rejected" && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  Reason for rejection: {residentRejectionReason || "No rejection reason was provided."}
                </p>
              )}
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
                            {formatResidentStatusLabel(update.status)}
                          </Badge>
                        )}
                        <time className="text-xs text-slate-500">
                          {formatDateTime(update.createdAt)}
                        </time>
                      </div>
                      <p className="mt-1 text-sm font-medium">
                        {update.updateType === "rejection"
                          ? `Reason for rejection: ${residentRejectionReason || (update.description.startsWith("Rejection reason:") ? update.description.slice("Rejection reason:".length).trim() : "No rejection reason was provided.")}`
                          : update.description}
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
