"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import {
  getAuthorizedUpdates,
  type AuthorizedHistoryComplaint,
} from "@/features/authorized/services/authorizedService";

const refName = (value: { name: string } | string | null | undefined) =>
  typeof value === "object" && value ? value.name : "—";

export default function AuthorizedHistoryPage() {
  const [complaints, setComplaints] = useState<AuthorizedHistoryComplaint[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getAuthorizedUpdates({ page, limit: 15 });
      setComplaints(response.data);
      setTotalPages(response.pagination.totalPages);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load complaint history.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadHistory(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  return (
    <div className="ct-workspace-section">
      <PageHeader title="Complaint Update History" subtitle="Each complaint appears once. Open a complaint to review its complete action timeline." />
      {error && <ErrorAlert message={error} onRetry={() => { void loadHistory(); }} />}
      {loading ? <LoadingState message="Loading complaint history..." /> : complaints.length === 0 ? (
        <EmptyState title="No history records" description="Complaints you have handled will appear here after you record an update." />
      ) : (
        <div className="space-y-3">
          {complaints.map((complaint) => (
            <details key={complaint._id} className="ct-card overflow-hidden">
              <summary className="cursor-pointer list-none p-5 [&::-webkit-details-marker]:hidden">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-teal-700">{complaint.issueNumber} · {refName(complaint.categoryId)}</p>
                    <h2 className="mt-1 text-base font-bold text-[#173b57]">{complaint.title}</h2>
                    <p className="mt-1 text-xs text-slate-500">Ward: {refName(complaint.areaId)} · Local Body: {refName(complaint.localBodyId)} · {complaint.timeline.length} timeline actions</p>
                  </div>
                  <Badge variant={statusBadgeVariant(complaint.status)}>{formatStatusLabel(complaint.status)}</Badge>
                </div>
              </summary>
              <div className="border-t border-slate-100 px-5 py-4">
                <p className="mb-4 text-sm text-slate-600">{complaint.description}</p>
                <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reported Location</p>
                  <p className="mt-1 text-sm text-slate-800">{complaint.address?.trim() || "Location not provided"}</p>
                </div>
                {complaint.resolutionNote && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><strong>Resolution:</strong> {complaint.resolutionNote}</p>}
                <ol className="space-y-4 border-l-2 border-teal-100 pl-4">
                  {complaint.timeline.map((update) => {
                    const actor = typeof update.updatedBy === "object" && update.updatedBy
                      ? `${update.updatedBy.name}${update.updatedBy.officialDetails?.designation ? ` · ${update.updatedBy.officialDetails.designation}` : ""}`
                      : update.updatedByModel === "Admin" ? "Platform administrator" : "Authorized personnel";
                    return (
                      <li key={update._id} className="relative">
                        <span className="absolute -left-[1.36rem] top-1.5 h-2 w-2 rounded-full bg-teal-600" aria-hidden="true" />
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-[#173b57]">{update.status ? formatStatusLabel(update.status) : formatStatusLabel(update.updateType)}</strong>
                          {update.status && <Badge variant={statusBadgeVariant(update.status)}>{formatStatusLabel(update.status)}</Badge>}
                        </div>
                        <p className="mt-1 text-sm text-slate-700">{update.description}</p>
                        {update.notes && <p className="mt-1 text-sm text-slate-600">{update.notes}</p>}
                        <p className="mt-2 text-xs text-slate-500">{actor} · {refName(complaint.departmentId)} · {new Date(update.createdAt).toLocaleString()}</p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </details>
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
    </div>
  );
}
