import * as React from "react"
import * as SwitchPrimitives from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      // Track 44×24 with a 2px transparent border → 40×20 inner, thumb 20px,
      // travel 20px: the thumb clears the track by 2px all round at both
      // ends. Hit region stays 44×44 via the pseudo-element.
      "hit-target-44 peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-apple hover:data-[state=unchecked]:bg-input/70 hover:data-[state=checked]:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cn(
        // Tailwind's `shadow-lg` is a single large drop; the token shadow is
        // the layered one. 200ms on the canonical curve for the travel.
        "pointer-events-none block h-5 w-5 rounded-full bg-card shadow-token-xs ring-0 transition-transform duration-200 ease-apple data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"
      )}
    />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

export { Switch }
