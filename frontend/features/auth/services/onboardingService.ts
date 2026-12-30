import { apiRequest } from "@/lib/apiClient";

interface TutorialStatusResponse {
  success: boolean;
  data: { completedAt: string | null };
}

export const getTutorialStatus = () =>
  apiRequest<TutorialStatusResponse>("/auth/tutorial");

export const completeTutorial = () =>
  apiRequest<TutorialStatusResponse>("/auth/tutorial", { method: "PATCH" });
