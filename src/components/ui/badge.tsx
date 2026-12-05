
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  // HIG: status chips are quiet metadata, not shouting labels — caption-scale
  // type at semibold, with a tint rather than a heavy fill.
  // Tip 2: 12px × 1.4 = 16.8 in a 29px chip = 0.58, inside the 0.4–0.6 band;
  // at the old `py-0.5` the chip was 21px and the label filled 0.80 of it.
  // Tip 13: 12px at the sides is exactly 2× the 6px top and bottom.
  "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-caption1 font-semibold leading-[1.25] transition-colors duration-200 ease-apple focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&_svg]:size-icon-xs [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
