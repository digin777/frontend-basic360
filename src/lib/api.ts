/**
 * Re-export from new API module structure
 * This file provides backwards compatibility for existing imports
 */

export {
  apiClient,
  ApiClient,
  isApiError,
  getErrorMessage,
} from './api/index';

// Re-export all API services for convenience
export { authApi } from './api/auth';
export { tenantApi } from './api/tenants';
export { invitationApi } from './api/invitations';
export { systemApi } from './api/system';

// Re-export types
export type {
  User,
  LoginCredentials,
  RegisterData,
  UpdateProfileData,
  ChangePasswordData,
  LoginResponse,
  RegisterResponse,
  ProfileResponse,
  RolesResponse,
} from './api/auth';

export type {
  Tenant,
  TenantSignupData,
  TenantUpdateData,
  TenantUsage,
  InviteUserData,
  TenantInvitation,
  SignupResponse,
} from './api/tenants';

export type {
  InvitationDetails,
  AcceptInvitationData,
  AcceptInvitationResponse,
} from './api/invitations';

export type {
  HealthResponse,
  ReadinessResponse,
} from './api/system';
