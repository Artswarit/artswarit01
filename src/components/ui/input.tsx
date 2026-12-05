import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          // Tip 2: 16px × 1.4 = 22.4 → 0.51 at h-11; 14px × 1.4 = 19.6 → 0.49
          // at sm:h-10. Tip 13: the derived vertical padding is 10px, so the
          // sides take 20px (px-5), not the old 12px.
          // The field takes `bg-card`, not `bg-background`: a field and a
          // resting button must never share a fill, and the field is the
          // brighter of the two in both themes.
          "flex h-11 sm:h-10 w-full rounded-md border border-input bg-card px-5 py-2 text-base leading-[1.4] ring-offset-background transition-[border-color,box-shadow,background-color] duration-200 ease-apple file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground hover:border-ring/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 focus-visible:border-ring aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
