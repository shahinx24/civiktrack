import { apiRequest } from "@/lib/apiClient";
import type {
  CreateResidentIssueRequest,
  IssueStatus,
  NotificationActionResponse,
  NotificationsResponse,
  ResidentIssueResponse,
  ResidentIssueUpdatesResponse,
  ResidentIssuesResponse,
} from "@/types";

export interface ResidentIssuesQuery {
  status?: IssueStatus | "";
  categoryId?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export function getMyIssues(
  query: ResidentIssuesQuery = {}
): Promise<ResidentIssuesResponse> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.categoryId) params.set("categoryId", query.categoryId);
  if (query.q) params.set("q", query.q);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const search = params.toString();
  return apiRequest<ResidentIssuesResponse>(
    `/issues/my${search ? `?${search}` : ""}`
  );
}

export function submitResidentIssue(
  issue: CreateResidentIssueRequest
): Promise<ResidentIssueResponse> {
  return apiRequest<ResidentIssueResponse>("/issues", {
    method: "POST",
    body: issue,
  });
}

export function getResidentIssue(
  id: string
): Promise<ResidentIssueResponse> {
  return apiRequest<ResidentIssueResponse>(
    `/issues/${encodeURIComponent(id)}`
  );
}

export function getResidentIssueUpdates(
  id: string
): Promise<ResidentIssueUpdatesResponse> {
  return apiRequest<ResidentIssueUpdatesResponse>(
    `/issues/${encodeURIComponent(id)}/updates`
  );
}

export interface NotificationsQuery {
  isRead?: boolean;
  type?: string;
  page?: number;
  limit?: number;
}

export function getNotifications(
  query: NotificationsQuery = {}
): Promise<NotificationsResponse> {
  const params = new URLSearchParams();
  if (query.isRead !== undefined) {
    params.set("isRead", String(query.isRead));
  }
  if (query.type) params.set("type", query.type);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const search = params.toString();
  return apiRequest<NotificationsResponse>(
    `/notifications${search ? `?${search}` : ""}`
  );
}

export function markNotificationRead(
  id: string
): Promise<NotificationActionResponse> {
  return apiRequest<NotificationActionResponse>(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: "PATCH" }
  ).then((response) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("civictrack:notifications-updated"));
    }
    return response;
  });
}

export function markAllNotificationsRead(): Promise<NotificationActionResponse> {
  return apiRequest<NotificationActionResponse>("/notifications/read-all", {
    method: "PATCH",
  }).then((response) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("civictrack:notifications-updated"));
    }
    return response;
  });
}
