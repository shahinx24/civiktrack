import "@/styles/components/badge.css";
import React from "react";
import { formatStatusLabel } from "@/utils/formatters";

export { formatStatusLabel };

export type BadgeVariant =
  | "blue"
  | "green"
  | "amber"
  | "red"
  | "purple"
  | "teal"
  | "slate";

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export function Badge({
  variant = "slate",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span className={`ct-badge ct-badge--${variant} ${className}`.trim()}>
      {children}
    </span>
  );
}

export function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case "approved":
    case "active":
    case "resolved":
    case "completed":
      return "green";
    case "pending":
    case "in_progress":
    case "awaiting_resources":
      return "amber";
    case "rejected":
    case "expired":
    case "blocked":
    case "suspended":
      return "red";
    case "under_review":
    case "under_inspection":
    case "submitted":
      return "blue";
    case "reopened":
      return "purple";
    default:
      return "slate";
  }
}
