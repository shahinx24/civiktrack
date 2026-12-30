"use client";

import { useCallback, useEffect, useState } from "react";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField, SelectInput, TextArea, TextInput } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorAlert, LoadingState, SuccessAlert } from "@/components/ui/StateBlocks";
import {
  getAuthorizedIssues,
  getAuthorizedResponsibilities,
  updateAuthorizedIssueStatus,
  type AuthorizedIssue,
  type AuthorizedResponsibility,
} from "@/features/authorized/services/authorizedService";
import type { IssueStatus } from "@/types";

const STATUS_LABELS: Record<IssueStatus, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  under_inspection: "Under inspection",
  in_progress: "In progress",
  awaiting_resources: "Awaiting resources",
  resolved: "Resolved",
  rejected: "Rejected",
  expired: "Expired",
  reopened: "Reopened",
};
const reportedLocation = (address?: string | null) => address?.trim() || "Location not provided";

const refName = (ref: { name: string } | string | null | undefined) =>
  typeof ref === "object" && ref ? ref.name : "—";
const refId = (ref: { _id: string } | string) => typeof ref === "string" ? ref : ref._id;

export default function AuthorizedComplaintsPage() {
  const [issues, setIssues] = useState<AuthorizedIssue[]>([]);
  const [search, setSearch] = useState(() =>
    typeof window === "undefined"
      ? ""
      : new URLSearchParams(window.location.search).get("search") ?? ""
  );
  const [status, setStatus] = useState<IssueStatus | "">("");
  const [categoryId, setCategoryId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [responsibilities, setResponsibilities] = useState<AuthorizedResponsibility[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [resolutionIssue, setResolutionIssue] = useState<AuthorizedIssue | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [resolutionError, setResolutionError] = useState("");
  const [rejectionIssue, setRejectionIssue] = useState<AuthorizedIssue | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getAuthorizedIssues({ page, limit: 10, status, search, categoryId, areaId });
      setIssues(response.data);
      setTotalPages(response.pagination.totalPages);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load assigned complaints.");
    } finally {
      setLoading(false);
    }
  }, [areaId, categoryId, page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadIssues(); }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadIssues, search]);

  useEffect(() => {
    let active = true;
    void getAuthorizedResponsibilities({ status: "active", limit: 100 })
      .then((response) => { if (active) setResponsibilities(response.data); })
      .catch(() => { if (active) setResponsibilities([]); });
    return () => { active = false; };
  }, []);

  const categories = Array.from(new Map(
    responsibilities.flatMap((responsibility) => responsibility.categoryIds)
      .map((category) => [refId(category), category] as const)
  ).values());
  const areas = Array.from(new Map(
    responsibilities.flatMap((responsibility) => responsibility.areaIds)
      .map((area) => [refId(area), area] as const)
  ).values());

  const changeStatus = async (issue: AuthorizedIssue, nextStatus: IssueStatus) => {
    if (nextStatus === "resolved") {
      setResolutionIssue(issue);
      setResolutionNote("");
      setResolutionError("");
      return;
    }
    if (nextStatus === "rejected") {
      setRejectionIssue(issue);
      setRejectionReason("");
      setError("");
      return;
    }
    setPendingId(issue._id);
    setError("");
    setSuccessMessage("");
    try {
      await updateAuthorizedIssueStatus(issue._id, { status: nextStatus });
      setSuccessMessage(`Complaint ${issue.issueNumber} was updated.`);
      await loadIssues();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Failed to update complaint status.");
    } finally {
      setPendingId("");
    }
  };

  const closeRejectionModal = () => {
    if (pendingId) return;
    setRejectionIssue(null);
    setRejectionReason("");
  };

  const confirmRejection = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = rejectionReason.trim();
    if (!rejectionIssue || !reason || reason.length > 500) return;

    setPendingId(rejectionIssue._id);
    setError("");
    setSuccessMessage("");
    try {
      await updateAuthorizedIssueStatus(rejectionIssue._id, {
        status: "rejected",
        rejectionReason: reason,
      });
      setSuccessMessage(`Problem ${rejectionIssue.issueNumber} was rejected.`);
      setRejectionIssue(null);
      setRejectionReason("");
      await loadIssues();
    } catch (rejectError) {
      setError(rejectError instanceof Error ? rejectError.message : "Failed to reject problem.");
    } finally {
      setPendingId("");
    }
  };

  const confirmResolution = async () => {
    const note = resolutionNote.trim();
    if (!note) {
      setResolutionError("Enter a resolution note before confirming.");
      return;
    }
    if (note.length > 1000) {
      setResolutionError("Resolution note must be 1000 characters or fewer.");
      return;
    }
    if (!resolutionIssue) return;
    setPendingId(resolutionIssue._id);
    setResolutionError("");
    setError("");
    setSuccessMessage("");
    try {
      await updateAuthorizedIssueStatus(resolutionIssue._id, {
        status: "resolved",
        resolutionNote: note,
      });
      setSuccessMessage(`Complaint ${resolutionIssue.issueNumber} was resolved successfully.`);
      setResolutionIssue(null);
      setResolutionNote("");
      await loadIssues();
    } catch (resolveError) {
      setResolutionError(resolveError instanceof Error ? resolveError.message : "Failed to resolve complaint.");
    } finally {
      setPendingId("");
    }
  };

  return (
    <div className="ct-workspace-section">
      <PageHeader title="Assigned Complaints" subtitle="Review and update complaints assigned to your department and jurisdiction." />
      <FilterBar>
        <TextInput
          aria-label="Search assigned complaints"
          placeholder="Search by issue number or title..."
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
        />
        <SelectInput aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value as IssueStatus | ""); setPage(1); }}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectInput>
        <SelectInput aria-label="Filter by category" value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {categories.map((category) => <option key={refId(category)} value={refId(category)}>{refName(category)}</option>)}
        </SelectInput>
        <SelectInput aria-label="Filter by area" value={areaId} onChange={(event) => { setAreaId(event.target.value); setPage(1); }}>
          <option value="">All areas</option>
          {areas.map((area) => <option key={refId(area)} value={refId(area)}>{refName(area)}</option>)}
        </SelectInput>
      </FilterBar>

      {error && <ErrorAlert message={error} onRetry={() => void loadIssues()} />}
      {successMessage && <SuccessAlert message={successMessage} />}
      {loading ? <LoadingState message="Loading assigned complaints..." /> : issues.length === 0 ? (
        <EmptyState title="No assigned complaints" description="Complaints assigned to your active responsibilities will appear here." />
      ) : (
        <div className="space-y-4">
          {issues.map((issue) => (
            <article key={issue._id} className="ct-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-teal-700">{issue.issueNumber} · {refName(issue.categoryId)}</p>
                  <h2 className="mt-1 text-lg font-bold text-[#173b57]">{issue.title}</h2>
                </div>
                <Badge variant={issue.status === "resolved" ? "teal" : issue.status === "rejected" || issue.status === "expired" ? "red" : "blue"}>{STATUS_LABELS[issue.status]}</Badge>
              </div>
              <p className="mt-3 text-sm text-slate-600">{issue.description}</p>
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reported Location</p>
                <p className="mt-1 text-sm text-slate-800">{reportedLocation(issue.address)}</p>
              </div>
              <p className="mt-2 text-xs text-slate-500">Ward: {refName(issue.areaId)} · Local Body: {refName(issue.localBodyId)} · Due {issue.dueDate ? new Date(issue.dueDate).toLocaleDateString() : "not set"}</p>
              {issue.rejectionReason && <p className="mt-2 text-sm text-red-700">Rejection reason: {issue.rejectionReason}</p>}
              {issue.resolutionNote && <p className="mt-2 text-sm text-emerald-700">Resolution: {issue.resolutionNote}</p>}
              {!["resolved", "rejected", "expired"].includes(issue.status) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {(issue.status === "submitted" || issue.status === "reopened") && <Button size="sm" disabled={!!pendingId} loading={pendingId === issue._id} onClick={() => void changeStatus(issue, "under_review")}>Start review</Button>}
                  {issue.status === "under_review" && <Button size="sm" disabled={!!pendingId} loading={pendingId === issue._id} onClick={() => void changeStatus(issue, "under_inspection")}>Begin inspection</Button>}
                  {issue.status === "under_inspection" && <Button size="sm" disabled={!!pendingId} loading={pendingId === issue._id} onClick={() => void changeStatus(issue, "in_progress")}>Start work</Button>}
                  {["in_progress", "awaiting_resources"].includes(issue.status) && <>
                    {issue.status === "in_progress" && <Button size="sm" variant="outline" disabled={!!pendingId} loading={pendingId === issue._id} onClick={() => void changeStatus(issue, "awaiting_resources")}>Awaiting resources</Button>}
                    <Button size="sm" disabled={!!pendingId} onClick={() => void changeStatus(issue, "resolved")}>Resolve</Button>
                  </>}
                  <Button size="sm" variant="danger" disabled={!!pendingId} onClick={() => void changeStatus(issue, "rejected")}>Reject</Button>
                </div>
              )}
            </article>
          ))}
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </div>
      )}
      {resolutionIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingId) setResolutionIssue(null); }}>
          <section className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="resolve-complaint-title">
            <h2 id="resolve-complaint-title" className="text-xl font-bold text-[#173b57]">Resolve complaint</h2>
            <p className="mt-1 text-sm text-slate-500">{resolutionIssue.issueNumber} · {resolutionIssue.title}</p>
            <div className="mt-5">
              <FormField label="Resolution note" htmlFor="complaint-resolution-note" hint="Describe the work completed (up to 1000 characters)." required>
                <TextArea
                  id="complaint-resolution-note"
                  value={resolutionNote}
                  onChange={(event) => { setResolutionNote(event.target.value); setResolutionError(""); }}
                  maxLength={1000}
                  rows={5}
                  placeholder="Describe how the complaint was resolved..."
                  aria-invalid={Boolean(resolutionError)}
                  required
                  autoFocus
                />
              </FormField>
              {resolutionError && <ErrorAlert message={resolutionError} />}
            </div>
            <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <Button variant="outline" disabled={Boolean(pendingId)} onClick={() => setResolutionIssue(null)}>Cancel</Button>
              <Button loading={pendingId === resolutionIssue._id} disabled={Boolean(pendingId)} onClick={() => void confirmResolution()}>Confirm Resolution</Button>
            </div>
          </section>
        </div>
      )}
      <Modal
        open={Boolean(rejectionIssue)}
        onClose={closeRejectionModal}
        title="Reject Problem"
        subtitle={rejectionIssue?.title}
      >
        <form className="space-y-5 p-5 sm:p-6" onSubmit={(event) => void confirmRejection(event)}>
          <FormField label="Reason for rejection" htmlFor="complaint-rejection-reason" required>
            <TextArea
              id="complaint-rejection-reason"
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              maxLength={500}
              rows={4}
              placeholder="Explain why this problem is being rejected..."
              required
              autoFocus
            />
          </FormField>
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={Boolean(pendingId)} onClick={closeRejectionModal}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={pendingId === rejectionIssue?._id} disabled={!rejectionReason.trim() || rejectionReason.trim().length > 500 || Boolean(pendingId)}>
              Reject Problem
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
