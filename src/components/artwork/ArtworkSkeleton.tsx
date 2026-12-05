
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Mirrors ArtworkDiscoveryCard exactly (frame, aspect ratio, footer rows)
 * so nothing shifts when the real card replaces it.
 */
export const ArtworkSkeleton = () => {
  return (
    <div className="rounded-2xl overflow-hidden bg-card border border-border/20">
      <div className="aspect-[4/5] w-full relative">
        <Skeleton className="absolute inset-0 h-full w-full rounded-none" />
      </div>
      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Skeleton className="h-6 w-6 rounded-full shrink-0" />
            <Skeleton className="h-4 w-24 rounded-md" />
          </div>
          <Skeleton className="h-4 w-12 rounded-md shrink-0" />
        </div>
        <Skeleton className="h-5 w-3/4 rounded-md" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-5 w-10 rounded-md" />
          <div className="flex items-center gap-1">
            <Skeleton className="h-10 w-10 rounded-md" />
            <Skeleton className="h-10 w-10 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
};
