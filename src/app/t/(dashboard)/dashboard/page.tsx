'use client';

import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Avatar, AvatarGroup } from '@/components/ui/Avatar';
import {
  Users,
  Shield,
  Activity,
  ArrowUpRight,
  Plus,
  TrendingUp,
  Clock,
  BarChart3,
} from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const { user, roles } = useAuth();

  const stats = [
    {
      label: 'Total Users',
      value: '24',
      change: '+12%',
      trend: 'up',
      icon: Users,
      color: 'primary',
    },
    {
      label: 'Active Roles',
      value: '8',
      change: '+2',
      trend: 'up',
      icon: Shield,
      color: 'accent',
    },
    {
      label: 'API Calls',
      value: '1,284',
      change: '+18%',
      trend: 'up',
      icon: Activity,
      color: 'success',
    },
    {
      label: 'Storage Used',
      value: '45 MB',
      change: '2.3 GB left',
      trend: 'neutral',
      icon: BarChart3,
      color: 'info',
    },
  ];

  const recentActivity = [
    {
      id: 1,
      user: 'John Doe',
      action: 'created a new user',
      target: 'jane@example.com',
      time: '5 minutes ago',
    },
    {
      id: 2,
      user: 'Jane Smith',
      action: 'updated role permissions',
      target: 'Manager',
      time: '1 hour ago',
    },
    {
      id: 3,
      user: 'Admin',
      action: 'sent invitation to',
      target: 'newuser@example.com',
      time: '2 hours ago',
    },
    {
      id: 4,
      user: 'System',
      action: 'completed backup',
      target: 'database',
      time: '4 hours ago',
    },
  ];

  const teamMembers = [
    { name: 'John Doe' },
    { name: 'Jane Smith' },
    { name: 'Bob Wilson' },
    { name: 'Alice Brown' },
    { name: 'Charlie Davis' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Welcome back, {user?.firstName || 'User'}!
          </h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Here&apos;s what&apos;s happening with your organization today.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <Link href="/users">
            <Button variant="outline" leftIcon={<Plus className="h-4 w-4" />}>
              Invite User
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} variant="default" hover className="group">
              <CardContent>
                <div className="flex items-start justify-between">
                  <div
                    className={`
                      h-12 w-12 rounded-xl flex items-center justify-center
                      transition-transform group-hover:scale-110
                      ${
                        stat.color === 'primary'
                          ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
                          : stat.color === 'accent'
                          ? 'bg-accent-500/10 text-accent-600 dark:text-accent-400'
                          : stat.color === 'success'
                          ? 'bg-success-500/10 text-success-600 dark:text-success-400'
                          : 'bg-info-500/10 text-info-600 dark:text-info-400'
                      }
                    `}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  
                  {stat.trend === 'up' && (
                    <Badge variant="success" size="sm">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      {stat.change}
                    </Badge>
                  )}
                  {stat.trend === 'neutral' && (
                    <Badge variant="default" size="sm">
                      {stat.change}
                    </Badge>
                  )}
                </div>
                
                <div className="mt-4">
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                    {stat.value}
                  </p>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    {stat.label}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activity */}
        <Card variant="default" className="lg:col-span-2">
          <CardHeader
            title="Recent Activity"
            description="Latest actions in your organization"
            action={
              <Link href="/activity">
                <Button variant="ghost" size="sm" rightIcon={<ArrowUpRight className="h-4 w-4" />}>
                  View all
                </Button>
              </Link>
            }
          />
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-4 p-3 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                >
                  <Avatar name={activity.user} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-neutral-900 dark:text-white">
                      <span className="font-medium">{activity.user}</span>{' '}
                      <span className="text-neutral-600 dark:text-neutral-400">
                        {activity.action}
                      </span>{' '}
                      <span className="font-medium text-primary-600 dark:text-primary-400">
                        {activity.target}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {activity.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions & Team */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <Card variant="default">
            <CardHeader title="Quick Actions" />
            <CardContent>
              <div className="space-y-2">
                <Link href="/users" className="block">
                  <Button
                    variant="ghost"
                    fullWidth
                    className="justify-start"
                    leftIcon={<Users className="h-4 w-4" />}
                  >
                    Manage Users
                  </Button>
                </Link>
                <Link href="/roles" className="block">
                  <Button
                    variant="ghost"
                    fullWidth
                    className="justify-start"
                    leftIcon={<Shield className="h-4 w-4" />}
                  >
                    Configure Roles
                  </Button>
                </Link>
                <Link href="/settings" className="block">
                  <Button
                    variant="ghost"
                    fullWidth
                    className="justify-start"
                    leftIcon={<Activity className="h-4 w-4" />}
                  >
                    View Analytics
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Team Members */}
          <Card variant="default">
            <CardHeader
              title="Team Members"
              action={
                <Link href="/users">
                  <Button variant="ghost" size="sm">
                    See all
                  </Button>
                </Link>
              }
            />
            <CardContent>
              <div className="flex items-center justify-between">
                <AvatarGroup avatars={teamMembers} max={4} size="md" />
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Invite
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Your Roles */}
          <Card variant="default">
            <CardHeader title="Your Roles" />
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {roles.length > 0 ? (
                  roles.map((role) => (
                    <Badge key={role} variant="primary" size="sm">
                      {role.split('/').pop()}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-neutral-500">No roles assigned</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

