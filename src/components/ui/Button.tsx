'use client';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: `
    bg-gradient-to-r from-primary-600 to-primary-500 
    text-white font-medium
    shadow-lg shadow-primary-500/25
    hover:from-primary-500 hover:to-primary-400
    hover:shadow-xl hover:shadow-primary-500/30
    active:from-primary-700 active:to-primary-600
    focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2
    disabled:from-neutral-300 disabled:to-neutral-300 disabled:shadow-none
  `,
  secondary: `
    bg-neutral-800 text-white font-medium
    shadow-lg shadow-neutral-900/25
    hover:bg-neutral-700
    active:bg-neutral-900
    focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2
    disabled:bg-neutral-300 disabled:shadow-none
  `,
  outline: `
    bg-transparent text-neutral-700 font-medium
    border-2 border-neutral-300
    hover:bg-neutral-50 hover:border-neutral-400
    active:bg-neutral-100
    focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2
    disabled:border-neutral-200 disabled:text-neutral-400
    dark:text-neutral-200 dark:border-neutral-600
    dark:hover:bg-neutral-800 dark:hover:border-neutral-500
  `,
  ghost: `
    bg-transparent text-neutral-700 font-medium
    hover:bg-neutral-100
    active:bg-neutral-200
    focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2
    disabled:text-neutral-400
    dark:text-neutral-200 dark:hover:bg-neutral-800
  `,
  danger: `
    bg-gradient-to-r from-error-600 to-error-500
    text-white font-medium
    shadow-lg shadow-error-500/25
    hover:from-error-500 hover:to-error-400
    hover:shadow-xl hover:shadow-error-500/30
    active:from-error-700 active:to-error-600
    focus-visible:ring-2 focus-visible:ring-error-500 focus-visible:ring-offset-2
    disabled:from-neutral-300 disabled:to-neutral-300 disabled:shadow-none
  `,
  success: `
    bg-gradient-to-r from-success-600 to-success-500
    text-white font-medium
    shadow-lg shadow-success-500/25
    hover:from-success-500 hover:to-success-400
    hover:shadow-xl hover:shadow-success-500/30
    active:from-success-700 active:to-success-600
    focus-visible:ring-2 focus-visible:ring-success-500 focus-visible:ring-offset-2
    disabled:from-neutral-300 disabled:to-neutral-300 disabled:shadow-none
  `,
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: 'px-2.5 py-1 text-xs rounded-md gap-1',
  sm: 'px-3 py-1.5 text-sm rounded-lg gap-1.5',
  md: 'px-4 py-2 text-sm rounded-lg gap-2',
  lg: 'px-5 py-2.5 text-base rounded-xl gap-2',
  xl: 'px-6 py-3 text-lg rounded-xl gap-2.5',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center',
          'transition-all duration-200 ease-out',
          'disabled:cursor-not-allowed disabled:opacity-60',
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon
        )}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button, type ButtonProps, type ButtonVariant, type ButtonSize };

