// Type definitions for the authentication worker

export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  NEXTAUTH_SECRET: string;
  ALLOWED_ORIGIN?: string;
  RESEND_API_KEY: string;
  APP_URL?: string;
}

export type UserStatus = 'pending' | 'active' | 'inactive' | 'deleted';
export type UserRole = 'user' | 'admin';
export type CreditTransactionType = 'admin_add' | 'admin_subtract' | 'purchase' | 'usage' | 'refund';

export interface User {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  salt: string;
  status: UserStatus;
  role: UserRole;
  credits: number;
  approved_at?: number | null;
  approved_by?: string | null;
  created_at: number;
  updated_at: number;
}

export interface CreditTransaction {
  id: string;
  user_id: string;
  amount: number;
  balance_after: number;
  type: CreditTransactionType;
  description?: string | null;
  created_by?: string | null;
  created_at: number;
}

export interface UserActivityLog {
  id: string;
  user_id: string;
  action: string;
  performed_by: string;
  details?: string | null;
  created_at: number;
}

export interface RegistrationRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface JWTPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  iat: number;
  exp: number;
}

export interface AdminUserListQuery {
  status?: UserStatus;
  role?: UserRole;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface AdminUpdateCreditsRequest {
  amount: number;
  description?: string;
}

export interface PasswordResetToken {
  id: string;
  user_id: string;
  token: string;
  expires_at: number;
  used: number;
  created_at: number;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}
