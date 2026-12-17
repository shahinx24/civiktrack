import { apiRequest } from "@/lib/apiClient";
import type {
  OfficialPersonnelListResponse,
  OfficialRequestActionResponse,
  OfficialRequestStatus,
  OfficialRequestsListResponse,
  JurisdictionLevel,
} from "@/types";

export interface OfficialRequestsQuery {
  status?: OfficialRequestStatus | "";
  departmentId?: string;
  search?: string;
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
