'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { roleApi } from '@/lib/api/roles';
import { getErrorMessage } from '@/lib/api/index';
import { formatDate, parseArn } from '@/lib/utils';
import type { Role } from '@/types';
import {
  Search,
  Plus,
  Shield,
  Users,
  Lock,
  Settings,
  ChevronRight,
  MoreVertical,
  Globe,
  Building2,
} from 'lucide-react';

export default function RolesPage() {
  const { isSuperAdmin, isPlatformAdmin } = useAuth();
  const { success, error: showError } = useToast();
  
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);

  // Fetch roles
  useEffect(() => {
    const fetchRoles = async () => {
      setIsLoading(true);
      try {
        const response = await roleApi.getAll();
        if (response.data?.roles) {
          setRoles(response.data.roles as Role[]);
        }
      } catch (err) {
        showError('Failed to load roles', getErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    };

    fetchRoles();
  }, [showError]);

  // Filter roles based on search
  const filteredRoles = roles.filter((role) => {
    const query = searchQuery.toLowerCase();
    return (
      role.name.toLowerCase().includes(query) ||
      role.description?.toLowerCase().includes(query) ||
      role.arn.toLowerCase().includes(query)
    );
  });

  // Group roles by type
  const systemRoles = filteredRoles.filter((r) => r.isSystem);
  const tenantRoles = filteredRoles.filter((r) => !r.isSystem);

  const RoleCard = ({ role }: { role: Role }) => {
    const arnInfo = parseArn(role.arn);
    
    return (
      <Card
        hover
        className="cursor-pointer"
        onClick={() => setSelectedRole(role)}
      >
        <CardContent>
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div
                className={`
                  h-12 w-12 rounded-xl flex items-center justify-center
                  ${
                    role.isSystem
                      ? 'bg-gradient-to-br from-primary-500 to-primary-600 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                  }
                `}
              >
                <Shield className="h-6 w-6" />
              </div>
              
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-neutral-900 dark:text-white">
                    {role.name}
                  </h3>
                  {role.isSystem && (
                    <Badge variant="primary" size="sm">
                      <Lock className="h-3 w-3 mr-1" />
                      System
                    </Badge>
                  )}
                  {role.isGlobal && (
                    <Badge variant="info" size="sm">
                      <Globe className="h-3 w-3 mr-1" />
                      Global
                    </Badge>
                  )}
                </div>
                
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {role.description}
                </p>
                
                <p className="mt-2 text-xs font-mono text-neutral-400 truncate">
                  {role.arn}
                </p>
              </div>
            </div>
            
            <ChevronRight className="h-5 w-5 text-neutral-400" />
          </div>
          
          <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
            <div className="flex items-center gap-4 text-sm text-neutral-500">
              <span className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                {Math.floor(Math.random() * 10) + 1} users
              </span>
              <span className="flex items-center gap-1">
                <Settings className="h-4 w-4" />
                {Math.floor(Math.random() * 20) + 5} permissions
              </span>
            </div>
            
            <Badge
              variant={role.isActive ? 'success' : 'error'}
              size="sm"
              dot
            >
              {role.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Roles & Permissions
          </h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Manage access control for your organization
          </p>
        </div>
        
        {isPlatformAdmin && (
          <Button leftIcon={<Plus className="h-4 w-4" />}>
            Create Role
          </Button>
        )}
      </div>

      {/* Search */}
      <Card>
        <CardContent>
          <Input
            placeholder="Search roles..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            leftIcon={<Search className="h-5 w-5" />}
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <TableSkeleton rows={4} columns={3} />
        </div>
      ) : (
        <>
          {/* System Roles */}
          {systemRoles.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-primary-500" />
                <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                  Platform Roles
                </h2>
                <Badge variant="default" size="sm">
                  {systemRoles.length}
                </Badge>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {systemRoles.map((role) => (
                  <RoleCard key={role.id} role={role} />
                ))}
              </div>
            </div>
          )}

          {/* Tenant Roles */}
          {tenantRoles.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-accent-500" />
                <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                  Organization Roles
                </h2>
                <Badge variant="default" size="sm">
                  {tenantRoles.length}
                </Badge>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {tenantRoles.map((role) => (
                  <RoleCard key={role.id} role={role} />
                ))}
              </div>
            </div>
          )}

          {/* Empty state */}
          {filteredRoles.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                  <Shield className="h-6 w-6 text-neutral-400" />
                </div>
                <h3 className="text-lg font-medium text-neutral-900 dark:text-white">
                  No roles found
                </h3>
                <p className="mt-1 text-neutral-500">
                  {searchQuery
                    ? 'Try adjusting your search query'
                    : 'Create your first role to get started'}
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

