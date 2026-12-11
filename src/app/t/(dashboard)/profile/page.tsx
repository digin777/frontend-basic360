'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import * as authService from '@/lib/auth';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { getErrorMessage } from '@/lib/api/index';
import {
  updateProfileSchema,
  changePasswordSchema,
  type UpdateProfileFormData,
  type ChangePasswordFormData,
  validate,
  getFieldError,
} from '@/lib/validation';
import { formatDate, formatDateTime } from '@/lib/utils';
import { useTenant } from '@/context/TenantContext';
import type { UserProfileDetails } from '@/types';
import {
  User,
  Mail,
  Calendar,
  Building2,
  Clock,
  BadgeCheck,
  Shield,
  Key,
  Save,
} from 'lucide-react';

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 min-w-0">
      <div className="mt-0.5 h-8 w-8 shrink-0 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-500">{icon}</div>
      <div className="min-w-0">
        <dt className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">{label}</dt>
        <dd className="mt-0.5 text-sm text-neutral-900 dark:text-white break-words">
          {value ?? <span className="inline-block h-4 w-28 animate-pulse rounded bg-neutral-200 dark:bg-neutral-700" aria-label="Loading" />}
        </dd>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, refreshUser, roles, replaceAccessToken, setAvatarUrl } = useAuth();
  const [avatarSaving, setAvatarSaving] = useState(false);
  const { success, error: showError } = useToast();

  // Profile form state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const { tenantSlug } = useTenant();
  // The account details (created, last sign-in, roles...) come from the profile endpoint; the sign-in session has none of them.
  const [details, setDetails] = useState<UserProfileDetails | null>(null);
  const [detailsError, setDetailsError] = useState(false);
  const [profileData, setProfileData] = useState<UpdateProfileFormData>({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    username: user?.username || '',
    email: user?.email || '',
  });

  /** Puts the form back to what is saved (used when the page loads, after saving, and on Cancel). */
  const resetProfileForm = useCallback((source: { firstName: string; lastName: string; username: string; email: string }) => {
    setProfileData({ firstName: source.firstName, lastName: source.lastName, username: source.username, email: source.email });
    setProfileErrors({});
  }, []);

  const loadDetails = useCallback(async () => {
    try {
      const d = await authService.getProfile();
      setDetails(d);
      setDetailsError(false);
      return d;
    } catch {
      setDetailsError(true);
      return null;
    }
  }, []);

  useEffect(() => {
    void loadDetails().then((d) => { if (d) resetProfileForm(d); });
  }, [loadDetails, resetProfileForm]);
  const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>({});

  // Password form state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordData, setPasswordData] = useState<ChangePasswordFormData>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string[]>>({});

  const handleProfileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setProfileData((prev) => ({ ...prev, [name]: value }));
    if (profileErrors[name]) {
      setProfileErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
    if (passwordErrors[name]) {
      setPasswordErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = validate(updateProfileSchema, profileData);
    if (!result.success) {
      setProfileErrors(result.errors || {});
      return;
    }

    setProfileLoading(true);
    try {
      await authService.updateProfile({
        firstName: profileData.firstName,
        lastName: profileData.lastName,
        username: profileData.username,
        email: profileData.email,
      });
      await refreshUser();
      const fresh = await loadDetails();
      if (fresh) resetProfileForm(fresh);
      success('Profile updated', 'Your profile has been updated successfully');
      setIsEditingProfile(false);
    } catch (err) {
      showError('Update failed', getErrorMessage(err));
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = validate(changePasswordSchema, passwordData);
    if (!result.success) {
      setPasswordErrors(result.errors || {});
      return;
    }

    setPasswordLoading(true);
    try {
      const freshSession = await authService.changePassword(passwordData);
      if (freshSession) await replaceAccessToken(freshSession); // keep this device signed in; other devices are signed out
      success('Password changed', 'Your password has been updated successfully');
      setIsChangingPassword(false);
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err) {
      showError('Password change failed', getErrorMessage(err));
    } finally {
      setPasswordLoading(false);
    }
  };

  /** The picture is uploaded first (ImageUpload), then saved to the profile in one step. */
  const changeAvatar = async (url: string | null) => {
    setAvatarSaving(true);
    try {
      await authService.updateProfile({ avatarUrl: url });
      await setAvatarUrl(url);
      success(url ? 'Profile picture updated' : 'Profile picture removed');
    } catch (err) {
      showError('Could not update your picture', getErrorMessage(err));
    } finally {
      setAvatarSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
          Profile Settings
        </h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          Manage your account settings and preferences
        </p>
      </div>

      {/* Profile Overview */}
      <Card variant="elevated">
        <CardContent>
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <div className="shrink-0">
              <ImageUpload
                kind="avatars"
                shape="round"
                value={user.avatarUrl}
                disabled={avatarSaving}
                hint="Your profile picture. JPG, PNG, GIF or WebP, up to 5 MB."
                onChange={(url) => void changeAvatar(url)}
              />
            </div>
            
            <div className="flex-1 text-center sm:text-left">
              <h2 className="text-xl font-semibold text-neutral-900 dark:text-white">
                {user.firstName} {user.lastName}
              </h2>
              <p className="text-neutral-600 dark:text-neutral-400">
                @{user.username}
              </p>
              
              <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-2">
                {(details?.roles?.length ? details.roles.map((r) => r.name) : roles.map((r) => r.split('/').pop() ?? r)).map((name) => (
                  <Badge key={name} variant="primary" size="sm">
                    <Shield className="h-3 w-3 mr-1" />
                    {name}
                  </Badge>
                ))}
              </div>
              
              <div className="mt-4 flex items-center justify-center sm:justify-start gap-4 text-sm text-neutral-500">
                <span className="flex items-center gap-1">
                  <Mail className="h-4 w-4" />
                  {user.email}
                </span>
                {details?.createdAt && (
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Joined {formatDate(details.createdAt)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Account details */}
      <Card>
        <CardHeader title="Account details" description="How your account is set up" />
        <CardContent>
          {detailsError && !details ? (
            <p className="text-sm text-neutral-500">
              Could not load your account details.{' '}
              <button type="button" className="font-medium text-primary-600 hover:underline" onClick={() => void loadDetails()}>Try again</button>
            </p>
          ) : (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <DetailRow icon={<Building2 className="h-4 w-4" />} label="Company" value={tenantSlug ?? '—'} />
              <DetailRow icon={<User className="h-4 w-4" />} label="Account type" value={details ? (details.isTenantOwner ? 'Company owner' : 'Team member') : null} />
              <DetailRow
                icon={<BadgeCheck className="h-4 w-4" />}
                label="Email"
                value={details ? (
                  <span className="inline-flex items-center gap-2">
                    {details.email}
                    <Badge variant={details.isEmailVerified ? 'success' : 'warning'} size="sm">{details.isEmailVerified ? 'Verified' : 'Not verified'}</Badge>
                  </span>
                ) : null}
              />
              <DetailRow
                icon={<Shield className="h-4 w-4" />}
                label="Two-factor sign-in"
                value={details ? (details.isTwoFactorEnabled ? 'On' : 'Off') : null}
              />
              <DetailRow icon={<Calendar className="h-4 w-4" />} label="Member since" value={details ? formatDate(details.createdAt) : null} />
              <DetailRow
                icon={<Clock className="h-4 w-4" />}
                label="Last sign-in"
                value={details ? (details.lastLoginAt ? formatDateTime(details.lastLoginAt) : 'This is your first sign-in') : null}
              />
              <DetailRow icon={<Clock className="h-4 w-4" />} label="Time zone" value={details ? (details.timezone || 'UTC') : null} />
              <DetailRow
                icon={<Shield className="h-4 w-4" />}
                label="Access"
                value={details ? (
                  details.roles.length === 0 ? 'No roles assigned' : (
                    <span className="inline-flex flex-wrap gap-1.5">
                      {details.roles.map((r) => (
                        <Badge key={r.id} variant="primary" size="sm">{r.name}{r.isSystem ? '' : ' (custom)'}</Badge>
                      ))}
                    </span>
                  )
                ) : null}
              />
            </dl>
          )}
        </CardContent>
      </Card>

      {/* Profile Information */}
      <Card>
        <CardHeader
          title="Profile Information"
          description="Update your personal information"
          action={
            !isEditingProfile && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditingProfile(true)}
              >
                Edit
              </Button>
            )
          }
        />
        <CardContent>
          <form onSubmit={handleProfileSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Input
                label="First name"
                name="firstName"
                value={profileData.firstName}
                onChange={handleProfileChange}
                error={getFieldError(profileErrors, 'firstName')}
                leftIcon={<User className="h-5 w-5" />}
                disabled={!isEditingProfile || profileLoading}
              />
              
              <Input
                label="Last name"
                name="lastName"
                value={profileData.lastName}
                onChange={handleProfileChange}
                error={getFieldError(profileErrors, 'lastName')}
                leftIcon={<User className="h-5 w-5" />}
                disabled={!isEditingProfile || profileLoading}
              />
              
              <Input
                label="Username"
                name="username"
                value={profileData.username}
                onChange={handleProfileChange}
                error={getFieldError(profileErrors, 'username')}
                disabled={!isEditingProfile || profileLoading}
              />
              
              <Input
                label="Email"
                name="email"
                type="email"
                value={profileData.email}
                onChange={handleProfileChange}
                error={getFieldError(profileErrors, 'email')}
                leftIcon={<Mail className="h-5 w-5" />}
                disabled={!isEditingProfile || profileLoading}
              />
            </div>
            
            {isEditingProfile && (
              <CardFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsEditingProfile(false);
                    resetProfileForm(details ?? user);
                  }}
                  disabled={profileLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={profileLoading}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  Save changes
                </Button>
              </CardFooter>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader
          title="Security"
          description="Manage your password and security settings"
          action={
            !isChangingPassword && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsChangingPassword(true)}
              >
                Change password
              </Button>
            )
          }
        />
        
        {isChangingPassword ? (
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-5">
              <Input
                label="Current password"
                name="currentPassword"
                type="password"
                value={passwordData.currentPassword}
                onChange={handlePasswordChange}
                error={getFieldError(passwordErrors, 'currentPassword')}
                leftIcon={<Key className="h-5 w-5" />}
                autoComplete="current-password"
                disabled={passwordLoading}
              />
              
              <Input
                label="New password"
                name="newPassword"
                type="password"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                error={getFieldError(passwordErrors, 'newPassword')}
                leftIcon={<Key className="h-5 w-5" />}
                helperText="At least 8 characters with uppercase, lowercase, number, and symbol"
                autoComplete="new-password"
                disabled={passwordLoading}
              />
              
              <Input
                label="Confirm new password"
                name="confirmPassword"
                type="password"
                value={passwordData.confirmPassword}
                onChange={handlePasswordChange}
                error={getFieldError(passwordErrors, 'confirmPassword')}
                leftIcon={<Key className="h-5 w-5" />}
                autoComplete="new-password"
                disabled={passwordLoading}
              />
              
              <CardFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsChangingPassword(false);
                    setPasswordData({
                      currentPassword: '',
                      newPassword: '',
                      confirmPassword: '',
                    });
                    setPasswordErrors({});
                  }}
                  disabled={passwordLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={passwordLoading}
                  leftIcon={<Key className="h-4 w-4" />}
                >
                  Update password
                </Button>
              </CardFooter>
            </form>
          </CardContent>
        ) : (
          <CardContent>
            <div className="flex items-center gap-4 p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <div className="h-10 w-10 rounded-full bg-success-500/10 flex items-center justify-center">
                <Key className="h-5 w-5 text-success-600 dark:text-success-400" />
              </div>
              <div>
                <p className="font-medium text-neutral-900 dark:text-white">
                  Password
                </p>
                <p className="text-sm text-neutral-500">
                  Changing your password signs you out of all your other devices.
                </p>
              </div>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}

