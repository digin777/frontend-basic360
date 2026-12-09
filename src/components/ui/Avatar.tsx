'use client';

import { forwardRef, useEffect, useState, type ImgHTMLAttributes } from 'react';
import { cn, getInitials } from '@/lib/utils';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface AvatarProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'size'> {
  name?: string;
  src?: string;
  size?: AvatarSize;
  fallbackClassName?: string;
}

const sizeStyles: Record<AvatarSize, { container: string; text: string }> = {
  xs: { container: 'h-6 w-6', text: 'text-2xs' },
  sm: { container: 'h-8 w-8', text: 'text-xs' },
  md: { container: 'h-10 w-10', text: 'text-sm' },
  lg: { container: 'h-12 w-12', text: 'text-base' },
  xl: { container: 'h-16 w-16', text: 'text-lg' },
  '2xl': { container: 'h-20 w-20', text: 'text-xl' },
};

// Generate a consistent color based on name
const getAvatarColor = (name: string): string => {
  const colors = [
    'bg-primary-500',
    'bg-accent-500',
    'bg-success-500',
    'bg-info-500',
    'bg-warning-500',
    'bg-error-500',
    'bg-violet-500',
    'bg-pink-500',
    'bg-rose-500',
    'bg-cyan-500',
  ];
  
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return colors[Math.abs(hash) % colors.length];
};

const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  ({ name = '', src, size = 'md', className, fallbackClassName, alt, ...props }, ref) => {
    const initials = getInitials(name);
    const bgColor = getAvatarColor(name);
    const sizeStyle = sizeStyles[size];
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [src]);

    return (
      <div
        ref={ref}
        className={cn(
          'relative inline-flex items-center justify-center',
          'rounded-full overflow-hidden',
          'ring-2 ring-white dark:ring-neutral-900',
          sizeStyle.container,
          className
        )}
      >
        {src && !failed ? (
          <img
            onError={() => setFailed(true)}
            src={src}
            alt={alt || name}
            className="h-full w-full object-cover"
            {...props}
          />
        ) : (
          <div
            className={cn(
              'h-full w-full flex items-center justify-center',
              'font-semibold text-white',
              bgColor,
              sizeStyle.text,
              fallbackClassName
            )}
          >
            {initials || '?'}
          </div>
        )}
      </div>
    );
  }
);

Avatar.displayName = 'Avatar';

// Avatar Group Component
interface AvatarGroupProps {
  avatars: Array<{ name?: string; src?: string }>;
  max?: number;
  size?: AvatarSize;
  className?: string;
}

const AvatarGroup = ({ avatars, max = 4, size = 'md', className }: AvatarGroupProps) => {
  const visibleAvatars = avatars.slice(0, max);
  const remainingCount = avatars.length - max;

  return (
    <div className={cn('flex -space-x-2', className)}>
      {visibleAvatars.map((avatar, index) => (
        <Avatar
          key={index}
          name={avatar.name}
          src={avatar.src}
          size={size}
          className="ring-2 ring-white dark:ring-neutral-900"
        />
      ))}
      {remainingCount > 0 && (
        <div
          className={cn(
            'relative inline-flex items-center justify-center',
            'rounded-full bg-neutral-200 dark:bg-neutral-700',
            'ring-2 ring-white dark:ring-neutral-900',
            'font-medium text-neutral-600 dark:text-neutral-300',
            sizeStyles[size].container,
            sizeStyles[size].text
          )}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
};

export { Avatar, AvatarGroup, type AvatarProps, type AvatarGroupProps };

