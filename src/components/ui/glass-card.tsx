
import React from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  blur?: 'sm' | 'md' | 'lg';
  opacity?: 'low' | 'medium' | 'high';
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({ 
  children, 
  className, 
  blur = 'md',
  opacity = 'medium',
  onMouseEnter,
  onMouseLeave,
  onClick
}) => {
  const blurClasses = {
    sm: 'backdrop-blur-sm',
    md: 'backdrop-blur-md',
    lg: 'backdrop-blur-lg'
  };

  // `bg-white/*` kept every glass card light in dark mode. `--card` is pure
  // white in light mode, so light rendering is unchanged; the border stays a
  // white edge highlight, which is what makes the glass read on either
  // background.
  const opacityClasses = {
    low: 'bg-card/10 border-white/20',
    medium: 'bg-card/20 border-white/30',
    high: 'bg-card/30 border-white/40'
  };

  return (
    <div
      className={cn(
        // Named properties, not `transition-all`, at the 200ms hover duration.
        'rounded-2xl border shadow-token-lg transition-[transform,box-shadow,background-color] duration-200 ease-apple',
        blurClasses[blur],
        opacityClasses[opacity],
        // A card that acts as a control is reachable and shows the ring.
        onClick &&
          'cursor-pointer ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className
      )}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick()
              }
            }
          : undefined
      }
    >
      {children}
    </div>
  );
};

export default GlassCard;
