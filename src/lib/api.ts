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
export { userApi } from './api/users';
export { roleApi } from './api/roles';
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
  User as UserData,
  CreateUserData,
  UpdateUserData,
  UsersListResponse,
  UserQueryParams,
} from './api/users';

export type {
  Role,
  Permission,
  CreateRoleData,
  UpdateRoleData,
  AssignRoleData,
  BulkAssignRoleData,
  CloneRoleData,
  RoleQueryParams,
  RolesListResponse,
  RoleStatsResponse,
  RoleHierarchy,
  BulkOperationResult,
} from './api/roles';

export type {
  HealthResponse,
  ReadinessResponse,
} from './api/system';
