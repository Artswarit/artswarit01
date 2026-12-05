import React from 'react';
import { cn } from '@/lib/utils';

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

/**
 * The glass variant of the button.
 *
 * This component used to compute `variantClasses` / `sizeClasses` and then
 * throw both away — it rendered `className="text-whi rounded-md"`, so every
 * glass button in the app was an unstyled, unfocusable native button with no
 * hover, press or disabled state. It is rebuilt here on the project's own
 * tokens (brand gradient, `--card`-backed glass, the Apple curve), with the
 * same public API.
 *
 * Tip 2: font-size × 1.4 ÷ height is 0.54 / 0.51 / 0.53 across sm / md / lg.
 * Tip 13: side padding is 2× the derived vertical padding at every size.
 */
const variantClasses: Record<NonNullable<GlassButtonProps['variant']>, string> = {
  primary:
    'bg-brand-gradient text-brand-foreground border-transparent shadow-token-sm hover:shadow-token-md hover:brightness-[1.06] active:brightness-95',
  secondary:
    'glass-effect text-foreground border-border/60 hover:bg-card/90 active:bg-card',
  ghost:
    'bg-transparent text-foreground border-transparent hover:bg-accent hover:text-accent-foreground active:bg-accent/80',
};

const sizeClasses: Record<NonNullable<GlassButtonProps['size']>, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-base',
  lg: 'h-12 px-6 text-lg',
};

export const GlassButton: React.FC<GlassButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  disabled = false,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    disabled={disabled}
    className={cn(
      'hit-target-44 inline-flex items-center justify-center gap-2 rounded-md border font-medium leading-[1.4]',
      'ring-offset-background transition-[transform,background-color,box-shadow,border-color,filter] duration-200 ease-apple',
      'active:scale-[0.97]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed',
      '[&>svg:first-child:not(:last-child)]:-ml-0.5 [&>svg:last-child:not(:first-child)]:-mr-0.5',
      variantClasses[variant],
      sizeClasses[size],
      className
    )}
    {...props}
  >
    {children}
  </button>
);

export default GlassButton;
