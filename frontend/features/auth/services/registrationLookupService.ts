import { apiRequest } from "@/lib/apiClient";

interface LookupResponse<T> {
  success: boolean;
  count: number;
  data: T[];
}

export interface DepartmentOption {
  _id: string;
  name: string;
}

export interface LocalBodyOption {
  _id: string;
  name: string;
  type: string;
}

export interface AreaOption {
  _id: string;
  name: string;
  wardNumber: number;
}

export interface CategoryOption {
  _id: string;
  name: string;
  departmentId?: DepartmentOption | string;
  sharedDepartmentIds?: (DepartmentOption | string)[];
}

async function getLookupList<T>(
  path: string,
  signal?: AbortSignal
): Promise<T[]> {
  const response = await apiRequest<LookupResponse<T>>(path, {
    auth: false,
    signal,
  });
  if (!response.success || !Array.isArray(response.data)) {
    throw new Error("The server returned invalid registration options.");
  }
  return response.data;
}

export function getResidentIssueDistricts(signal?: AbortSignal) {
  return getLookupList<string>("/locations/districts", signal);
}

export function getResidentIssueLocalBodies(
  district: string,
  signal?: AbortSignal
) {
  const query = new URLSearchParams({ district });
  return getLookupList<LocalBodyOption>(
    `/locations/local-bodies?${query.toString()}`,
    signal
  );
}

export function getResidentIssueAreas(localBodyId: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ localBodyId });
  return getLookupList<AreaOption>(
    `/locations/areas?${query.toString()}`,
    signal
  );
}

export function getRegistrationDepartments(signal?: AbortSignal) {
  return getLookupList<DepartmentOption>("/departments", signal);
}

export function getRegistrationLocalBodies(
  signal?: AbortSignal
) {
  return getLookupList<LocalBodyOption>(
    "/locations/local-bodies",
    signal
  );
}

export function getRegistrationAreas(
  localBodyId: string,
  signal?: AbortSignal
) {
  const query = new URLSearchParams({ localBodyId });
  return getLookupList<AreaOption>(`/locations/areas?${query.toString()}`, signal);
}

export function getRegistrationCategories(
  departmentId?: string,
  signal?: AbortSignal
) {
  const query = departmentId
    ? `?${new URLSearchParams({ departmentId }).toString()}`
    : "";
  return getLookupList<CategoryOption>(`/categories${query}`, signal);
}
