import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Tip 6: a label is small text, so it takes a 1.4–1.5 line height, never
// `leading-none` (1.0) — that was the one style in the system set tighter
// than a display heading.
// Tip 11 / DESIGN_TOKENS §5: labels name things, so they sit at 600, and
// `inline-block` keeps a field label on its own line above the field while
// a checkbox or radio label still sits beside its control.
const labelVariants = cva(
  "inline-block text-sm font-semibold leading-[1.4] peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
)

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> &
    VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn(labelVariants(), className)}
    {...props}
  />
))
Label.displayName = LabelPrimitive.Root.displayName

export { Label }
