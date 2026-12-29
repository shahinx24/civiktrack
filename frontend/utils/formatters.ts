import type { PopulatedRef, PopulatedUserRef } from "@/types";

export function getPopulatedName(
  value: PopulatedRef | string | null | undefined,
  fallback = "—"
): string {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  return value.name || value._id || fallback;
}

export function getApplicantSummary(
  value: PopulatedUserRef | string | null | undefined,
  fallbackName = "Unknown Applicant"
): { name: string; email: string; phone?: string } {
  if (!value || typeof value === "string") {
    return { name: value || fallbackName, email: "—" };
  }
  return {
    name: value.name || fallbackName,
    email: value.email || "—",
    phone: value.phone,
  };
}

export function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatResidentStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    submitted: "Report Received",
    under_review: "Being Checked",
    under_inspection: "Being Checked",
    in_progress: "Work Is Going On",
    awaiting_resources: "Waiting for Materials",
    resolved: "Fixed",
    rejected: "Report Not Accepted",
    expired: "Past Due",
    reopened: "Being Checked",
  };
  return labels[status] || formatStatusLabel(status);
}

export function getResidentStatusExplanation(status: string): string {
  const explanations: Record<string, string> = {
    submitted: "Your report has been sent to the team.",
    under_review: "The team is checking the problem.",
    under_inspection: "The team is checking the problem.",
    in_progress: "The team is working to fix the problem.",
    awaiting_resources: "The team needs materials before work can continue.",
    resolved: "The team has marked this problem as fixed.",
    rejected: "The team could not accept this report.",
    expired: "This report passed its response date.",
    reopened: "The team is checking this problem again.",
  };
  return explanations[status] || "See the latest update for more information.";
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

export function formatDateTime(
  value: string | Date | null | undefined,
  fallback = "—"
): string {
  if (!value) return fallback;
  return new Date(value).toLocaleString();
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
