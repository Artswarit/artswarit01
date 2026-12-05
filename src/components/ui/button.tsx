import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  // Tip 2 — a control's label fills about half its height: font-size × 1.4 ÷
  //   rendered height lands between 0.4 and 0.6 at every size (see `size`).
  // Tip 13 — side padding is 2× the derived vertical padding, and a leading
  //   or trailing icon pulls 2px off its own side so the label looks centred.
  // Press/hover/focus/disabled are all designed here, and the focus ring is
  //   never removed — `focus-visible:outline-none` only swaps the UA outline
  //   for the designed 2px ring.
  "relative inline-flex items-center justify-center gap-2 whitespace-normal sm:whitespace-nowrap break-words font-medium leading-[1.4] ring-offset-background transition-[transform,background-color,color,box-shadow,border-color] duration-200 ease-apple active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:size-icon-md [&_svg]:shrink-0 [&>svg:first-child:not(:last-child)]:-ml-0.5 [&>svg:last-child:not(:first-child)]:-mr-0.5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/95",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/95",
        outline:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground hover:border-accent active:bg-accent/80",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70",
        ghost: "hover:bg-accent hover:text-accent-foreground active:bg-accent/80",
        link: "text-primary underline underline-offset-4 decoration-primary/40 hover:decoration-primary active:text-primary/80",
      },
      // These are MINIMUM heights, not fixed ones. A fixed `h-*` clips any
      // button whose content is taller than the variant assumed — a label
      // that wraps on mobile, or a marketing CTA that scales its own type
      // up (the homepage "Join as an artist" needed 65px and was cut off at
      // 40px, because a fixed h-10 beats the call site's h-auto). With
      // min-h, every button that already fit renders identically and only
      // the overflowing ones grow. The numbers below are the touch-target
      // floor and must not drop under 44px on mobile.
      size: {
        // 14px × 1.4 = 19.6 → 0.45 at 44px, 0.49 at 40px
        default: "min-h-11 sm:min-h-10 px-5 text-sm",
        // 14px × 1.4 = 19.6 → 0.49 at 40px, 0.54 at 36px
        sm: "min-h-10 sm:min-h-9 rounded-md px-4 text-sm",
        // 16px × 1.4 = 22.4 → 0.47 at 48px, 0.51 at 44px
        lg: "min-h-12 sm:min-h-11 rounded-md px-6 text-base",
        icon: "h-11 w-11 sm:h-10 sm:w-10 text-sm",
        // Marketing CTA. One size for every "big" button on the landing
        // page, so they stop being hand-tuned with arbitrary values like
        // text-[1.7rem] that drift apart from each other. Two CTAs offering
        // parallel choices should be the SAME size — the hierarchy between
        // them comes from filled vs outline, not from one being bigger.
        // NB: text-lg, not the HIG `text-title3`. tailwind-merge has no idea
        // `title3` is a font size, so it reads `text-title3` as conflicting
        // with a colour like `text-primary` at the call site and drops one of
        // them. Radius comes from the `rounded` variant for the same reason.
        // 16px × 1.4 = 22.4 → 0.47 at 48px. Deliberately only one step above
        // `lg`: a CTA earns attention from its fill, its placement and the
        // whitespace around it, not from being 56px tall with 20px type,
        // which just read as oversized next to everything else on the page.
        cta: "min-h-12 px-7 text-base [&_svg]:size-5",
      },
      rounded: {
        default: "rounded-md",
        full: "rounded-full",
        none: "rounded-none",
        sm: "rounded-sm",
        lg: "rounded-lg",
        xl: "rounded-xl",
        "2xl": "rounded-2xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      rounded: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  /** When true, shows a spinner and disables the button (prevents double-submit). */
  loading?: boolean
  /**
   * Optional label shown in place of the children while `loading`.
   * Omit it and the button keeps its own width — the children stay in the
   * layout (invisible) and the spinner sits over them, so nothing reflows.
   */
  loadingText?: React.ReactNode
}

const Spinner = ({ className }: { className?: string }) => (
  <svg
    className={cn("h-4 w-4 animate-spin", className)}
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
  </svg>
)

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, rounded, asChild = false, loading = false, loadingText, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    // When asChild, we cannot inject children safely — fall back to plain render.
    if (asChild) {
      return (
        <Comp
          className={cn(buttonVariants({ variant, size, rounded, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Comp>
      )
    }
    return (
      <button
        className={cn(buttonVariants({ variant, size, rounded, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && loadingText ? (
          <>
            <Spinner />
            {loadingText}
          </>
        ) : loading ? (
          <>
            {/* Children stay in the layout so the button cannot change
                width when it starts loading. */}
            <span className="invisible inline-flex items-center gap-2">
              {children}
            </span>
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner />
            </span>
          </>
        ) : (
          children
        )}
        {loading ? (
          <span className="sr-only" role="status" aria-live="polite">
            Loading
          </span>
        ) : null}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
