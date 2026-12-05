import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      // A checkbox and a radio do different things, so they must not be the
      // same shape: this is a rounded square (rounded-sm = 8px on a 24px box,
      // on the project's radius scale), the radio stays a circle.
      // Sizing moved off the inline `style` onto the scale so it can be
      // overridden like any other utility. Hit region stays 44×44.
      "hit-target-44 peer size-6 min-w-6 min-h-6 shrink-0 rounded-sm border border-primary bg-card ring-offset-background transition-[background-color,border-color,box-shadow] duration-200 ease-apple hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground flex items-center justify-center p-0 overflow-hidden aspect-square",
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator
      className={cn("flex items-center justify-center text-current w-full h-full")}
    >
      <Check className="size-icon-md" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
))
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }
