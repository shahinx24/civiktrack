// USER ROLES
export type UserRole =
  | "resident"
  | "authorized"
  | "authorized_official";

// ACCOUNT TYPES
export type AccountType = "admin" | "user";

// LOGIN REQUEST
export interface LoginRequest {
  email: string;
  password: string;
}

// USER ACCOUNT
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  accountStatus: string;
  isPhoneVerified: boolean;
}

// ADMIN ACCOUNT
export interface AuthAdmin {
  id: string;
  name: string;
  email: string;
  role: "admin";
}

// LOGIN RESPONSE
export interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  accountType: AccountType;
  admin?: AuthAdmin;
  user?: AuthUser;
}

// REGISTRATION REQUEST
export interface RegisterRequest {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role?: UserRole;
  designation?: string;
  [key: string]: unknown;
}

// REGISTRATION RESPONSE
export interface RegisterResponse {
  success: boolean;
  message: string;
  user: AuthUser;
  request?: {
    id: string;
    status: string;
  };
}

// API ERROR RESPONSE
export interface AuthError {
  success: false;
  message: string;
}
