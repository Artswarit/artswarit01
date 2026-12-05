import * as React from "react"
import * as ProgressPrimitive from "@radix-ui/react-progress"

import { cn } from "@/lib/utils"

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn(
      // HIG: progress indicators are a thin track (~4pt), not a chunky bar.
      // The previous 16px default read as a container rather than an
      // indicator; call sites that pass their own h-* still win.
      "relative h-1.5 w-full overflow-hidden rounded-full bg-secondary",
      className
    )}
    {...props}
  >
    <ProgressPrimitive.Indicator
      // Named property, not `transition-all`, on the canonical curve at the
      // 300ms "moving in place" duration.
      className="h-full w-full flex-1 bg-primary transition-transform duration-300 ease-apple"
      style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
    />
  </ProgressPrimitive.Root>
))
Progress.displayName = ProgressPrimitive.Root.displayName

export { Progress }
