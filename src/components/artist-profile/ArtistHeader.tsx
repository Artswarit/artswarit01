import React from "react";
import { Badge } from "@/components/ui/badge";
import StatCard from "./StatCard";
import ArtistActionsBar from "./ArtistActionsBar";
import { Star, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useArtistPlan } from "@/hooks/useArtistPlan";
import { getOptimizedImageUrl, ImagePresets } from "@/lib/image-optimization";
import { imageOrDefault, onImageError } from "@/lib/default-images";

type Props = {
  artist: any;
  onFollow: () => void;
  isFollowing: boolean;
  onMessage: () => void;
  canMessage?: boolean;
  isSaved: boolean;
  onSave: () => void;
  onRequest: () => void;
  loadingFollow: boolean;
  loadingSave: boolean;
};

/**
 * Five filled/empty stars for an average rating.
 *
 * Renders 5 every time rather than only the earned ones, so the bar has a
 * fixed width and 4.3 reads as "out of 5" instead of floating on its own.
 */
const StarRating = ({ value }: { value: number }) => (
  <div className="flex" role="img" aria-label={`${value.toFixed(1)} out of 5`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star
        key={i}
        aria-hidden="true"
        className={cn(
          "mr-0.5 h-3.5 w-3.5",
          value >= i ? "fill-pro-from text-pro-from" : "text-muted-foreground/30"
        )}
        strokeWidth={1.5}
      />
    ))}
  </div>
);

const ArtistHeader: React.FC<Props> = ({
  artist,
  onFollow,
  isFollowing,
  onMessage,
  canMessage = true,
  isSaved,
  onSave,
  onRequest,
  loadingFollow,
  loadingSave,
}) => {
  const { isProArtist } = useArtistPlan(artist.id);

  const stats = [
    { type: "followers", value: artist.followers ?? 0, label: "Followers" },
    { type: "likes", value: artist.likes ?? 0, label: "Likes" },
    { type: "views", value: artist.views ?? 0, label: "Views" },
    { type: "rating", value: artist.rating ?? 0, label: "Rating" },
  ];

  const overview = {
    totalProjects: artist.totalProjects ?? 0,
    avgRating: artist.rating ?? 0,
    reviewCount: artist.reviewCount ?? 0,
  };

  return (
    <div className="relative w-full">
      {/* Cover photo, blurred and darkened. It is a backdrop, not an image to
          look at — everything above it has to stay legible, which is what the
          overlay is for. */}
      <div className="absolute inset-0 overflow-hidden rounded-b-2xl lg:rounded-b-[2.5rem]">
        <img
          src={getOptimizedImageUrl(imageOrDefault(artist.cover, "cover"), ImagePresets.PROFILE_COVER)}
          alt=""
          aria-hidden="true"
          onError={onImageError("cover")}
          loading="eager"
          // The camelCase `fetchPriority` JSX prop is only recognized by React
          // 19+; on React 18 (this app's version) it falls through unmapped and
          // React warns "does not recognize the fetchPriority prop" on every
          // render. The actual DOM/HTML attribute is lowercase.
          {...({ fetchpriority: "high" } as { fetchpriority?: "high" | "low" | "auto" })}
          className="h-full w-full scale-105 object-cover object-center blur-[6px]"
        />
        <div className="absolute inset-0 bg-black/70" />
      </div>

      <div className="relative z-10 px-4 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        {/* Name leads, on its own line. It is the single most important thing
            on the page, so nothing shares its row. */}
        <h1 className="font-heading text-4xl font-black tracking-tighter text-white drop-shadow-lg sm:text-5xl lg:text-6xl">
          {artist.name}
        </h1>

        {(artist.tagline || artist.category) && (
          <p className="mt-3 inline-block rounded-full liquid-glass-dark px-4 py-1.5 text-subhead font-medium">
            {artist.tagline || artist.category}
          </p>
        )}

        {isProArtist && (
          <Badge className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-pro-gradient px-3 py-1 text-caption2 font-black uppercase tracking-widest text-pro-foreground">
            <Crown className="h-3 w-3" aria-hidden="true" />
            Premium artist
          </Badge>
        )}

        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
          {/* Avatar + identity details */}
          <div className="flex flex-1 flex-col gap-5 sm:flex-row sm:items-start">
            <div className="liquid-glass-dark shrink-0 self-start rounded-3xl p-2.5">
              <img
                src={getOptimizedImageUrl(imageOrDefault(artist.avatar, "avatar"), ImagePresets.THUMBNAIL)}
                alt={artist.name}
                onError={onImageError("avatar")}
                className="h-28 w-28 rounded-full border-4 border-white/90 bg-white object-cover sm:h-32 sm:w-32"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-4">
              {/* Discipline pills. The first is filled because it is the
                  artist's primary discipline; the rest are the glass
                  treatment so one clearly leads. */}
              {artist.tags?.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {artist.tags.map((t: string, i: number) => (
                    <li key={t}>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-4 py-2 text-subhead font-semibold",
                          i === 0
                            ? "bg-primary text-primary-foreground liquid-glass-active"
                            : "liquid-glass-dark liquid-glass-dark-hover"
                        )}
                      >
                        {t}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Four equal tiles rather than one bar of numbers — each stat
                  gets its own surface, so they scan as separate facts. */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {stats.map((stat) => (
                  <StatCard
                    key={stat.type}
                    type={stat.type as any}
                    value={stat.value}
                    label={stat.label}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Actions keep their own column on desktop and drop under the
              identity block on narrow screens. */}
          <div className="w-full lg:w-[300px] lg:shrink-0">
            <ArtistActionsBar
              isFollowing={isFollowing}
              onFollow={onFollow}
              onMessage={onMessage}
              canMessage={canMessage}
              isSaved={isSaved}
              onSave={onSave}
              onRequest={onRequest}
              loadingFollow={loadingFollow}
              loadingSave={loadingSave}
            />
          </div>
        </div>
      </div>

      {/* Overview panel. Full width and sitting on the page surface, not the
          hero — it is page content, not chrome, and the vertical rules make
          the three figures read as one comparable row. */}
      <div className="relative z-10 px-4 pb-10 pt-8 sm:px-6 lg:px-10">
        <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-token-md sm:rounded-3xl sm:p-8">
          <h2 className="mb-6 text-title3 text-foreground">Artist overview</h2>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:gap-0">
            <div className="sm:pr-8">
              <span className="block text-largetitle font-black tracking-tight text-primary tabular-nums">
                {overview.totalProjects}
              </span>
              <span className="text-subhead text-muted-foreground">Projects done</span>
            </div>

            <div className="sm:border-l sm:border-border/60 sm:px-8">
              <span className="block text-largetitle font-black tracking-tight text-pro-text tabular-nums">
                {overview.avgRating.toFixed(1)}
              </span>
              <span className="text-subhead text-muted-foreground">Avg. rating</span>
              <div className="mt-1.5">
                <StarRating value={overview.avgRating} />
              </div>
            </div>

            <div className="sm:border-l sm:border-border/60 sm:pl-8">
              <span className="block text-largetitle font-black tracking-tight text-foreground tabular-nums">
                {overview.reviewCount}
              </span>
              <span className="text-subhead text-muted-foreground">
                {overview.reviewCount === 1 ? "Review" : "Reviews"}
              </span>
            </div>
          </div>

          <div className="mt-6 border-t border-border/60 pt-5 text-footnote leading-relaxed text-muted-foreground">
            <p className="italic">
              &ldquo;A quick overview of regular performance and professional reputation.&rdquo;
            </p>
            <p className="mt-2 flex items-center gap-2 font-semibold text-foreground">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
              Explore all works in the portfolio below
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ArtistHeader;
