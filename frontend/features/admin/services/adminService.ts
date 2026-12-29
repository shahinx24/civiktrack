import { apiRequest } from "@/lib/apiClient";
import type {
  AdminAccountStatus,
  AdminAuditLogsResponse,
  AdminDashboardStats,
  AdminMasterDataActionResponse,
  AdminMasterDataListResponse,
  AdminMasterDataResource,
  AdminUserActionResponse,
  AdminUserDetailResponse,
  AdminUsersListResponse,
  OfficialRequestActionResponse,
  OfficialRequestDetailResponse,
  OfficialRequestsListResponse,
  OfficialRequestStatus,
  OfficialRequestType,
  PendingOfficialRequestsResponse,
} from "@/types";

interface DashboardStatsApiResponse {
  success: boolean;
  message: string;
  data: AdminDashboardStats;
}

export function getAdminDashboardStats(): Promise<DashboardStatsApiResponse> {
  return apiRequest<DashboardStatsApiResponse>("/admin/dashboard/stats");
}

export function getPendingOfficialRequests(): Promise<PendingOfficialRequestsResponse> {
  return apiRequest<PendingOfficialRequestsResponse>("/admin/officials/pending");
}

export interface OfficialRequestsQuery {
  status?: OfficialRequestStatus | "";
  requestType?: OfficialRequestType | "";
  page?: number;
  limit?: number;
}

export function getAllOfficialRequests(
  query: OfficialRequestsQuery = {}
): Promise<OfficialRequestsListResponse> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.requestType) params.set("requestType", query.requestType);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  return apiRequest<OfficialRequestsListResponse>(
    `/admin/officials${qs ? `?${qs}` : ""}`
  );
}

export function getOfficialRequestById(
  id: string
): Promise<OfficialRequestDetailResponse> {
  return apiRequest<OfficialRequestDetailResponse>(`/admin/officials/${id}`);
}

export function approveOfficialRequest(
  id: string
): Promise<OfficialRequestActionResponse> {
  return apiRequest<OfficialRequestActionResponse>(
    `/admin/officials/${id}/approve`,
    {
      method: "PUT",
    }
  );
}

export function rejectOfficialRequest(
  id: string,
  reason: string
): Promise<OfficialRequestActionResponse> {
  return apiRequest<OfficialRequestActionResponse>(
    `/admin/officials/${id}/reject`,
    {
      method: "PUT",
      body: { reason },
    }
  );
}

export interface AdminUsersQuery {
  role?: "resident" | "authorized" | "authorized_official" | "";
  accountStatus?: AdminAccountStatus | "";
  isBlacklisted?: boolean;
  q?: string;
  page?: number;
  limit?: number;
}

export function getAdminUsers(
  query: AdminUsersQuery = {}
): Promise<AdminUsersListResponse> {
  const params = new URLSearchParams();
  if (query.role) params.set("role", query.role);
  if (query.accountStatus) params.set("accountStatus", query.accountStatus);
  if (query.isBlacklisted !== undefined) {
    params.set("isBlacklisted", String(query.isBlacklisted));
  }
  if (query.q) params.set("q", query.q);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  return apiRequest<AdminUsersListResponse>(
    `/admin/users${qs ? `?${qs}` : ""}`
  );
}

export function getAdminUserById(id: string): Promise<AdminUserDetailResponse> {
  return apiRequest<AdminUserDetailResponse>(
    `/admin/users/${encodeURIComponent(id)}`
  );
}

export function updateAdminUserStatus(
  id: string,
  accountStatus: Exclude<AdminAccountStatus, "pending">
): Promise<AdminUserActionResponse> {
  return apiRequest<AdminUserActionResponse>(
    `/admin/users/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: { accountStatus },
    }
  );
}

export function updateAdminUserBlacklist(
  id: string,
  isBlacklisted: boolean,
  reason?: string
): Promise<AdminUserActionResponse> {
  return apiRequest<AdminUserActionResponse>(
    `/admin/users/${encodeURIComponent(id)}/blacklist`,
    {
      method: "PATCH",
      body: { isBlacklisted, ...(reason ? { reason } : {}) },
    }
  );
}

export type AdminMasterDataPayload = Record<
  string,
  string | number | boolean | null | string[]
>;

export interface AdminMasterDataQuery {
  q?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export function getAdminMasterData(
  resource: AdminMasterDataResource,
  query: AdminMasterDataQuery = {}
): Promise<AdminMasterDataListResponse> {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.isActive !== undefined) {
    params.set("isActive", String(query.isActive));
  }
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  return apiRequest<AdminMasterDataListResponse>(
    `/admin/${resource}${qs ? `?${qs}` : ""}`
  );
}

export function createAdminMasterData(
  resource: AdminMasterDataResource,
  payload: AdminMasterDataPayload
): Promise<AdminMasterDataActionResponse> {
  return apiRequest<AdminMasterDataActionResponse>(`/admin/${resource}`, {
    method: "POST",
    body: payload,
  });
}

export function updateAdminMasterData(
  resource: AdminMasterDataResource,
  id: string,
  payload: AdminMasterDataPayload
): Promise<AdminMasterDataActionResponse> {
  return apiRequest<AdminMasterDataActionResponse>(
    `/admin/${resource}/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export function deactivateAdminMasterData(
  resource: AdminMasterDataResource,
  id: string
): Promise<AdminMasterDataActionResponse> {
  return apiRequest<AdminMasterDataActionResponse>(
    `/admin/${resource}/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

export interface AdminAuditLogsQuery {
  action?: string;
  targetModel?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export function getAdminAuditLogs(
  query: AdminAuditLogsQuery = {}
): Promise<AdminAuditLogsResponse> {
  const params = new URLSearchParams();
  if (query.action) params.set("action", query.action);
  if (query.targetModel) params.set("targetModel", query.targetModel);
  if (query.q) params.set("q", query.q);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const qs = params.toString();
  return apiRequest<AdminAuditLogsResponse>(
    `/admin/audit-logs${qs ? `?${qs}` : ""}`
  );
}
