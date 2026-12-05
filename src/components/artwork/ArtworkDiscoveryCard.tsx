import { useState, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { track } from '@/lib/analytics';
import { useImpressionTracker } from '@/hooks/useImpressionTracker';
import { Heart, Bookmark, Play, Music, Flag, MoreVertical, Volume2, VolumeX } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useCurrencyFormat } from '@/hooks/useCurrencyFormat';
import { useSavedArtworks } from '@/hooks/useSavedArtworks';
import ReportDialog from '@/components/reports/ReportDialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getOptimizedImageUrl, ImagePresets } from '@/lib/image-optimization';
import { imageOrDefault, onImageError } from '@/lib/default-images';

interface ArtworkDiscoveryCardProps {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  artistAvatar?: string | null;
  type: string;
  imageUrl: string;
  likes: number;
  price?: number;
  currency?: string;
  /** Position in the result list, used for impression / click ranking analytics. */
  position?: number;
  /** Active search query (if any) when this card was rendered. */
  searchQuery?: string;
  /** Surface that rendered the card (e.g. "explore", "artwork_related"). */
  surface?: string;
  /**
   * "card" (default) is the bordered tile with an identity/title/actions
   * footer. "feed" is the Explore grid: a square image and nothing else,
   * with the stats revealed on hover the way a photo grid does it. The work
   * is the content there, so chrome under every tile just competes with it.
   * "reel" is one full-height slide in a vertical snap feed.
   */
  layout?: 'card' | 'feed' | 'reel';
}

/**
 * Image-first discovery card for uniform grids (Explore, Related Artwork).
 * Distinct from the shared ArtworkCard used on artist profiles / purchased
 * artworks â€” kept separate so this visual treatment doesn't ripple into
 * surfaces the redesign wasn't asked to touch.
 *
 * Every action (like/save/report) lives in the footer, not overlaid on the
 * image â€” a fixed-aspect image frame with no competing controls on top of it.
 */
const ArtworkDiscoveryCard = ({
  id,
  title,
  artist,
  artistId,
  artistAvatar,
  type,
  imageUrl,
  likes,
  price,
  currency = 'USD',
  position,
  searchQuery,
  surface,
  layout = 'card',
}: ArtworkDiscoveryCardProps) => {
  const reelVideoRef = useRef<HTMLVideoElement>(null);
  const [reelMuted, setReelMuted] = useState(true);

  /*
   * Play a reel's video only while it is the slide on screen. Every slide is
   * mounted at once in the snap feed, so without this every video in the
   * list would decode and play at the same time.
   *
   * Autoplay stays off under prefers-reduced-motion â€” an auto-playing video
   * filling the viewport is exactly the kind of motion that setting is for.
   */
  useEffect(() => {
    if (layout !== 'reel') return;
    const el = reelVideoRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [layout]);

  const impressionRef = useImpressionTracker<HTMLDivElement>({
    id,
    event: 'artwork_impression',
    props: { artist_id: artistId, position, query: searchQuery, surface },
  });
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { format } = useCurrencyFormat();
  const { savedArtworkIds, toggleSaveArtwork, loading: isSaveLoading } = useSavedArtworks();

  const formattedPrice = price ? format(price, currency) : null;
  const isSaved = savedArtworkIds.has(id);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [currentLikes, setCurrentLikes] = useState(likes);
  const [isLiking, setIsLiking] = useState(false);
  const [animateLike, setAnimateLike] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    async function checkLikeStatus() {
      if (!user?.id) return;
      const { data } = await supabase
        .from('artwork_likes')
        .select('id')
        .eq('artwork_id', id)
        .eq('user_id', user.id)
        .maybeSingle();
      setIsLiked(!!data);
    }
    checkLikeStatus();
  }, [id, user?.id]);

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user?.id) {
      toast({ title: "Sign in required", description: "Please sign in to like artworks." });
      return;
    }
    if (isLiking) return;
    setIsLiking(true);

    const previousLiked = isLiked;
    const previousLikes = currentLikes;
    setIsLiked(!isLiked);
    setCurrentLikes(prev => isLiked ? prev - 1 : prev + 1);
    if (!isLiked) {
      setAnimateLike(true);
      setTimeout(() => setAnimateLike(false), 300);
    }

    try {
      if (previousLiked) {
        const { error } = await supabase.from('artwork_likes').delete().eq('artwork_id', id).eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('artwork_likes').insert({ artwork_id: id, user_id: user.id });
        if (error) throw error;
      }
    } catch (err) {
      setIsLiked(previousLiked);
      setCurrentLikes(previousLikes);
      console.error('Error toggling like:', err);
    } finally {
      setIsLiking(false);
    }
  };

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user?.id) {
      toast({ title: "Sign in required", description: "Please sign in to save artworks." });
      return;
    }
    track(isSaved ? 'wishlist_removed' : 'wishlist_added', { artwork_id: id, artist_id: artistId, surface });
    toggleSaveArtwork(id);
  };

  const handleReportClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsReportOpen(true);
  };

  const handleCardClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    track('artwork_viewed', { artwork_id: id, artist_id: artistId, surface });
    if (searchQuery) {
      track('search_result_clicked', { query: searchQuery, position, entity_type: 'artwork', entity_id: id, surface });
    }
    navigate(`/artwork/${id}`);
  };

  if (layout === 'reel') {
    return (
      <>
        <article
          ref={impressionRef}
          className="liquid-glass w-full overflow-hidden rounded-2xl"
        >
          {/* Post header â€” who made it, above the work, the way a post
              feed puts the author first. */}
          <div className="flex items-center gap-3 px-3 py-2.5">
            <Link
              to={`/artist/${artistId}`}
              onClick={(e) => e.stopPropagation()}
              className="flex min-w-0 items-center gap-2.5"
            >
              {artistAvatar ? (
                <img src={artistAvatar} alt="" onError={onImageError('avatar')} className="h-9 w-9 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-caption1 font-bold text-primary">
                  {artist?.charAt(0)?.toUpperCase()}
                </span>
              )}
              <span className="truncate text-subhead font-semibold text-foreground hover:text-primary">{artist}</span>
            </Link>
            <button
              onClick={handleReportClick}
              aria-label="Report artwork"
              className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color] hover:bg-foreground/5 hover:text-foreground"
            >
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* The media runs the full width of the post. Square by default,
              like a post feed, so the column keeps an even rhythm. */}
          <button
            onClick={handleCardClick}
            aria-label={`Open ${title}`}
            className="relative block aspect-square w-full overflow-hidden bg-muted"
          >
            {type === 'video' ? (
              <video
                ref={reelVideoRef}
                src={imageUrl}
                loop
                muted={reelMuted}
                playsInline
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <img
                src={getOptimizedImageUrl(imageOrDefault(imageUrl, 'artwork'), { width: 1080, quality: 85 })}
                alt={title}
                onError={onImageError('artwork')}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            {(type === 'video' || type === 'audio' || type === 'music') && (
              <span
                onClick={(e) => { e.stopPropagation(); e.preventDefault(); setReelMuted((m) => !m); }}
                role="button"
                aria-label={reelMuted ? 'Unmute' : 'Mute'}
                className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md"
              >
                {reelMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </span>
            )}
          </button>

          {/* Action row, then the caption â€” post order, not overlaid. */}
          <div className="flex items-center gap-1 px-2 pt-2">
            <button
              onClick={handleLike}
              disabled={isLiking}
              aria-label={isLiked ? 'Unlike' : 'Like'}
              className="flex h-11 items-center gap-2 rounded-full px-3 text-foreground transition-transform duration-150 ease-apple active:scale-90"
            >
              <Heart className={cn("h-6 w-6", isLiked && "fill-red-500 text-red-500")} aria-hidden="true" />
              <span className="text-subhead font-semibold tabular-nums">{currentLikes}</span>
            </button>
            <button
              onClick={handleSave}
              disabled={isSaveLoading}
              aria-label={isSaved ? 'Remove from saved' : 'Save artwork'}
              className={cn(
                "ml-auto flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-150 ease-apple active:scale-90",
                isSaved ? "text-primary" : "text-foreground"
              )}
            >
              <Bookmark className={cn("h-6 w-6", isSaved && "fill-current")} aria-hidden="true" />
            </button>
          </div>

          <div className="px-4 pb-4 pt-1">
            <button onClick={handleCardClick} className="block max-w-[68ch] text-left">
              <span className="text-callout font-medium text-foreground hover:underline">{title}</span>
            </button>
            {formattedPrice && (
              <span className="mt-1 block text-subhead font-bold tabular-nums text-primary">{formattedPrice}</span>
            )}
          </div>
        </article>


        <ReportDialog isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} contentType="artwork" contentId={id} />
      </>
    );
  }

  if (layout === 'feed') {
    return (
      <>
        <div
          ref={impressionRef}
          onClick={handleCardClick}
          role="link"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleCardClick(e as unknown as React.MouseEvent);
            }
          }}
          aria-label={`${title} by ${artist}`}
          className="group relative aspect-square w-full cursor-pointer overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {type === 'video' ? (
            <video src={imageUrl} autoPlay loop muted playsInline className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <img
              src={getOptimizedImageUrl(imageOrDefault(imageUrl, 'artwork'), ImagePresets.DISCOVERY_CARD)}
              srcSet={`${getOptimizedImageUrl(imageOrDefault(imageUrl, 'artwork'), { width: 480, quality: 80 })} 480w, ${getOptimizedImageUrl(imageOrDefault(imageUrl, 'artwork'), ImagePresets.DISCOVERY_CARD)} 800w`}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 33vw"
              alt={title}
              onError={onImageError('artwork')}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              className={cn(
                "absolute inset-0 h-full w-full object-cover transition-opacity duration-500",
                loaded ? "opacity-100" : "opacity-0"
              )}
            />
          )}
          {!loaded && type !== 'video' && <div className="absolute inset-0 bg-muted/60 animate-pulse" />}

          {/* Media-type marker stays visible â€” you need to know a tile is a
              video before you open it. */}
          {(type === 'video' || type === 'audio' || type === 'music') && (
            <div className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md">
              {type === 'video' ? <Play className="h-3 w-3 fill-current" /> : <Music className="h-3 w-3" />}
            </div>
          )}

          {/* Hover/focus reveal. Gated behind (hover:hover) so a tap on a
              touch screen opens the artwork instead of only showing stats. */}
          <div className="pointer-events-none absolute inset-0 hidden items-center justify-center gap-5 bg-black/45 opacity-0 transition-opacity duration-200 ease-apple group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:hover)]:flex">
            <span className="flex items-center gap-1.5 text-callout font-semibold text-white">
              <Heart className="h-5 w-5 fill-current" aria-hidden="true" />
              {currentLikes}
            </span>
          </div>

          {/* Artist credit, bottom-left, only on hover â€” the work stays the
              content, but authorship is still one glance away. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-1 bg-gradient-to-t from-black/70 to-transparent p-2.5 opacity-0 transition-[opacity,transform] duration-200 ease-apple group-hover:translate-y-0 group-hover:opacity-100">
            <span className="truncate text-caption1 font-medium text-white/90">{artist}</span>
          </div>
        </div>

        <ReportDialog isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} contentType="artwork" contentId={id} />
      </>
    );
  }

  return (
    <>
      <div
        ref={impressionRef}
        onClick={handleCardClick}
        className="group rounded-2xl overflow-hidden bg-card border border-border/20 hover:shadow-token-md transition-shadow duration-300 cursor-pointer"
      >
        {/* Fixed-aspect image frame â€” every card the same size, no overlaid controls */}
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted">
          {type === 'video' ? (
            <video
              src={imageUrl}
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <img
              src={getOptimizedImageUrl(imageOrDefault(imageUrl, 'artwork'), ImagePresets.DISCOVERY_CARD)}
              srcSet={`${getOptimizedImageUrl(imageOrDefault(imageUrl, 'artwork'), { width: 480, quality: 80 })} 480w, ${getOptimizedImageUrl(imageOrDefault(imageUrl, 'artwork'), ImagePresets.DISCOVERY_CARD)} 800w`}
              sizes="(min-width: 1280px) 25vw, (min-width: 640px) 33vw, 50vw"
              alt={title}
              onError={onImageError('artwork')}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              className={cn(
                "absolute inset-0 w-full h-full object-cover transition-all duration-700 group-hover:scale-105",
                loaded ? "opacity-100" : "opacity-0"
              )}
            />
          )}
          {!loaded && type !== 'video' && (
            <div className="absolute inset-0 bg-muted/60 animate-pulse" />
          )}

          {/* Media-type badge â€” the only overlay, small and purely informational */}
          {(type === 'video' || type === 'audio' || type === 'music') && (
            <div className="absolute top-2.5 left-2.5 h-6 w-6 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center">
              {type === 'video' ? <Play className="h-3 w-3 fill-current" /> : <Music className="h-3 w-3" />}
            </div>
          )}
        </div>

        {/* Footer â€” artist identity, title, and every action */}
        <div className="p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Link
              to={`/artist/${artistId}`}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-2 min-w-0 group/artist"
            >
              {artistAvatar ? (
                <img
                  src={artistAvatar}
                  onError={onImageError('avatar')}
                  alt={artist}
                  loading="lazy"
                  className="h-6 w-6 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                  {artist?.charAt(0)?.toUpperCase()}
                </div>
              )}
              <span className="text-xs font-semibold text-foreground truncate group-hover/artist:text-primary transition-colors">
                {artist}
              </span>
            </Link>
          </div>

          {/* Title and price share one baseline â€” the price never floats against
              the middle of the larger title. */}
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
              {title}
            </h3>
            {formattedPrice && (
              <span className="text-xs font-bold text-primary shrink-0 tabular-nums">
                {formattedPrice}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              onClick={handleLike}
              disabled={isLiking}
              aria-label={isLiked ? 'Unlike' : 'Like'}
              className={cn(
                "flex items-center gap-1.5 text-muted-foreground hover:text-red-500 transition-colors",
                isLiked && "text-red-500",
                animateLike && "scale-125"
              )}
            >
              <Heart className={cn("h-4 w-4 transition-transform", isLiked && "fill-current")} aria-hidden="true" />
              <span className="text-xs font-semibold">{currentLikes}</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                onClick={handleSave}
                disabled={isSaveLoading}
                aria-label={isSaved ? 'Remove from saved' : 'Save artwork'}
                className={cn(
                  // Real 40px box (desktop minimum); expanded pseudo hit areas
                  // would overlap the neighbouring button.
                  "h-10 w-10 inline-flex items-center justify-center rounded-md transition-colors",
                  isSaved ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                <Bookmark className={cn("h-4 w-4", isSaved && "fill-current")} aria-hidden="true" />
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.preventDefault()}>
                  <button aria-label="More options" className="h-10 w-10 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                    <MoreVertical className="h-4 w-4" aria-hidden="true" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[140px]" onClick={(e) => e.stopPropagation()}>
                  <DropdownMenuItem onClick={handleReportClick} className="text-destructive text-xs font-medium cursor-pointer">
                    <Flag className="w-3.5 h-3.5 mr-2" />
                    Report
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>

      <ReportDialog
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        contentType="artwork"
        contentId={id}
      />
    </>
  );
};

export default ArtworkDiscoveryCard;
