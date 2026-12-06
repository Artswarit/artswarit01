
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useCurrencyFormat } from "@/hooks/useCurrencyFormat";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Carousel, CarouselContent, CarouselItem, CarouselDots } from "@/components/ui/carousel";
import {
  Star,
  Heart,
  Send,
  Loader2,
  Search,
  SlidersHorizontal,
  BadgeCheck,
  ArrowRight,
  ChevronRight,
  Sparkles,
  Bell,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CreateProjectForm } from "@/components/projects/CreateProjectForm";
import { useFeaturedArtists } from "@/hooks/useFeaturedArtists";
import { imageOrDefault, onImageError } from "@/lib/default-images";

interface SavedArtist {
  id: string;
  name: string;
  category: string;
  imageUrl: string | null;
  avgRating: number;
  completedProjects: number;
  hourlyRate: string;
  specialties: string[];
  lastActive: string;
  verified: boolean;
}

export interface ActivityItem {
  id: string;
  content: string;
  time: string;
  read?: boolean;
  kind?: "project" | "update";
}

interface SavedArtistsProps {
  /** Recent updates, shown in the Activity block. Owned by the dashboard. */
  activity?: ActivityItem[];
  onActivityClick?: (item: ActivityItem) => void;
}

/**
 * Chip row shared by the category filter and the activity filter.
 *
 * Deliberately NOT generic. A `<T extends string>` arrow in a .tsx file parses
 * as JSX under SWC (Vite's transform), which took down the whole module even
 * though tsc was happy with it. Plain strings plus a cast at the one call site
 * that needs a union is the cheaper trade.
 */
const FilterChips = ({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: string; label: string; count?: number }[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) => (
  <div
    role="tablist"
    aria-label={label}
    // Scrolls sideways on a phone rather than wrapping to a second row: a
    // filter bar that changes height as you type is a moving target.
    className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-hide"
  >
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(opt.value)}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-subhead font-semibold transition-[background-color,color,box-shadow] duration-200 ease-apple",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            active
              ? "bg-primary text-primary-foreground liquid-glass-active"
              : "liquid-glass text-foreground hover:text-primary",
          )}
        >
          {opt.label}
          {typeof opt.count === "number" && (
            <span className={cn("tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
              ({opt.count})
            </span>
          )}
        </button>
      );
    })}
  </div>
);

const SavedArtists = ({ activity = [], onActivityClick }: SavedArtistsProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { format } = useCurrencyFormat();
  const queryClient = useQueryClient();

  const [selectedArtist, setSelectedArtist] = useState<SavedArtist | null>(null);
  const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [activityFilter, setActivityFilter] = useState<"all" | "project" | "update">("all");

  const ITEMS_PER_PAGE = 6;

  const { artists: featured, loading: featuredLoading } = useFeaturedArtists(5);

  const fetchSavedArtists = async () => {
    if (!user) return [];

    const { data: saved, error: savedError } = await supabase
      .from('saved_artists')
      .select('artist_id')
      .eq('client_id', user.id);

    if (savedError) {
      throw new Error(savedError.message);
    }

    const artistIds = saved.map(s => s.artist_id);

    if (artistIds.length === 0) return [];

    // Use public_profiles view which has public read access
    const { data: profiles, error: profilesError } = await supabase
      .from('public_profiles')
      .select('id, full_name, avatar_url, role, bio, hourly_rate, is_verified, tags, created_at')
      .in('id', artistIds);

    if (profilesError) {
      throw new Error(profilesError.message);
    }

    // Fetch real stats for each artist
    const artistStats = await Promise.all(
      artistIds.map(async (artistId) => {
        // Get completed projects count
        const { count: projectCount } = await supabase
          .from('projects')
          .select('*', { count: 'exact', head: true })
          .eq('artist_id', artistId)
          .eq('status', 'completed');

        // Get average rating from project_reviews
        const { data: reviews } = await supabase
          .from('project_reviews')
          .select('rating')
          .eq('artist_id', artistId);

        const avgRating = reviews && reviews.length > 0
          ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
          : null;

        return {
          artistId,
          completedProjects: projectCount || 0,
          avgRating,
          reviewCount: reviews?.length || 0
        };
      })
    );

    const statsMap = new Map(artistStats.map(s => [s.artistId, s]));

    return profiles.map((profile): SavedArtist => {
      const stats = statsMap.get(profile.id);
      const tags = profile.tags as string[] | null;

      return {
        id: profile.id!,
        name: profile.full_name || 'Unnamed Artist',
        category: profile.role || 'Artist',
        imageUrl: profile.avatar_url,
        avgRating: stats?.avgRating || 0,
        completedProjects: stats?.reviewCount || 0,
        hourlyRate: profile.hourly_rate ? `${format(Number(profile.hourly_rate))}/hour` : "Not set",
        specialties: (tags?.slice(0, 2) || []).filter(Boolean),
        lastActive: profile.created_at ? `Joined ${new Date(profile.created_at).toLocaleDateString()}` : "Active recently",
        verified: !!profile.is_verified,
      };
    });
  };

  const { data: savedArtists, isLoading, refetch } = useQuery({
    queryKey: ['savedArtists', user?.id],
    queryFn: fetchSavedArtists,
    enabled: !!user,
  });

  // Real-time subscription for saved artists updates
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`saved-artists-realtime-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'saved_artists',
          filter: `client_id=eq.${user.id}`
        },
        () => {
          refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, refetch]);

  const unsaveArtistMutation = useMutation({
    mutationFn: async (artistId: string) => {
      if (!user) throw new Error("User not logged in");
      const { error } = await supabase
        .from('saved_artists')
        .delete()
        .eq('client_id', user.id)
        .eq('artist_id', artistId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['savedArtists', user?.id] });
      toast({ title: "Artist Unsaved" });
    },
    onError: (error) => {
      toast({ variant: "destructive", title: "Error", description: `Could not unsave artist: ${error.message}` });
    },
  });

  const handleRemoveArtist = (artistId: string) => {
    unsaveArtistMutation.mutate(artistId);
  };

  const handleOpenRequestDialog = (artist: SavedArtist) => {
    if (!user?.id) {
      toast({ title: "Login required", description: "Please log in to send a project request" });
      return;
    }
    setSelectedArtist(artist);
    setIsRequestDialogOpen(true);
  };

  const handleCloseRequestDialog = () => {
    setIsRequestDialogOpen(false);
    setSelectedArtist(null);
  };

  // Categories come from the artists actually saved, not a hard-coded list:
  // a chip that filters to nothing is worse than no chip.
  const categoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    (savedArtists || []).forEach((a) => {
      const key = a.category || "Artist";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [
      { value: "all", label: "All", count: savedArtists?.length ?? 0 },
      ...[...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([value, count]) => ({ value, label: value, count })),
    ];
  }, [savedArtists]);

  const filteredArtists = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (savedArtists || []).filter((a) => {
      if (category !== "all" && (a.category || "Artist") !== category) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        (a.category || "").toLowerCase().includes(q) ||
        a.specialties.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [savedArtists, category, search]);

  const filteredActivity = useMemo(
    () => activity.filter((a) => activityFilter === "all" || a.kind === activityFilter),
    [activity, activityFilter],
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <header className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl liquid-glass text-primary">
          <Star className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-title2 font-bold tracking-tight text-foreground">Artists for you</h2>
          <p className="mt-0.5 text-subhead text-muted-foreground">Discover and connect with talented artists</p>
        </div>
      </header>

      {/* Search + filters */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search artists, skills, or styles…"
            aria-label="Search artists"
            className="liquid-glass h-12 w-full rounded-full pl-11 pr-4 text-subhead placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Filter artists"
          onClick={() => setCategory("all")}
          className="liquid-glass h-12 w-12 shrink-0 rounded-2xl text-foreground"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>

      {categoryOptions.length > 1 && (
        <FilterChips options={categoryOptions} value={category} onChange={setCategory} label="Filter by discipline" />
      )}

      {/* Featured artist banner */}
      {!featuredLoading && featured.length > 0 && (
        <section aria-label="Featured artists">
          <Carousel opts={{ align: "start", loop: featured.length > 1 }}>
            <CarouselContent className="-ml-3">
              {featured.map((artist) => (
                <CarouselItem key={artist.id} className="pl-3">
                  <div className="relative overflow-hidden rounded-3xl bg-brand-gradient">
                    <div className="flex items-stretch">
                      <div className="relative w-2/5 shrink-0 sm:w-1/3">
                        <img
                          src={imageOrDefault(artist.imageUrl, "artwork")}
                          alt=""
                          aria-hidden="true"
                          onError={onImageError("artwork")}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 right-0 w-16 bg-gradient-to-r from-transparent to-[hsl(var(--primary))]"
                        />
                        <span className="liquid-glass-dark absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-caption2 font-semibold text-white">
                          <Star className="h-3 w-3 fill-current text-pro-from" aria-hidden="true" />
                          Featured Artist
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 p-4 text-primary-foreground sm:p-5">
                        <h3 className="flex items-center gap-1.5 text-title3 font-bold tracking-tight">
                          <span className="truncate">{artist.name}</span>
                          {artist.verified && <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
                        </h3>
                        <p className="mt-0.5 text-subhead text-primary-foreground/85">{artist.category}</p>
                        {artist.bio && (
                          <p className="mt-1 line-clamp-1 text-subhead text-primary-foreground/75">{artist.bio}</p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {artist.tags?.slice(0, 2).map((t) => (
                            <span key={t} className="liquid-glass-dark rounded-full px-3 py-1 text-caption2 font-medium text-white">
                              {t}
                            </span>
                          ))}
                        </div>
                        <Button
                          asChild
                          size="sm"
                          rounded="full"
                          className="mt-3 bg-card text-foreground hover:bg-card/90"
                        >
                          <Link to={`/artist/${artist.id}`}>
                            View profile <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselDots className="mt-3" label="Choose featured artist" />
          </Carousel>
        </section>
      )}

      {/* Saved / followed artists */}
      <section className="space-y-3" aria-label="Your artists">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-title3 font-bold tracking-tight text-foreground">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
            Recommended for you
          </h3>
          <Link to="/explore" className="flex shrink-0 items-center gap-1 text-subhead font-semibold text-primary hover:underline">
            Explore <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {isLoading && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="rounded-2xl liquid-glass p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-14 w-14 rounded-2xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
                <Skeleton className="mt-4 h-11 w-full rounded-full" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && filteredArtists.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredArtists.slice(0, visibleCount).map((artist) => (
                <article key={artist.id} className="liquid-glass rounded-2xl p-3.5">
                  <div className="flex items-center gap-3">
                    <Link to={`/artist/${artist.id}`} className="shrink-0">
                      <img
                        src={imageOrDefault(artist.imageUrl, "avatar")}
                        alt={artist.name}
                        onError={onImageError("avatar")}
                        loading="lazy"
                        className="h-14 w-14 rounded-2xl object-cover"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/artist/${artist.id}`}
                        className="flex items-center gap-1.5 text-headline text-foreground hover:text-primary"
                      >
                        <span className="truncate">{artist.name}</span>
                        {artist.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
                      </Link>
                      <p className="truncate text-subhead text-muted-foreground">{artist.category}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="flex shrink-0 items-center gap-1.5">
                      <Star className="h-4 w-4 fill-pro-from text-pro-from" aria-hidden="true" />
                      <span className="text-subhead font-semibold tabular-nums text-foreground">
                        {artist.avgRating.toFixed(1)}
                      </span>
                      <span className="text-footnote text-muted-foreground tabular-nums">({artist.completedProjects})</span>
                    </span>

                    {/* Saved IS followed here, so the button is the toggle:
                        filled "Following" because the state is on. */}
                    <Button
                      size="sm"
                      rounded="full"
                      onClick={() => handleRemoveArtist(artist.id)}
                      disabled={unsaveArtistMutation.isPending}
                      aria-pressed
                      className="min-w-[7.5rem]"
                    >
                      {unsaveArtistMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <>
                          <Heart className="mr-1.5 h-4 w-4 fill-current" aria-hidden="true" />
                          Following
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="truncate text-footnote font-semibold text-success-text">{artist.hourlyRate}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      rounded="full"
                      onClick={() => handleOpenRequestDialog(artist)}
                    >
                      <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      Request
                    </Button>
                  </div>
                </article>
              ))}
            </div>

            {visibleCount < filteredArtists.length && (
              <div className="flex justify-center pt-1">
                <Button
                  variant="outline"
                  rounded="full"
                  onClick={() => setVisibleCount((c) => c + ITEMS_PER_PAGE)}
                >
                  Load more · {filteredArtists.length - visibleCount} remaining
                </Button>
              </div>
            )}
          </>
        )}

        {!isLoading && filteredArtists.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-muted/20 px-6 py-14 text-center">
            <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-muted">
              <Heart className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
            </div>
            <h4 className="text-headline text-foreground">
              {savedArtists?.length ? "No artists match that" : "No saved artists yet"}
            </h4>
            <p className="mx-auto mt-1.5 max-w-[38ch] text-subhead leading-relaxed text-muted-foreground">
              {savedArtists?.length
                ? "Try a different search or clear the filter."
                : "Save artists you discover and revisit them when you're ready to collaborate."}
            </p>
            {savedArtists?.length ? (
              <Button
                variant="outline"
                rounded="full"
                className="mt-5"
                onClick={() => {
                  setSearch("");
                  setCategory("all");
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button asChild rounded="full" className="mt-5">
                <Link to="/explore">Find artists to save</Link>
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Activity */}
      {activity.length > 0 && (
        <section className="space-y-3" aria-label="Activity">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <Bell className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h3 className="text-title3 font-bold tracking-tight text-foreground">Activity</h3>
                <p className="text-subhead text-muted-foreground">Stay updated with projects and artist actions</p>
              </div>
            </div>
            <FilterChips
              options={[
                { value: "all", label: "All" },
                { value: "project", label: "Projects" },
                { value: "update", label: "Updates" },
              ]}
              value={activityFilter}
              onChange={(v) => setActivityFilter(v as typeof activityFilter)}
              label="Filter activity"
            />
          </div>

          <div className="liquid-glass overflow-hidden rounded-3xl">
            {filteredActivity.length === 0 ? (
              <p className="p-8 text-center text-subhead text-muted-foreground">Nothing here yet.</p>
            ) : (
              <ul className="divide-y divide-border/40">
                {filteredActivity.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onActivityClick?.(item)}
                      className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-foreground/[0.04]"
                    >
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-full",
                          item.kind === "update" ? "bg-success-muted text-success-text" : "bg-primary/10 text-primary",
                        )}
                      >
                        {item.kind === "update" ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Clock className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block text-subhead font-medium text-foreground">{item.content}</span>
                        <span className="mt-0.5 block text-footnote text-muted-foreground">{item.time}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Project Request Dialog - Uses same CreateProjectForm as Artist Profile */}
      <Dialog open={isRequestDialogOpen} onOpenChange={setIsRequestDialogOpen}>
        <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] overflow-y-auto rounded-3xl p-4 sm:p-6">
          <DialogHeader className="mb-4 sm:mb-6">
            <DialogTitle className="text-xl sm:text-2xl font-bold">Send a project request</DialogTitle>
            <DialogDescription className="text-sm">
              Send a detailed project request to {selectedArtist?.name}
            </DialogDescription>
          </DialogHeader>
          {selectedArtist && (
            <CreateProjectForm
              artistId={selectedArtist.id}
              onSuccess={() => {
                handleCloseRequestDialog();
                toast({ title: "Project request sent successfully!" });
              }}
              onCancel={handleCloseRequestDialog}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SavedArtists;
