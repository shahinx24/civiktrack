import { apiRequest } from "@/lib/apiClient";
import type { ProfileResponse } from "@/types";

export function getMyProfile(): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>("/auth/me");
}
