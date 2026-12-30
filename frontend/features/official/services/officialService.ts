import { apiRequest } from "@/lib/apiClient";
import type {
  IssueStatus,
  OfficialPersonnelListResponse,
  OfficialRequestActionResponse,
  OfficialRequestStatus,
  OfficialRequestsListResponse,
  JurisdictionLevel,
} from "@/types";

export interface OfficialDashboardStats {
  totalIssues: number;
  pending: number;
  submitted: number;
  underReview: number;
  assigned: number;
  underInspection: number;
  inProgress: number;
  awaitingResources: number;
  resolved: number;
  rejected: number;
  expired: number;
  overdue: number;
}

export interface OfficialIssueItem {
  _id: string;
  issueNumber: string;
  title: string;
  description: string;
  status: IssueStatus;
  categoryId: { _id: string; name: string } | string;
  localBodyId: { _id: string; name: string; type?: string; district?: string } | string;
  areaId: { _id: string; name: string; wardNumber?: number } | string;
  reportedBy?: { _id: string; name: string; email?: string; phone?: string } | string;
  address: string;
  images: Array<{ url: string; publicId?: string }>;
  submittedAt: string;
  dueDate?: string | null;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
  resolutionEvidence: Array<{ url: string; publicId?: string }>;
  rejectionReason?: string | null;
  rejectedAt?: string | null;
  expiredAt?: string | null;
}

export interface OfficialIssuesQuery {
  page?: number;
  limit?: number;
  status?: IssueStatus | "";
  search?: string;
  categoryId?: string;
  localBodyId?: string;
  areaId?: string;
}

export interface OfficialIssuesResponse {
  success: boolean;
  data: {
    issues: OfficialIssueItem[];
    localBodies: Array<{ _id: string; name: string; type?: string }>;
    categories: Array<{ _id: string; name: string }>;
    areas: Array<{ _id: string; name: string; wardNumber?: number }>;
    pagination: { total: number; page: number; limit: number; totalPages: number };
  };
}

export interface OfficialAnalyticsSummary {
  totalIssues: number;
  resolvedIssues: number;
  pendingIssues: number;
  inProgressIssues: number;
  rejectedIssues: number;
  resolutionRate: number;
  averageResolutionTime: number | null;
  overdueIssues: number;
}

export interface OfficialDepartmentAnalytics extends OfficialAnalyticsSummary {
  departmentId: string;
  departmentName: string;
}

export interface OfficialAnalyticsQuery {
  startDate?: string;
  endDate?: string;
}

const analyticsQueryString = (query: OfficialAnalyticsQuery) => {
  const params = new URLSearchParams();
  if (query.startDate) params.set("startDate", query.startDate);
  if (query.endDate) params.set("endDate", query.endDate);
  const value = params.toString();
  return value ? `?${value}` : "";
};

export function getOfficialReportSummary(
  query: OfficialAnalyticsQuery = {}
): Promise<{ success: boolean; data: OfficialAnalyticsSummary }> {
  return apiRequest<{ success: boolean; data: OfficialAnalyticsSummary }>(
    `/official/reports/summary${analyticsQueryString(query)}`
  );
}

export function getOfficialDepartmentReports(
  query: OfficialAnalyticsQuery = {}
): Promise<{ success: boolean; data: OfficialDepartmentAnalytics[] }> {
  return apiRequest<{ success: boolean; data: OfficialDepartmentAnalytics[] }>(
    `/official/reports/departments${analyticsQueryString(query)}`
  );
}

export function getOfficialDashboardStats(): Promise<{
  success: boolean;
  data: OfficialDashboardStats;
}> {
  return apiRequest<{ success: boolean; data: OfficialDashboardStats }>(
    "/official/dashboard/stats"
  );
}

export function getOfficialIssues(
  query: OfficialIssuesQuery = {}
): Promise<OfficialIssuesResponse> {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  if (query.status) params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  if (query.categoryId) params.set("categoryId", query.categoryId);
  if (query.localBodyId) params.set("localBodyId", query.localBodyId);
  if (query.areaId) params.set("areaId", query.areaId);
  const search = params.toString();
  return apiRequest<OfficialIssuesResponse>(
    `/official/issues${search ? `?${search}` : ""}`
  );
}

export interface OfficialRequestsQuery {
  status?: OfficialRequestStatus | "";
  departmentId?: string;
  search?: string;
  requestId?: string;
  page?: number;
  limit?: number;
}

export function getOfficialRequests(
  query: OfficialRequestsQuery = {}
): Promise<OfficialRequestsListResponse> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.departmentId) params.set("departmentId", query.departmentId);
  if (query.search) params.set("search", query.search);
  if (query.requestId) params.set("requestId", query.requestId);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const search = params.toString();
  return apiRequest<OfficialRequestsListResponse>(
    `/official/requests${search ? `?${search}` : ""}`
  );
}

export function approvePersonnelRequest(
  id: string
): Promise<OfficialRequestActionResponse> {
  return apiRequest<OfficialRequestActionResponse>(
    `/official/requests/${id}/approve`,
    { method: "PUT" }
  );
}

export function rejectPersonnelRequest(
  id: string,
  reason: string
): Promise<OfficialRequestActionResponse> {
  return apiRequest<OfficialRequestActionResponse>(
    `/official/requests/${id}/reject`,
    { method: "PUT", body: { reason } }
  );
}

export interface OfficialPersonnelQuery {
  departmentId?: string;
  accountStatus?: string;
  responsibilityStatus?: string;
  jurisdictionLevel?: JurisdictionLevel | "";
  page?: number;
  limit?: number;
}

export function getOfficialPersonnel(
  query: OfficialPersonnelQuery = {}
): Promise<OfficialPersonnelListResponse> {
  const params = new URLSearchParams();
  if (query.departmentId) params.set("departmentId", query.departmentId);
  if (query.accountStatus) params.set("accountStatus", query.accountStatus);
  if (query.responsibilityStatus) {
    params.set("responsibilityStatus", query.responsibilityStatus);
  }
  if (query.jurisdictionLevel) {
    params.set("jurisdictionLevel", query.jurisdictionLevel);
  }
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const search = params.toString();
  return apiRequest<OfficialPersonnelListResponse>(
    `/official/personnel${search ? `?${search}` : ""}`
  );
}
