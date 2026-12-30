import { apiRequest } from "@/lib/apiClient";
import type { IssueStatus } from "@/types";

export interface AuthorizedIssue {
  _id: string;
  issueNumber: string;
  title: string;
  description: string;
  status: IssueStatus;
  categoryId: { _id: string; name: string } | string;
  departmentId: { _id: string; name: string } | string;
  areaId: { _id: string; name: string; wardNumber?: number } | string;
  localBodyId: { _id: string; name: string } | string;
  address?: string | null;
  submittedAt: string;
  dueDate?: string | null;
  resolutionNote?: string | null;
  rejectionReason?: string | null;
}

export interface AuthorizedResponsibility {
  _id: string;
  departmentId: { _id: string; name: string } | string;
  jurisdictionLevel: "ward" | "local_body" | "constituency";
  localBodyId?: { _id: string; name: string } | string | null;
  areaIds: Array<{ _id: string; name: string; wardNumber?: number } | string>;
  categoryIds: Array<{ _id: string; name: string } | string>;
  status: string;
}

export interface AuthorizedDashboardStats {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  rejected: number;
  expired: number;
  activeResponsibilities: number;
}

export interface AuthorizedTimelineUpdate {
  _id: string;
  issueId: string;
  updatedBy?: { _id: string; name: string; role?: string; officialDetails?: { designation?: string } } | string;
  updatedByModel: "User" | "Admin";
  updateType: string;
  status?: IssueStatus | null;
  description: string;
  notes?: string;
  createdAt: string;
}

export interface AuthorizedHistoryComplaint extends AuthorizedIssue {
  timeline: AuthorizedTimelineUpdate[];
}

export interface PageResponse<T> {
  success: boolean;
  data: T;
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface AuthorizedIssueQuery {
  page?: number;
  limit?: number;
  status?: IssueStatus | "";
  categoryId?: string;
  areaId?: string;
  search?: string;
}

const queryString = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const value = params.toString();
  return value ? `?${value}` : "";
};

export const getAuthorizedResponsibilities = (query: { page?: number; limit?: number; status?: string } = {}) =>
  apiRequest<PageResponse<AuthorizedResponsibility[]>>(
    `/authorized/responsibilities${queryString({
      page: query.page,
      limit: query.limit,
      status: query.status,
    })}`
  );

export const getAuthorizedDashboardStats = () =>
  apiRequest<{ success: boolean; data: AuthorizedDashboardStats }>("/authorized/dashboard/stats");

export const getAuthorizedIssues = (query: AuthorizedIssueQuery = {}) =>
  apiRequest<PageResponse<AuthorizedIssue[]>>(
    `/authorized/issues${queryString({
      page: query.page,
      limit: query.limit,
      status: query.status,
      categoryId: query.categoryId,
      areaId: query.areaId,
      search: query.search,
    })}`
  );

export const getAuthorizedUpdates = (query: { page?: number; limit?: number } = {}) =>
  apiRequest<PageResponse<AuthorizedHistoryComplaint[]>>(
    `/authorized/updates${queryString({ page: query.page, limit: query.limit })}`
  );

export const updateAuthorizedIssueStatus = (
  id: string,
  body: {
    status: IssueStatus;
    description?: string;
    rejectionReason?: string;
    resolutionNote?: string;
  }
) =>
  apiRequest<{ success: boolean; data: AuthorizedIssue; message: string }>(
    `/authorized/issues/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body }
  );
