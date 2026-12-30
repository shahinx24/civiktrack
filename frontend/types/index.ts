export type UserRole = "resident" | "authorized" | "authorized_official";
export type AppRole = UserRole | "admin";
export type AccountType = "admin" | "user";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  accountStatus: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  localBodyId?: string;
  areaId?: string;
}

export interface AuthAdmin {
  id: string;
  name: string;
  email: string;
  role: "admin";
}

export interface UserProfile extends AuthUser {
  accountType: "user";
  profileImage?: string;
}

export interface AdminProfile extends AuthAdmin {
  accountType: "admin";
  isActive: boolean;
}

export type AccountProfile = UserProfile | AdminProfile;

export interface ProfileResponse {
  success: boolean;
  message?: string;
  data: AccountProfile;
}

export interface AuthSession {
  token: string;
  accountType: AccountType;
  account: AuthUser | AuthAdmin;
}

export interface JwtPayload {
  id: string;
  role: AppRole;
  accountType: AccountType;
  exp?: number;
  iat?: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  accountType: AccountType;
  admin?: AuthAdmin;
  user?: AuthUser;
}

export type JurisdictionLevel = "ward" | "local_body" | "constituency";

export interface RegisterRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
  role?: UserRole;
  designation?: string;
  areaId?: string;
  departmentId?: string;
  jurisdictionLevel?: JurisdictionLevel;
  localBodyId?: string;
  requestedAreaIds?: string[];
  requestedCategoryIds?: string[];
  [key: string]: unknown;
}

export interface RegisterResponse {
  success: boolean;
  message: string;
  user: AuthUser;
  request?: {
    id: string;
    status: string;
  };
}

export interface SendVerificationRequest {
  email: string;
}

export interface SendVerificationResponse {
  success: boolean;
  message: string;
  data?: {
    email: string;
    expiresInSeconds: number;
    resendAfterSeconds: number;
  };
  retryAfterSeconds?: number;
}

export interface VerifyRegistrationRequest {
  email: string;
  code: string;
}

export interface VerifyRegistrationResponse {
  success: boolean;
  message: string;
  data?: {
    id: string;
    email: string;
    phone: string;
    isEmailVerified: boolean;
    isPhoneVerified: boolean;
  };
}

export interface ApiErrorResponse {
  success: false;
  message: string;
}

export interface IssueStatusBreakdown {
  _id: string;
  count: number;
}

export interface AdminDashboardStats {
  users: {
    total: number;
    residents: number;
    authorizedPersons: number;
    authorizedOfficials: number;
    blacklisted: number;
  };
  issues: {
    total: number;
    pending: number;
    resolved: number;
    rejected: number;
    expired: number;
    reopened: number;
    statistics: IssueStatusBreakdown[];
  };
  officialRequests: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
}

export type OfficialRequestStatus = "pending" | "approved" | "rejected";
export type OfficialRequestType =
  | "registration"
  | "jurisdiction_change"
  | "role_change"
  | "permission_change";

export interface PopulatedRef {
  _id: string;
  name: string;
}

export interface PopulatedUserRef {
  _id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface OfficialRequestDocument {
  type: string;
  url: string;
  publicId?: string;
}

export interface OfficialRequestItem {
  _id: string;
  userId: PopulatedUserRef | string | null;
  requestType: OfficialRequestType;
  requestedRole: "authorized" | "authorized_official";
  responsibilityId?: OfficialResponsibilityRef | string | null;
  designation?: string;
  departmentId?: PopulatedRef | string | null;
  jurisdictionLevel?: JurisdictionLevel | null;
  constituencyId?: PopulatedRef | string | null;
  localBodyId?: PopulatedRef | string | null;
  requestedAreaIds: (PopulatedRef | string)[];
  requestedCategoryIds: (PopulatedRef | string)[];
  documents: OfficialRequestDocument[];
  status: OfficialRequestStatus;
  reviewedBy?: string | null;
  reviewedByModel?: "Admin" | "User" | null;
  reviewReason?: string;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfficialResponsibilityRef {
  _id: string;
  departmentId?: PopulatedRef | string | null;
  jurisdictionLevel?: JurisdictionLevel;
  constituencyId?: PopulatedRef | string | null;
  localBodyId?: PopulatedRef | string | null;
}

export interface OfficialRequestsFilters {
  departments: PopulatedRef[];
}

export interface OfficialRequestsListResponse {
  success: boolean;
  count: number;
  total: number;
  currentPage: number;
  totalPages: number;
  filters: OfficialRequestsFilters;
  data: OfficialRequestItem[];
}

export interface PendingOfficialRequestsResponse {
  success: boolean;
  count: number;
  data: OfficialRequestItem[];
}

export interface OfficialRequestDetailResponse {
  success: boolean;
  data: OfficialRequestItem;
}

export interface OfficialRequestActionResponse {
  success: boolean;
  message: string;
  data: OfficialRequestItem;
}

export interface OfficialPersonnelResponsibility {
  _id: string;
  departmentId: PopulatedRef | string;
  jurisdictionLevel: JurisdictionLevel;
  constituencyId: PopulatedRef | string;
  localBodyId?: PopulatedRef | string | null;
  areaIds: PopulatedRef[];
  categoryIds: PopulatedRef[];
  status: "active" | "inactive" | "suspended" | "expired";
}

export interface OfficialPersonnelItem {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  accountStatus: "pending" | "active" | "blocked" | "suspended";
  officialDetails?: {
    designation?: string;
  };
  responsibilities: OfficialPersonnelResponsibility[];
}

export interface OfficialPersonnelListResponse {
  success: boolean;
  count: number;
  total: number;
  currentPage: number;
  totalPages: number;
  filters: OfficialRequestsFilters;
  data: OfficialPersonnelItem[];
}

export type AdminAccountStatus = "pending" | "active" | "blocked" | "suspended";

export interface AdminUserItem {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  accountStatus: AdminAccountStatus;
  isBlacklisted: boolean;
  blacklistReason?: string;
  blacklistedBy?: PopulatedUserRef | string | null;
  blacklistedAt?: string | null;
  officialDetails?: {
    designation?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserAuditLog {
  _id: string;
  action: string;
  description: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  performedBy?: PopulatedUserRef | string | null;
  createdAt: string;
}

export interface AdminUsersListResponse {
  success: boolean;
  count: number;
  total: number;
  currentPage: number;
  totalPages: number;
  data: AdminUserItem[];
}

export interface AdminUserDetailResponse {
  success: boolean;
  data: AdminUserItem;
  auditLogs: AdminUserAuditLog[];
}

export interface AdminUserActionResponse {
  success: boolean;
  message: string;
  data: AdminUserItem;
}

export type AdminMasterDataResource =
  | "constituencies"
  | "local-bodies"
  | "areas"
  | "departments"
  | "categories";

export interface AdminMasterDataReference {
  _id: string;
  name: string;
  code?: string;
  constituencyCode?: string;
  constituencyId?: AdminMasterDataReference | string;
}

export interface AdminMasterDataRecord {
  _id: string;
  name: string;
  isActive: boolean;
  district?: string;
  state?: string;
  constituencyCode?: string;
  type?:
    | "Grama Panchayat"
    | "Block Panchayat"
    | "District Panchayat"
    | "Municipality"
    | "Municipal Corporation";
  code?: string;
  wardCount?: number;
  actualWardCount?: number;
  wardRecordCount?: number;
  constituencyId?: AdminMasterDataReference | string | null;
  localBodyId?: AdminMasterDataReference | string | null;
  wardNumber?: number;
  pincode?: string | null;
  description?: string;
  icon?: string | null;
  departmentId?: AdminMasterDataReference | string | null;
  sharedDepartmentIds?: (AdminMasterDataReference | string)[];
  resolutionTime?: number;
  resolutionTimeUnit?: "hours" | "days";
  createdAt: string;
  updatedAt: string;
}

export interface AdminMasterDataListResponse {
  success: boolean;
  count: number;
  total: number;
  currentPage: number;
  totalPages: number;
  data: AdminMasterDataRecord[];
}

export interface AdminMasterDataActionResponse {
  success: boolean;
  message: string;
  data: AdminMasterDataRecord;
}

export interface AdminAuditLogItem {
  _id: string;
  action: string;
  targetId?: string | null;
  targetModel?: string | null;
  description: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  performedBy?: PopulatedUserRef | string | null;
  createdAt: string;
}

export interface AdminAuditLogsResponse {
  success: boolean;
  count: number;
  total: number;
  currentPage: number;
  totalPages: number;
  data: AdminAuditLogItem[];
}

export type IssueStatus =
  | "submitted"
  | "under_review"
  | "under_inspection"
  | "in_progress"
  | "awaiting_resources"
  | "resolved"
  | "rejected"
  | "expired"
  | "reopened";

export interface IssueReference extends PopulatedRef {
  type?: string;
  wardNumber?: number;
  district?: string;
  icon?: string | null;
}

export interface ResidentIssue {
  _id: string;
  issueNumber: string;
  title: string;
  description: string;
  reportedBy: string;
  categoryId: IssueReference | string;
  departmentId: IssueReference | string;
  constituencyId?: IssueReference | string | null;
  localBodyId: IssueReference | string;
  areaId: IssueReference | string;
  address: string;
  images: Array<{ url: string; publicId?: string }>;
  status: IssueStatus;
  rejectionReason?: string | null;
  resolutionNote?: string | null;
  resolutionEvidence: Array<{ url: string; publicId?: string }>;
  submittedAt: string;
  dueDate?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IssueUpdateItem {
  _id: string;
  issueId: string;
  updatedBy: PopulatedUserRef | string;
  updateType: string;
  status?: IssueStatus | null;
  description: string;
  notes?: string;
  attachments: Array<{ type?: string; url?: string; publicId?: string }>;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResidentIssueSummary {
  total: number;
  inProgress: number;
  resolved: number;
  expired: number;
  statusCounts: Record<IssueStatus, number>;
}

export interface ResidentIssuesResponse {
  success: boolean;
  count: number;
  total: number;
  currentPage: number;
  totalPages: number;
  summary: ResidentIssueSummary;
  data: ResidentIssue[];
}

export interface ResidentIssueResponse {
  success: boolean;
  message?: string;
  routing?: {
    status: "assigned" | "unassigned";
    assignedTo?: string;
  };
  data: ResidentIssue;
}

export interface ResidentIssueUpdatesResponse {
  success: boolean;
  count: number;
  data: IssueUpdateItem[];
}

export interface CreateResidentIssueRequest {
  title: string;
  description: string;
  categoryId: string;
  localBodyId: string;
  areaId: string;
  address: string;
  departmentId?: string;
}

export interface NotificationIssueReference {
  _id: string;
  issueNumber: string;
  title: string;
  status: IssueStatus;
}

export interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  message: string;
  issueId?: NotificationIssueReference | string | null;
  officialRequestId?: string | null;
  responsibilityId?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationsResponse {
  success: boolean;
  count: number;
  total: number;
  unreadCount: number;
  currentPage: number;
  totalPages: number;
  data: NotificationItem[];
}

export interface NotificationActionResponse {
  success: boolean;
  message: string;
  data?: NotificationItem;
  modifiedCount?: number;
}
