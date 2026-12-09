'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CompanyCurrencyCard } from '@/components/settings/CompanyCurrencyCard';
import {
  Bell,
  Moon,
  Sun,
  Globe,
  Shield,
  Smartphone,
  Key,
  Trash2,
  ChevronRight,
} from 'lucide-react';

interface SettingItemProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  onClick?: () => void;
}

const SettingItem = ({ icon, title, description, action, onClick }: SettingItemProps) => (
  <div
    className={`
      flex items-center justify-between p-4 rounded-xl
      ${onClick ? 'cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50' : ''}
      transition-colors
    `}
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={(e) => {
      if (onClick && (e.key === 'Enter' || e.key === ' ')) {
        onClick();
      }
    }}
  >
    <div className="flex items-center gap-4">
      <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-400">
        {icon}
      </div>
      <div>
        <p className="font-medium text-neutral-900 dark:text-white">{title}</p>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">{description}</p>
      </div>
    </div>
    {action || (onClick && <ChevronRight className="h-5 w-5 text-neutral-400" />)}
  </div>
);

export default function SettingsPage() {
  const { user } = useAuth();
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [notifications, setNotifications] = useState({
    email: true,
    push: false,
    sms: false,
  });

  const handleToggle = (key: keyof typeof notifications) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          Manage your application preferences
        </p>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader title="Appearance" description="Customize how the app looks" />
        <CardContent className="space-y-2">
          <SettingItem
            icon={<Sun className="h-5 w-5" />}
            title="Light mode"
            description="Use light theme"
            action={
              <input
                type="radio"
                name="theme"
                checked={theme === 'light'}
                onChange={() => setTheme('light')}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500"
              />
            }
          />
          <SettingItem
            icon={<Moon className="h-5 w-5" />}
            title="Dark mode"
            description="Use dark theme"
            action={
              <input
                type="radio"
                name="theme"
                checked={theme === 'dark'}
                onChange={() => setTheme('dark')}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500"
              />
            }
          />
          <SettingItem
            icon={<Smartphone className="h-5 w-5" />}
            title="System"
            description="Follow system preference"
            action={
              <input
                type="radio"
                name="theme"
                checked={theme === 'system'}
                onChange={() => setTheme('system')}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500"
              />
            }
          />
        </CardContent>
      </Card>

      <CompanyCurrencyCard />

      {/* Notifications */}
      <Card>
        <CardHeader title="Notifications" description="Manage how you receive notifications" />
        <CardContent className="space-y-2">
          <SettingItem
            icon={<Bell className="h-5 w-5" />}
            title="Email notifications"
            description="Receive notifications via email"
            action={
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifications.email}
                  onChange={() => handleToggle('email')}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary-500/20 rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
              </label>
            }
          />
          <SettingItem
            icon={<Smartphone className="h-5 w-5" />}
            title="Push notifications"
            description="Receive push notifications"
            action={
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifications.push}
                  onChange={() => handleToggle('push')}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary-500/20 rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
              </label>
            }
          />
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader title="Security" description="Secure your account" />
        <CardContent className="space-y-2">
          <SettingItem
            icon={<Key className="h-5 w-5" />}
            title="Two-factor authentication"
            description={user?.isTwoFactorEnabled ? 'Enabled' : 'Not enabled'}
            action={
              user?.isTwoFactorEnabled ? (
                <Badge variant="success" size="sm">
                  Enabled
                </Badge>
              ) : (
                <Button size="sm" variant="outline">
                  Enable
                </Button>
              )
            }
          />
          <SettingItem
            icon={<Shield className="h-5 w-5" />}
            title="Active sessions"
            description="Manage your active sessions"
            onClick={() => {}}
          />
        </CardContent>
      </Card>

      {/* Language & Region */}
      <Card>
        <CardHeader title="Language & Region" description="Set your locale preferences" />
        <CardContent className="space-y-2">
          <SettingItem
            icon={<Globe className="h-5 w-5" />}
            title="Language"
            description="English (US)"
            onClick={() => {}}
          />
          <SettingItem
            icon={<Globe className="h-5 w-5" />}
            title="Timezone"
            description="UTC"
            onClick={() => {}}
          />
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-error-200 dark:border-error-900">
        <CardHeader
          title={<span className="text-error-600 dark:text-error-400">Danger Zone</span>}
          description="Irreversible and destructive actions"
        />
        <CardContent>
          <SettingItem
            icon={<Trash2 className="h-5 w-5 text-error-500" />}
            title="Delete account"
            description="Permanently delete your account and all data"
            action={
              <Button size="sm" variant="danger">
                Delete
              </Button>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}

