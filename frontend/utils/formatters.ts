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
