import { apiRequest } from "@/lib/apiClient";

export interface PublicIssue {
  _id: string;
  issueNumber: string;
  title: string;
  description: string;
  address: string;
  status: string;
  submittedAt: string;
  images: { url: string }[];
  categoryId: { _id: string; name: string; icon?: string } | null;
  localBodyId: { _id: string; name: string; type?: string; district?: string } | null;
  areaId: { _id: string; name: string; wardNumber: number } | null;
}
export interface PublicIssuesResponse { success: boolean; count: number; total: number; currentPage: number; totalPages: number; data: PublicIssue[] }
export interface PublicStatsResponse { success: boolean; data: { total: number; resolved: number; pending: number; inProgress: number; statusCounts: Record<string, number> } }

export function getPublicIssues(page = 1, limit = 6): Promise<PublicIssuesResponse> {
  return apiRequest(`/public/issues?page=${page}&limit=${limit}`, { auth: false });
}
export function getPublicStats(): Promise<PublicStatsResponse> {
  return apiRequest("/public/stats", { auth: false });
}
