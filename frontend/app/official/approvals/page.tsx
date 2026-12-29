"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { FilterBar } from "@/components/common/FilterBar";
import {
  Badge,
  formatStatusLabel,
  statusBadgeVariant,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { FormField, SelectInput, TextArea, TextInput } from "@/components/ui/Input";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  SuccessAlert,
} from "@/components/ui/StateBlocks";
import {
  approvePersonnelRequest,
  getOfficialRequests,
  rejectPersonnelRequest,
} from "@/features/official/services/officialService";
import type {
  OfficialRequestItem,
  OfficialRequestStatus,
  OfficialRequestsListResponse,
} from "@/types";
import {
  formatDate,
  formatDateTime,
  getApplicantSummary,
  getPopulatedName,
} from "@/utils/formatters";

export default function OfficialApprovalsPage() {
  const [status, setStatus] = useState<OfficialRequestStatus | "">("");
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState<OfficialRequestsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [linkedRequestId, setLinkedRequestId] = useState("");
  const [loadedRequestId, setLoadedRequestId] = useState("");
  const linkedRequestHandled = useRef(false);

  useEffect(() => {
    const requestId = new URLSearchParams(window.location.search).get("requestId");
    if (!requestId) return;
    const timer = window.setTimeout(() => setLinkedRequestId(requestId), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSubmittedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const queryRequestId = linkedRequestId;
    getOfficialRequests({
      status,
      departmentId,
      search: submittedSearch,
      requestId: linkedRequestId || undefined,
      page,
      limit: 10,
    })
      .then((response) => {
        if (active) {
          setResult(response);
          setLoadedRequestId(queryRequestId);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Failed to load personnel requests."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [status, departmentId, submittedSearch, page, refreshKey, linkedRequestId]);

  useEffect(() => {
    if (
      !linkedRequestId ||
      loadedRequestId !== linkedRequestId ||
      !result ||
      linkedRequestHandled.current
    ) return;
    linkedRequestHandled.current = true;
    if (result.data.some((request) => request._id === linkedRequestId)) {
      const timer = window.setTimeout(() => setSelectedId(linkedRequestId), 0);
      return () => window.clearTimeout(timer);
    }
  }, [linkedRequestId, loadedRequestId, result]);

  const requests = result?.data || [];
  const selectedRequest =
    requests.find((request) => request._id === selectedId) ?? null;

  const refresh = useCallback(() => {
    setLoading(true);
    setError("");
    setRefreshKey((key) => key + 1);
  }, []);

  const closeDetails = () => {
    setSelectedId(null);
    setDecision(null);
    setActionError("");
    setRejectReason("");
  };

  const submitDecision = async () => {
    if (!selectedRequest || !decision) return;
    if (decision === "reject" && !rejectReason.trim()) {
      setActionError("A rejection reason is required.");
      return;
    }

    setActionLoading(true);
    setActionError("");
    setSuccess("");
    try {
      const response =
        decision === "approve"
          ? await approvePersonnelRequest(selectedRequest._id)
          : await rejectPersonnelRequest(
              selectedRequest._id,
              rejectReason.trim()
            );
      setSuccess(response.message);
      closeDetails();
      refresh();
    } catch (requestError) {
      setActionError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update this request."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const columns: DataTableColumn<OfficialRequestItem>[] = [
    {
      key: "personnel",
      header: "Personnel",
      render: (request) => {
        const applicant = getApplicantSummary(request.userId);
        return (
          <>
            <p className="ct-table__primary">{applicant.name}</p>
            <p className="ct-table__secondary">
              {applicant.email}
              {applicant.phone ? ` · ${applicant.phone}` : ""}
            </p>
          </>
        );
      },
    },
    {
      key: "department",
      header: "Department",
      render: (request) => {
        const responsibility =
          request.responsibilityId &&
          typeof request.responsibilityId !== "string"
            ? request.responsibilityId
            : null;
        return getPopulatedName(
          request.departmentId ||
            responsibility?.departmentId
        );
      },
    },
    {
      key: "designation",
      header: "Designation",
      render: (request) => request.designation || "—",
    },
    {
      key: "jurisdiction",
      header: "Local Body / Jurisdiction",
      render: (request) => {
        const responsibility =
          request.responsibilityId &&
          typeof request.responsibilityId !== "string"
            ? request.responsibilityId
            : null;
        return [
          request.localBodyId || responsibility?.localBodyId
            ? getPopulatedName(
                request.localBodyId || responsibility?.localBodyId
              )
            : null,
        ]
          .filter(Boolean)
          .join(" · ");
      },
    },
    {
      key: "requestType",
      header: "Request Type",
      render: (request) => formatStatusLabel(request.requestType),
    },
    {
      key: "status",
      header: "Status",
      render: (request) => (
        <Badge variant={statusBadgeVariant(request.status)}>
          {formatStatusLabel(request.status)}
        </Badge>
      ),
    },
    {
      key: "createdAt",
      header: "Submitted",
      render: (request) => formatDate(request.createdAt),
    },
    {
      key: "action",
      header: "Details",
      align: "right",
      render: (request) => (
        <Button
          size="sm"
          variant="soft"
          onClick={() => {
            setSelectedId(request._id);
            setDecision(null);
            setActionError("");
          }}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Personnel Requests & Approvals"
        subtitle="Review Authorized Personnel requests within your assigned Local Body."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {success && <SuccessAlert message={success} />}

      <FilterBar>
        <SelectInput
          aria-label="Filter requests by status"
          value={status}
          onChange={(event) => {
            setLoading(true);
            setError("");
            setStatus(event.target.value as OfficialRequestStatus | "");
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter requests by department"
          value={departmentId}
          onChange={(event) => {
            setLoading(true);
            setError("");
            setDepartmentId(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All departments</option>
          {(result?.filters.departments || []).map((department) => (
            <option key={department._id} value={department._id}>
              {department.name}
            </option>
          ))}
        </SelectInput>
        <TextInput
          aria-label="Search personnel requests"
          placeholder="Search name, email, phone, or designation"
          value={search}
          onChange={(event) => {
            setLoading(true);
            setError("");
            setSearch(event.target.value);
          }}
        />
      </FilterBar>

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {loading ? (
        <LoadingState message="Loading Local Body personnel requests..." />
      ) : error ? null : requests.length === 0 ? (
        <EmptyState
          title="No personnel requests found"
          description="There are no requests matching the selected filters."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={requests}
          rowKey={(request) => request._id}
          pagination={{
            page,
            totalPages: Math.max(1, result?.totalPages || 1),
            onPageChange: (nextPage) => {
              setLoading(true);
              setError("");
              setPage(nextPage);
            },
          }}
        />
      )}

      <Modal
        open={Boolean(selectedRequest)}
        onClose={() => {
          if (!actionLoading) closeDetails();
        }}
        title="Personnel Request Details"
        subtitle={selectedRequest ? `Request ID: ${selectedRequest._id}` : undefined}
        size="lg"
      >
        {selectedRequest && (
          <div className="space-y-5">
            {(() => {
              const applicant = getApplicantSummary(selectedRequest.userId);
              const responsibility =
                selectedRequest.responsibilityId &&
                typeof selectedRequest.responsibilityId !== "string"
                  ? selectedRequest.responsibilityId
                  : null;
              return (
                <>
                  <div className="ct-detail-summary">
                    <div>
                      <p className="text-base font-bold text-[#173b57]">
                        {applicant.name}
                      </p>
                      <p className="text-xs text-slate-600">
                        {applicant.email}
                        {applicant.phone ? ` · ${applicant.phone}` : ""}
                      </p>
                    </div>
                    <Badge variant={statusBadgeVariant(selectedRequest.status)}>
                      {formatStatusLabel(selectedRequest.status)}
                    </Badge>
                  </div>
                  <dl className="ct-detail-grid">
                    <div>
                      <dt className="ct-profile-grid__label">Request Type</dt>
                      <dd className="ct-profile-grid__value">
                        {formatStatusLabel(selectedRequest.requestType)}
                      </dd>
                    </div>
                    <div>
                      <dt className="ct-profile-grid__label">Designation</dt>
                      <dd className="ct-profile-grid__value">
                        {selectedRequest.designation || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="ct-profile-grid__label">Department</dt>
                      <dd className="ct-profile-grid__value">
                        {getPopulatedName(
                          selectedRequest.departmentId ||
                            responsibility?.departmentId
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="ct-profile-grid__label">Jurisdiction</dt>
                      <dd className="ct-profile-grid__value">
                        {selectedRequest.jurisdictionLevel
                          ? formatStatusLabel(selectedRequest.jurisdictionLevel)
                          : responsibility?.jurisdictionLevel
                            ? formatStatusLabel(responsibility.jurisdictionLevel)
                            : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="ct-profile-grid__label">Local Body</dt>
                      <dd className="ct-profile-grid__value">
                        {getPopulatedName(
                          selectedRequest.localBodyId ||
                            responsibility?.localBodyId
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="ct-profile-grid__label">Submitted</dt>
                      <dd className="ct-profile-grid__value">
                        {formatDateTime(selectedRequest.createdAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="ct-profile-grid__label">Reviewed</dt>
                      <dd className="ct-profile-grid__value">
                        {formatDateTime(
                          selectedRequest.reviewedAt,
                          "Not yet reviewed"
                        )}
                      </dd>
                    </div>
                  </dl>
                </>
              );
            })()}

            {selectedRequest.requestedAreaIds.length > 0 && (
              <div>
                <p className="ct-profile-grid__label">Requested wards / areas</p>
                <p className="mt-1 text-sm">
                  {selectedRequest.requestedAreaIds
                    .map((area) => getPopulatedName(area))
                    .join(", ")}
                </p>
              </div>
            )}
            {selectedRequest.requestedCategoryIds.length > 0 && (
              <div>
                <p className="ct-profile-grid__label">Requested categories</p>
                <p className="mt-1 text-sm">
                  {selectedRequest.requestedCategoryIds
                    .map((category) => getPopulatedName(category))
                    .join(", ")}
                </p>
              </div>
            )}
            {selectedRequest.documents.length > 0 && (
              <div>
                <p className="ct-profile-grid__label">Supporting documents</p>
                <ul className="mt-2 space-y-2">
                  {selectedRequest.documents.map((document, index) => (
                    <li key={`${document.type}-${index}`} className="ct-doc-item">
                      <span>{document.type}</span>
                      <a
                        href={document.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ct-auth-link"
                      >
                        Open document
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {selectedRequest.status === "approved" && (
              <div className="ct-alert ct-alert--success">Approved successfully.</div>
            )}
            {selectedRequest.status === "rejected" && selectedRequest.reviewReason && (
              <div className="ct-alert ct-alert--error">
                Rejection reason: {selectedRequest.reviewReason}
              </div>
            )}

            {actionError && <ErrorAlert message={actionError} />}
            {selectedRequest.status === "pending" && !decision && (
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setDecision("reject")}
                  disabled={actionLoading}
                >
                  Reject
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setDecision("approve")}
                  disabled={actionLoading}
                >
                  Approve
                </Button>
              </div>
            )}
            {decision === "approve" && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-700">
                  Approve this request and activate or update the personnel account?
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => setDecision(null)}
                    disabled={actionLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    loading={actionLoading}
                    onClick={submitDecision}
                  >
                    Confirm approval
                  </Button>
                </div>
              </div>
            )}
            {decision === "reject" && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <FormField
                  label="Rejection reason"
                  htmlFor="official-rejection-reason"
                  hint="Required, up to 500 characters"
                  required
                >
                  <TextArea
                    id="official-rejection-reason"
                    value={rejectReason}
                    maxLength={500}
                    onChange={(event) => setRejectReason(event.target.value)}
                    placeholder="Explain why this request is being rejected."
                    required
                  />
                </FormField>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => setDecision(null)}
                    disabled={actionLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    loading={actionLoading}
                    onClick={submitDecision}
                  >
                    Confirm rejection
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
