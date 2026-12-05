
import { useState } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StarRatingProps {
  count?: number;
  rating: number;
  onRatingChange: (rating: number) => void;
  className?: string;
  starClassName?: string;
  readOnly?: boolean;
  /** Names the control for assistive tech, e.g. "Rate this artwork". */
  label?: string;
}

/**
 * Each star used to be a bare `<Star>` svg with an onClick: no keyboard path,
 * no focus ring, no accessible name, a 20px tap target, and two raw colours
 * (`text-yellow-400`, `text-gray-300`) that belong to no scale here.
 *
 * It is now a radiogroup of real buttons: 20px glyphs with 44×44 hit regions
 * from the pseudo-element, the warning token for the filled star and
 * `muted-foreground` for the empty one, hover gated to real pointers so a tap
 * cannot leave a star stuck lit.
 */
export function StarRating({
  count = 5,
  rating,
  onRatingChange,
  className,
  starClassName,
  readOnly = false,
  label = 'Rating',
}: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState(0);
  const stars = Array.from({ length: count }, (_, i) => i + 1);

  const handleMouseEnter = (index: number) => {
    if (readOnly) return;
    setHoverRating(index);
  };

  const handleMouseLeave = () => {
    if (readOnly) return;
    setHoverRating(0);
  };

  const handleClick = (index: number) => {
    if (readOnly) return;
    onRatingChange(index);
  };

  return (
    <div
      className={cn('flex items-center', className)}
      role={readOnly ? 'img' : 'radiogroup'}
      aria-label={readOnly ? `${label}: ${rating} out of ${count}` : label}
    >
      {stars.map((index) => {
        const filled = (hoverRating || rating) >= index;
        return (
          <button
            key={index}
            type="button"
            disabled={readOnly}
            role={readOnly ? undefined : 'radio'}
            aria-checked={readOnly ? undefined : rating === index}
            aria-label={`${index} out of ${count}`}
            tabIndex={readOnly ? -1 : 0}
            className={cn(
              'hit-target-44 inline-flex items-center justify-center rounded-sm p-0.5',
              'ring-offset-background transition-transform duration-150 ease-apple',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              readOnly
                ? 'cursor-default pointer-events-none'
                : 'cursor-pointer active:scale-[0.92]'
            )}
            onMouseEnter={() => handleMouseEnter(index)}
            onMouseLeave={handleMouseLeave}
            onFocus={() => handleMouseEnter(index)}
            onBlur={handleMouseLeave}
            onClick={() => handleClick(index)}
          >
            <Star
              aria-hidden="true"
              className={cn(
                'w-5 h-5 transition-colors duration-150 ease-apple',
                filled
                  ? 'text-warning fill-warning'
                  : 'text-muted-foreground/50',
                starClassName
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
