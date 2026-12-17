import { apiRequest } from "@/lib/apiClient";
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from "../types/authTypes";

export const loginUser = (data: LoginRequest): Promise<LoginResponse> => {
  return apiRequest<LoginResponse>("/auth/login", {
    method: "POST",
    body: data,
    auth: false,
  });
};

export const registerUser = (
  data: RegisterRequest
): Promise<RegisterResponse> => {
  return apiRequest<RegisterResponse>("/auth/register", {
    method: "POST",
    body: data,
    auth: false,
  });
};
