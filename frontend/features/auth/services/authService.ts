import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  AuthError,
} from "../types/authTypes";

// API BASE URL
const API_URL = process.env.NEXT_PUBLIC_API_URL;

// COMMON API REQUEST
const authRequest = async <T>(
  endpoint: string,
  data: object
): Promise<T> => {
  if (!API_URL) {
    throw new Error("API URL is not configured.");
  }

  const response = await fetch(`${API_URL}/auth/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const result = (await response.json()) as T & AuthError;

  if (!response.ok) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
};

// LOGIN
export const loginUser = (
  data: LoginRequest
): Promise<LoginResponse> => {
  return authRequest<LoginResponse>("login", data);
};

// REGISTER
export const registerUser = (
  data: RegisterRequest
): Promise<RegisterResponse> => {
  return authRequest<RegisterResponse>("register", data);
};
