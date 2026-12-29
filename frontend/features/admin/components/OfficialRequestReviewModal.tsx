"use client";

import "@/styles/pages/admin.css";
import "@/styles/components/state-blocks.css";
import React, { useEffect, useState } from "react";
import {
  Badge,
  formatStatusLabel,
  statusBadgeVariant,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField, TextArea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  ErrorAlert,
  LoadingState,
  SuccessAlert,
} from "@/components/ui/StateBlocks";
import {
  approveOfficialRequest,
  getOfficialRequestById,
  rejectOfficialRequest,
} from "@/features/admin/services/adminService";
import type { OfficialRequestItem } from "@/types";
import {
  formatDateTime,
  getApplicantSummary,
  getPopulatedName,
} from "@/utils/formatters";

interface OfficialRequestReviewModalProps {
  requestId: string | null;
  onClose: () => void;
  onUpdated: () => void;
}

function OfficialRequestReviewContent({
  requestId,
  onUpdated,
}: {
  requestId: string;
  onUpdated: () => void;
}) {
  const [detail, setDetail] = useState<OfficialRequestItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    getOfficialRequestById(requestId)
      .then((res) => {
        if (!active) return;
        setDetail(res.data);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load official request details."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestId]);

  const canAdminReview =
    detail &&
    detail.status === "pending" &&
    detail.requestedRole === "authorized_official" &&
    detail.requestType === "registration";

  const handleApprove = async () => {
    if (!detail) return;
    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await approveOfficialRequest(detail._id);
      setDetail((prev) => (prev ? { ...prev, ...res.data } : res.data));
      setSuccess(res.message || "Official request approved.");
      onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to approve request."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;

    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setError("A rejection reason is required.");
      return;
    }
    if (trimmed.length > 500) {
      setError("Rejection reason cannot exceed 500 characters.");
      return;
    }

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await rejectOfficialRequest(detail._id, trimmed);
      setDetail((prev) => (prev ? { ...prev, ...res.data } : res.data));
      setSuccess(res.message || "Official request rejected.");
      setShowRejectBox(false);
      onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reject request."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const applicant = detail ? getApplicantSummary(detail.userId) : null;

  if (loading) {
    return <LoadingState message="Loading request details..." />;
  }

  if (error && !detail) {
    return <ErrorAlert message={error} />;
  }

  if (!detail || !applicant) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="ct-detail-summary">
        <div>
          <p className="text-base font-bold text-[#173b57]">{applicant.name}</p>
          <p className="text-xs text-slate-600">
            {applicant.email}
            {applicant.phone ? ` · ${applicant.phone}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="blue">{formatStatusLabel(detail.requestedRole)}</Badge>
          <Badge variant={statusBadgeVariant(detail.status)}>
            {formatStatusLabel(detail.status)}
          </Badge>
        </div>
      </div>

      <dl className="ct-detail-grid">
        <div>
          <dt className="ct-profile-grid__label">Request Type</dt>
          <dd className="ct-profile-grid__value">
            {formatStatusLabel(detail.requestType)}
          </dd>
        </div>
        <div>
          <dt className="ct-profile-grid__label">Designation</dt>
          <dd className="ct-profile-grid__value">{detail.designation || "—"}</dd>
        </div>
        <div>
          <dt className="ct-profile-grid__label">Local Body</dt>
          <dd className="ct-profile-grid__value">
            {getPopulatedName(detail.localBodyId)}
          </dd>
        </div>
        <div>
          <dt className="ct-profile-grid__label">Department</dt>
          <dd className="ct-profile-grid__value">
            {getPopulatedName(detail.departmentId)}
          </dd>
        </div>
        <div>
          <dt className="ct-profile-grid__label">Jurisdiction Level</dt>
          <dd className="ct-profile-grid__value">
            {detail.jurisdictionLevel
              ? formatStatusLabel(detail.jurisdictionLevel)
              : "Local Body (MLA)"}
          </dd>
        </div>
        <div>
          <dt className="ct-profile-grid__label">Local Body</dt>
          <dd className="ct-profile-grid__value">
            {getPopulatedName(detail.localBodyId)}
          </dd>
        </div>
        <div>
          <dt className="ct-profile-grid__label">Submitted At</dt>
          <dd className="mt-0.5 text-slate-700">
            {formatDateTime(detail.createdAt)}
          </dd>
        </div>
        <div>
          <dt className="ct-profile-grid__label">Reviewed At</dt>
          <dd className="mt-0.5 text-slate-700">
            {formatDateTime(detail.reviewedAt, "Not yet reviewed")}
          </dd>
        </div>
      </dl>

      {detail.requestedAreaIds.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-500">
            Requested Wards / Areas
          </p>
          <div className="flex flex-wrap gap-1.5">
            {detail.requestedAreaIds.map((area, idx) => (
              <Badge key={idx} variant="slate">
                {getPopulatedName(area)}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {detail.requestedCategoryIds.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-500">
            Requested Categories
          </p>
          <div className="flex flex-wrap gap-1.5">
            {detail.requestedCategoryIds.map((cat, idx) => (
              <Badge key={idx} variant="teal">
                {getPopulatedName(cat)}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {detail.documents.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-500">
            Supporting Documents
          </p>
          <ul className="space-y-1.5">
            {detail.documents.map((doc, idx) => (
              <li key={idx} className="ct-doc-item">
                <span className="font-semibold text-[#173b57]">{doc.type}</span>
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ct-auth-link"
                >
                  Open Document ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detail.status === "rejected" && detail.reviewReason && (
        <div className="ct-alert ct-alert--error">
          <div>
            <strong className="block font-semibold">Rejection Reason</strong>
            <p className="mt-1 text-xs">{detail.reviewReason}</p>
          </div>
        </div>
      )}

      {detail.status === "pending" && !canAdminReview && (
        <div className="ct-backend-notice">
          Per backend authorization rules, requests for{" "}
          <code className="font-mono">authorized</code> personnel (or
          jurisdiction/permission changes) must be reviewed by an Authorized
          Official (MLA) rather than Platform Admin.
        </div>
      )}

      {error && <ErrorAlert message={error} />}
      {success && <SuccessAlert message={success} />}

      {canAdminReview && !showRejectBox && (
        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          <Button
            variant="outline"
            onClick={() => setShowRejectBox(true)}
            disabled={actionLoading}
          >
            Reject Request
          </Button>
          <Button
            variant="primary"
            onClick={handleApprove}
            loading={actionLoading}
          >
            Approve MLA Account
          </Button>
        </div>
      )}

      {canAdminReview && showRejectBox && (
        <form
          onSubmit={handleReject}
          className="space-y-3 border-t border-slate-100 pt-4"
        >
          <FormField
            label="Rejection Reason"
            htmlFor="reject-reason"
            hint="Required · maximum 500 characters"
            required
          >
            <TextArea
              id="reject-reason"
              maxLength={500}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide a clear reason for rejecting this official request..."
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowRejectBox(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={actionLoading}>
              Confirm Rejection
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function OfficialRequestReviewModal({
  requestId,
  onClose,
  onUpdated,
}: OfficialRequestReviewModalProps) {
  return (
    <Modal
      open={Boolean(requestId)}
      onClose={onClose}
      title="Official Request Details"
      subtitle={requestId ? `Request ID: ${requestId}` : undefined}
      size="lg"
    >
      {requestId && (
        <OfficialRequestReviewContent
          key={requestId}
          requestId={requestId}
          onUpdated={onUpdated}
        />
      )}
    </Modal>
  );
}
