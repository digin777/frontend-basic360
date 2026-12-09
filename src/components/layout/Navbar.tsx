'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import {
  Menu,
  X,
  ChevronDown,
  LogOut,
  User,
  Settings,
  Bell,
  Search,
  Command,
} from 'lucide-react';
import type { User as UserType } from '@/types';

interface NavbarProps {
  user: UserType | null;
  onLogout: () => void;
  onMenuToggle?: () => void;
  isSidebarOpen?: boolean;
}

export const Navbar = ({ user, onLogout, onMenuToggle, isSidebarOpen }: NavbarProps) => {
  const pathname = usePathname();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const handleToggleProfile = () => {
    setIsProfileOpen((prev) => !prev);
    setIsNotificationsOpen(false);
  };

  const handleToggleNotifications = () => {
    setIsNotificationsOpen((prev) => !prev);
    setIsProfileOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent, action: () => void) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  };

  return (
    <nav className="sticky top-0 z-40 w-full">
      <div className="bg-white/80 dark:bg-neutral-900/80 backdrop-blur-xl border-b border-neutral-200 dark:border-neutral-800">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            {/* Left side */}
            <div className="flex items-center gap-4">
              {/* Mobile menu button */}
              {onMenuToggle && (
                <button
                  type="button"
                  onClick={onMenuToggle}
                  className="lg:hidden p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  aria-label={isSidebarOpen ? 'Close menu' : 'Open menu'}
                >
                  {isSidebarOpen ? (
                    <X className="h-5 w-5" />
                  ) : (
                    <Menu className="h-5 w-5" />
                  )}
                </button>
              )}

              {/* Logo */}
              <Link
                href="/dashboard"
                className="flex items-center gap-2 group"
              >
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 group-hover:shadow-primary-500/40 transition-shadow">
                  <span className="text-white font-bold text-sm">B</span>
                </div>
                <span className="hidden sm:block font-semibold text-neutral-900 dark:text-white">
                  Basic360
                </span>
              </Link>
            </div>

            {/* Search bar */}
            <div className="hidden md:flex flex-1 max-w-md mx-4">
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  className={cn(
                    'w-full pl-10 pr-12 py-2 rounded-xl',
                    'bg-neutral-100 dark:bg-neutral-800',
                    'border border-transparent',
                    'text-sm text-neutral-900 dark:text-white',
                    'placeholder:text-neutral-400',
                    'focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500',
                    'transition-all'
                  )}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-neutral-400">
                  <Command className="h-3 w-3" />
                  <span className="text-xs">K</span>
                </div>
              </div>
            </div>

            {/* Right side */}
            <div className="flex items-center gap-2">
              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={handleToggleNotifications}
                  onKeyDown={(e) => handleKeyDown(e, handleToggleNotifications)}
                  className={cn(
                    'relative p-2 rounded-lg transition-colors',
                    'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200',
                    'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  )}
                  aria-label="Notifications"
                  aria-expanded={isNotificationsOpen}
                  tabIndex={0}
                >
                  <Bell className="h-5 w-5" />
                  {/* Notification badge */}
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-error-500 ring-2 ring-white dark:ring-neutral-900" />
                </button>

                {/* Notifications dropdown */}
                {isNotificationsOpen && (
                  <div
                    className={cn(
                      'absolute right-0 mt-2 w-80 rounded-xl',
                      'bg-white dark:bg-neutral-900',
                      'border border-neutral-200 dark:border-neutral-700',
                      'shadow-xl shadow-neutral-900/10',
                      'animate-scale-in origin-top-right'
                    )}
                  >
                    <div className="p-4 border-b border-neutral-200 dark:border-neutral-700">
                      <h3 className="font-semibold text-neutral-900 dark:text-white">
                        Notifications
                      </h3>
                    </div>
                    <div className="p-4 text-center text-sm text-neutral-500">
                      No new notifications
                    </div>
                  </div>
                )}
              </div>

              {/* Profile dropdown */}
              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={handleToggleProfile}
                    onKeyDown={(e) => handleKeyDown(e, handleToggleProfile)}
                    className={cn(
                      'flex items-center gap-2 p-1.5 pr-3 rounded-xl transition-colors',
                      'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    )}
                    aria-label="User menu"
                    aria-expanded={isProfileOpen}
                    tabIndex={0}
                  >
                    <Avatar
                      name={`${user.firstName} ${user.lastName}`}
                      src={user.avatarUrl ?? undefined}
                      size="sm"
                    />
                    <span className="hidden sm:block text-sm font-medium text-neutral-700 dark:text-neutral-200">
                      {user.firstName}
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 text-neutral-400 transition-transform',
                        isProfileOpen && 'rotate-180'
                      )}
                    />
                  </button>

                  {/* Profile dropdown menu */}
                  {isProfileOpen && (
                    <div
                      className={cn(
                        'absolute right-0 mt-2 w-56 rounded-xl',
                        'bg-white dark:bg-neutral-900',
                        'border border-neutral-200 dark:border-neutral-700',
                        'shadow-xl shadow-neutral-900/10',
                        'animate-scale-in origin-top-right'
                      )}
                    >
                      {/* User info */}
                      <div className="p-4 border-b border-neutral-200 dark:border-neutral-700">
                        <p className="font-medium text-neutral-900 dark:text-white">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="text-sm text-neutral-500 truncate">
                          {user.email}
                        </p>
                      </div>

                      {/* Menu items */}
                      <div className="p-2">
                        <Link
                          href="/profile"
                          className={cn(
                            'flex items-center gap-3 px-3 py-2 rounded-lg',
                            'text-sm text-neutral-700 dark:text-neutral-200',
                            'hover:bg-neutral-100 dark:hover:bg-neutral-800',
                            'transition-colors'
                          )}
                          onClick={() => setIsProfileOpen(false)}
                        >
                          <User className="h-4 w-4" />
                          Profile
                        </Link>
                        <Link
                          href="/settings"
                          className={cn(
                            'flex items-center gap-3 px-3 py-2 rounded-lg',
                            'text-sm text-neutral-700 dark:text-neutral-200',
                            'hover:bg-neutral-100 dark:hover:bg-neutral-800',
                            'transition-colors'
                          )}
                          onClick={() => setIsProfileOpen(false)}
                        >
                          <Settings className="h-4 w-4" />
                          Settings
                        </Link>
                      </div>

                      {/* Logout */}
                      <div className="p-2 border-t border-neutral-200 dark:border-neutral-700">
                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileOpen(false);
                            onLogout();
                          }}
                          className={cn(
                            'w-full flex items-center gap-3 px-3 py-2 rounded-lg',
                            'text-sm text-error-600 dark:text-error-400',
                            'hover:bg-error-50 dark:hover:bg-error-500/10',
                            'transition-colors'
                          )}
                        >
                          <LogOut className="h-4 w-4" />
                          Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link href="/login">
                    <Button variant="ghost" size="sm">
                      Sign in
                    </Button>
                  </Link>
                  <Link href="/signup">
                    <Button size="sm">Get started</Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

