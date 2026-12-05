import { cn } from "@/lib/utils"

/**
 * A skeleton reserves the space its content will take, so give it the same
 * width/height (or `aspect-ratio`) as the real thing — a placeholder that is
 * a different size from its result is the layout shift it was meant to
 * prevent. `block` keeps it from collapsing when it is dropped into an
 * inline context with no height class.
 *
 * It is decoration, so it never steals a click and is not announced; put the
 * `aria-busy` / "Loading…" wording on the region that is waiting.
 */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "block rounded-md bg-muted/60 skeleton-shimmer select-none pointer-events-none",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
