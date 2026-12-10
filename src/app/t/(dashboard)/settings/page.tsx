'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { CompanyCurrencyCard } from '@/components/settings/CompanyCurrencyCard';
import { useTheme, type ThemePreference } from '@/hooks/useTheme';
import * as authService from '@/lib/auth';
import { getErrorMessage } from '@/lib/api/index';
import { Bell, Globe, Key, Languages, Monitor, Moon, Shield, Smartphone, Sun, Clock } from 'lucide-react';

interface SettingItemProps {
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
  action?: React.ReactNode;
}

const SettingItem = ({ icon, title, description, action }: SettingItemProps) => (
  <div className="flex items-center justify-between gap-4 p-4 rounded-xl">
    <div className="flex items-center gap-4 min-w-0">
      <div className="h-10 w-10 shrink-0 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-400">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="font-medium text-neutral-900 dark:text-white">{title}</p>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">{description}</p>
      </div>
    </div>
    {action}
  </div>
);

const THEMES: Array<{ value: ThemePreference; label: string; description: string; icon: React.ReactNode }> = [
  { value: 'light', label: 'Light', description: 'Always use the light theme', icon: <Sun className="h-5 w-5" /> },
  { value: 'dark', label: 'Dark', description: 'Always use the dark theme', icon: <Moon className="h-5 w-5" /> },
  { value: 'system', label: 'System', description: 'Match this device and switch automatically', icon: <Monitor className="h-5 w-5" /> },
];

/** All IANA zones the browser knows, with the person's current one guaranteed to be present. */
function timeZoneOptions(current: string | null): string[] {
  let all: string[] = [];
  try {
    all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  } catch { /* older browser */ }
  if (all.length === 0) all = ['UTC', 'Asia/Kolkata', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Asia/Singapore', 'Australia/Sydney'];
  const set = new Set(['UTC', ...all]);
  if (current) set.add(current);
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export default function SettingsPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();
  const { theme, setTheme } = useTheme();

  const [savedZone, setSavedZone] = useState<string | null>(null);
  const [zone, setZone] = useState('UTC');
  const [zoneLoaded, setZoneLoaded] = useState(false);
  const [zoneSaving, setZoneSaving] = useState(false);
  const deviceZone = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return null; }
  }, []);
  const zones = useMemo(() => timeZoneOptions(savedZone), [savedZone]);

  useEffect(() => {
    let alive = true;
    authService.getProfile()
      .then((p) => {
        if (!alive) return;
        const tz = p.timezone || 'UTC';
        setSavedZone(tz);
        setZone(tz);
        setZoneLoaded(true);
      })
      .catch((err) => { if (alive) showError('Could not load your time zone', getErrorMessage(err)); });
    return () => { alive = false; };
  }, [showError]);

  const saveZone = async (next: string) => {
    setZoneSaving(true);
    try {
      await authService.updateProfile({ timezone: next });
      setSavedZone(next);
      setZone(next);
      success('Time zone saved', next);
    } catch (err) {
      showError('Could not save your time zone', getErrorMessage(err));
    } finally {
      setZoneSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">Manage your application preferences</p>
      </div>

      {/* Appearance: saved on this device and applied to the whole app straight away */}
      <Card>
        <CardHeader title="Appearance" description="Choose how the app looks on this device" />
        <CardContent>
          <fieldset className="space-y-1">
            <legend className="sr-only">Theme</legend>
            {THEMES.map((t) => (
              <label
                key={t.value}
                className={`flex items-center justify-between gap-4 p-4 rounded-xl cursor-pointer transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/50 focus-within:ring-2 focus-within:ring-primary-500/30 ${theme === t.value ? 'bg-primary-50/60 dark:bg-primary-500/10' : ''}`}
              >
                <span className="flex items-center gap-4 min-w-0">
                  <span className="h-10 w-10 shrink-0 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-400">{t.icon}</span>
                  <span className="min-w-0">
                    <span className="block font-medium text-neutral-900 dark:text-white">{t.label}</span>
                    <span className="block text-sm text-neutral-500 dark:text-neutral-400">{t.description}</span>
                  </span>
                </span>
                <input
                  type="radio"
                  name="theme"
                  value={t.value}
                  checked={theme === t.value}
                  onChange={() => setTheme(t.value)}
                  className="h-4 w-4 shrink-0 text-primary-600 focus:ring-primary-500"
                />
              </label>
            ))}
          </fieldset>
        </CardContent>
      </Card>

      <CompanyCurrencyCard />

      {/* Time zone is stored on the account; language is fixed for now */}
      <Card>
        <CardHeader title="Language & Region" description="Used for dates and times shown to you" />
        <CardContent className="space-y-2">
          <SettingItem
            icon={<Languages className="h-5 w-5" />}
            title="Language"
            description="English (US). Other languages are not available yet."
            action={<Badge variant="default" size="sm">English</Badge>}
          />
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Select
                label="Time zone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                disabled={!zoneLoaded || zoneSaving}
                helperText={deviceZone && deviceZone !== zone ? `This device is set to ${deviceZone}.` : 'Saved to your account.'}
              >
                {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
              </Select>
            </div>
            <div className="flex gap-2">
              {deviceZone && deviceZone !== zone && (
                <Button variant="ghost" onClick={() => setZone(deviceZone)} disabled={!zoneLoaded || zoneSaving} leftIcon={<Clock className="h-4 w-4" />}>
                  Use this device
                </Button>
              )}
              <Button onClick={() => void saveZone(zone)} isLoading={zoneSaving} disabled={!zoneLoaded || zone === savedZone}>
                Save
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Not built yet: shown honestly instead of as switches that do nothing */}
      <Card>
        <CardHeader title="Notifications" description="Choose how you hear about activity" />
        <CardContent className="space-y-2">
          <SettingItem
            icon={<Bell className="h-5 w-5" />}
            title="Email notifications"
            description="Sending notification emails is not set up yet."
            action={<Badge variant="default" size="sm">Coming soon</Badge>}
          />
          <SettingItem
            icon={<Smartphone className="h-5 w-5" />}
            title="Push notifications"
            description="Push notifications are not available yet."
            action={<Badge variant="default" size="sm">Coming soon</Badge>}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Security" description="Keep your account safe" />
        <CardContent className="space-y-2">
          <SettingItem
            icon={<Key className="h-5 w-5" />}
            title="Password"
            description="Changing it signs you out of every other device."
            action={<Link href="/profile"><Button size="sm" variant="outline">Change password</Button></Link>}
          />
          <SettingItem
            icon={<Shield className="h-5 w-5" />}
            title="Two-factor authentication"
            description={user?.isTwoFactorEnabled ? 'Your account asks for a second code at sign-in.' : 'Setting up two-factor sign-in is not available yet.'}
            action={user?.isTwoFactorEnabled
              ? <Badge variant="success" size="sm">Enabled</Badge>
              : <Badge variant="default" size="sm">Not enabled</Badge>}
          />
          <SettingItem
            icon={<Globe className="h-5 w-5" />}
            title="Signed-in devices"
            description="A list of your signed-in devices is not available yet."
            action={<Badge variant="default" size="sm">Coming soon</Badge>}
          />
        </CardContent>
      </Card>
    </div>
  );
}
