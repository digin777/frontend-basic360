'use client';

import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  helperText?: string;
  error?: string;
  success?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'filled';
}

const sizeStyles = {
  sm: 'py-1.5 text-sm',
  md: 'py-2.5 text-sm',
  lg: 'py-3 text-base',
};

const horizontalPadding = {
  sm: { left: 'pl-3', right: 'pr-3', leftIcon: 'pl-9', rightIcon: 'pr-9' },
  md: { left: 'pl-4', right: 'pr-4', leftIcon: 'pl-11', rightIcon: 'pr-11' },
  lg: { left: 'pl-4', right: 'pr-4', leftIcon: 'pl-11', rightIcon: 'pr-11' },
};

const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      helperText,
      error,
      success,
      leftIcon,
      rightIcon,
      type = 'text',
      size = 'md',
      variant = 'default',
      disabled,
      id,
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);
    const inputId = id || props.name;
    const isPassword = type === 'password';
    const inputType = isPassword && showPassword ? 'text' : type;

    const handleTogglePassword = () => {
      setShowPassword((prev) => !prev);
    };

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1.5"
          >
            {label}
          </label>
        )}
        
        <div className="relative">
          {leftIcon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
              {leftIcon}
            </div>
          )}
          
          <input
            ref={ref}
            id={inputId}
            type={inputType}
            disabled={disabled}
            aria-invalid={!!error}
            aria-describedby={
              error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined
            }
            className={cn(
              'w-full rounded-xl border transition-all duration-200',
              'placeholder:text-neutral-400',
              'focus:outline-none focus:ring-2 focus:ring-offset-1',
              'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-neutral-100',
              variant === 'default' && [
                'bg-white dark:bg-neutral-900',
                'border-neutral-300 dark:border-neutral-700',
                'focus:border-primary-500 focus:ring-primary-500/20',
                'hover:border-neutral-400 dark:hover:border-neutral-600',
              ],
              variant === 'filled' && [
                'bg-neutral-100 dark:bg-neutral-800',
                'border-transparent',
                'focus:bg-white dark:focus:bg-neutral-900',
                'focus:border-primary-500 focus:ring-primary-500/20',
              ],
              error && [
                'border-error-500 dark:border-error-500',
                'focus:border-error-500 focus:ring-error-500/20',
              ],
              success && [
                'border-success-500 dark:border-success-500',
                'focus:border-success-500 focus:ring-success-500/20',
              ],
              sizeStyles[size],
              leftIcon ? horizontalPadding[size].leftIcon : horizontalPadding[size].left,
              (rightIcon || isPassword || error || success)
                ? horizontalPadding[size].rightIcon
                : horizontalPadding[size].right,
              className
            )}
            {...props}
          />
          
          {/* Right side icons */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {error && !isPassword && (
              <AlertCircle className="h-5 w-5 text-error-500" aria-hidden="true" />
            )}
            {success && !isPassword && (
              <CheckCircle2 className="h-5 w-5 text-success-500" aria-hidden="true" />
            )}
            {isPassword && (
              <button
                type="button"
                onClick={handleTogglePassword}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 p-0.5 rounded transition-colors"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" />
                ) : (
                  <Eye className="h-5 w-5" />
                )}
              </button>
            )}
            {rightIcon && !error && !success && !isPassword && rightIcon}
          </div>
        </div>
        
        {/* Helper text or error message */}
        {(error || success || helperText) && (
          <p
            id={error ? `${inputId}-error` : `${inputId}-helper`}
            className={cn(
              'mt-1.5 text-sm',
              error && 'text-error-600 dark:text-error-400',
              success && 'text-success-600 dark:text-success-400',
              !error && !success && 'text-neutral-500 dark:text-neutral-400'
            )}
          >
            {error || success || helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export { Input, type InputProps };

