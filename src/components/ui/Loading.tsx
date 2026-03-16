'use client';

import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeStyles = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-8 w-8 border-3',
  xl: 'h-12 w-12 border-4',
};

export const LoadingSpinner = ({ size = 'md', className }: LoadingSpinnerProps) => {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        'animate-spin rounded-full',
        'border-primary-200 border-t-primary-600',
        sizeStyles[size],
        className
      )}
    >
      <span className="sr-only">Loading...</span>
    </div>
  );
};

interface LoadingDotsProps {
  className?: string;
}

export const LoadingDots = ({ className }: LoadingDotsProps) => {
  return (
    <div className={cn('flex items-center gap-1', className)} role="status" aria-label="Loading">
      <div className="h-2 w-2 rounded-full bg-primary-500 animate-bounce [animation-delay:-0.3s]" />
      <div className="h-2 w-2 rounded-full bg-primary-500 animate-bounce [animation-delay:-0.15s]" />
      <div className="h-2 w-2 rounded-full bg-primary-500 animate-bounce" />
      <span className="sr-only">Loading...</span>
    </div>
  );
};

interface LoadingSkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

export const LoadingSkeleton = ({
  className,
  variant = 'text',
  width,
  height,
}: LoadingSkeletonProps) => {
  const variantStyles = {
    text: 'h-4 rounded',
    circular: 'rounded-full',
    rectangular: 'rounded-lg',
  };

  return (
    <div
      className={cn(
        'bg-neutral-200 dark:bg-neutral-700',
        'animate-pulse',
        variantStyles[variant],
        className
      )}
      style={{ width, height }}
      role="status"
      aria-label="Loading"
    >
      <span className="sr-only">Loading...</span>
    </div>
  );
};

interface LoadingOverlayProps {
  message?: string;
  className?: string;
}

export const LoadingOverlay = ({ message = 'Loading...', className }: LoadingOverlayProps) => {
  return (
    <div
      className={cn(
        'fixed inset-0 z-50',
        'bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm',
        'flex flex-col items-center justify-center gap-4',
        className
      )}
      role="status"
      aria-label={message}
    >
      <LoadingSpinner size="xl" />
      <p className="text-neutral-600 dark:text-neutral-300 font-medium animate-pulse">
        {message}
      </p>
    </div>
  );
};

interface LoadingPageProps {
  message?: string;
}

export const LoadingPage = ({ message = 'Loading...' }: LoadingPageProps) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-neutral-50 dark:bg-neutral-950">
      <div className="flex flex-col items-center gap-4">
        {/* Animated logo placeholder */}
        <div className="relative">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 animate-pulse" />
          <div className="absolute inset-0 rounded-2xl bg-primary-400/30 animate-ping" />
        </div>
        
        <LoadingDots className="mt-4" />
        
        <p className="text-neutral-500 dark:text-neutral-400 text-sm animate-fade-in">
          {message}
        </p>
      </div>
    </div>
  );
};

interface CardSkeletonProps {
  lines?: number;
  showAvatar?: boolean;
  className?: string;
}

export const CardSkeleton = ({ lines = 3, showAvatar = false, className }: CardSkeletonProps) => {
  return (
    <div
      className={cn(
        'bg-white dark:bg-neutral-900 rounded-2xl p-6',
        'border border-neutral-200 dark:border-neutral-800',
        className
      )}
      role="status"
      aria-label="Loading content"
    >
      <div className="flex items-start gap-4">
        {showAvatar && (
          <LoadingSkeleton variant="circular" className="h-12 w-12 flex-shrink-0" />
        )}
        <div className="flex-1 space-y-3">
          <LoadingSkeleton className="h-5 w-1/3" />
          {Array.from({ length: lines }).map((_, i) => (
            <LoadingSkeleton
              key={i}
              className={cn('h-4', i === lines - 1 ? 'w-2/3' : 'w-full')}
            />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading...</span>
    </div>
  );
};

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

export const TableSkeleton = ({ rows = 5, columns = 4, className }: TableSkeletonProps) => {
  return (
    <div className={cn('space-y-3', className)} role="status" aria-label="Loading table">
      {/* Header */}
      <div className="flex gap-4 pb-2 border-b border-neutral-200 dark:border-neutral-700">
        {Array.from({ length: columns }).map((_, i) => (
          <LoadingSkeleton key={i} className="h-4 flex-1" />
        ))}
      </div>
      
      {/* Rows */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-4 py-2">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <LoadingSkeleton
              key={colIndex}
              className={cn('h-4 flex-1', colIndex === 0 && 'w-1/4')}
            />
          ))}
        </div>
      ))}
      <span className="sr-only">Loading...</span>
    </div>
  );
};

