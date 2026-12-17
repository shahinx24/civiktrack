import { clearAuthSession, getStoredToken } from "./authStorage";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(
      "API base URL is not configured (NEXT_PUBLIC_API_URL).",
      500
    );
  }

  const { method = "GET", body, auth = true, headers = {}, signal } = options;

  const requestHeaders: Record<string, string> = {
    ...headers,
  };

  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getStoredToken();
    if (!token) {
      throw new ApiError("Authentication required. Please log in.", 401);
    }
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method,
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
          ? body
          : JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError(
      "Unable to connect to the CivicTrack server. Please verify the backend is running.",
      0
    );
  }

  let payload: { message?: string } & Record<string, unknown>;
  try {
    payload = (await response.json()) as { message?: string } & Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (response.status === 401 && auth) {
    clearAuthSession();
  }

  if (!response.ok) {
    throw new ApiError(
      typeof payload.message === "string" && payload.message
        ? payload.message
        : `Request failed with status ${response.status}.`,
      response.status,
      payload
    );
  }

  return payload as T;
}

export async function checkBackendHealth(): Promise<{
  reachable: boolean;
  message: string;
}> {
  if (!API_BASE_URL) {
    return { reachable: false, message: "NEXT_PUBLIC_API_URL is not configured." };
  }
  const rootUrl = API_BASE_URL.replace(/\/api$/, "");
  try {
    const res = await fetch(`${rootUrl}/`, { method: "GET" });
    if (!res.ok) {
      return { reachable: false, message: `Server returned status ${res.status}` };
    }
    const data = (await res.json()) as { message?: string };
    return {
      reachable: true,
      message: data.message || "CivicTrack API is running.",
    };
  } catch {
    return { reachable: false, message: "Backend API is currently unreachable." };
  }
}
