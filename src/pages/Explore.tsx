import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { usePublicArtworks } from '@/hooks/usePublicArtworks';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ArtworkDiscoveryCard from '@/components/artwork/ArtworkDiscoveryCard';
import TopFilters from '@/components/explore/TopFilters';
import RecentlyViewed from '@/components/explore/RecentlyViewed';
import GlassCard from '@/components/ui/glass-card';
import LogoLoader from '@/components/ui/LogoLoader';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArtworkSkeleton } from '@/components/artwork/ArtworkSkeleton';
import { track } from '@/lib/analytics';
import { EmptyState } from '@/components/shared';
import { ImageOff } from 'lucide-react';

const Explore = () => {
  const { artworks, loading, error, hasMore, loadMore, loadingMore, refetch } = usePublicArtworks();
  // Explore opens as a reel feed — that is what the nav entry promises now.
  // Grid and list are still one tap away in the toolbar.
  const [viewMode, setViewMode] = useState<'reel' | 'grid' | 'list'>('reel');
  // Filter toolbar is collapsed by default on every screen size.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filteredArtworks, setFilteredArtworks] = useState(artworks || []);
  const [currentCategory, setCurrentCategory] = useState<string>('all');
  const [activeSearchQuery, setActiveSearchQuery] = useState<string>('');
  // Whether anything other than the default view is narrowing the results.
  // Drives which "no results" state is shown (empty library vs. empty filter).
  const [filtersActive, setFiltersActive] = useState<boolean>(false);
  const [resetSignal, setResetSignal] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const clearFilters = useCallback(() => {
    navigate('/explore', { replace: true });
    setResetSignal((n) => n + 1);
  }, [navigate]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const SCROLL_KEY = 'explore_scroll_y';
  // Track previous filter state to detect what actually changed for analytics.
  const lastFiltersRef = useRef<{ search: string; category: string; sortBy: string; artworkType: string; priceRange: string; tags: string[] } | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTrackedQueryRef = useRef<string>('');

  // Restore scroll position only when returning via back button (popstate)
  useEffect(() => {
    const navType = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type;
    // Only restore when navigating back/forward, not on fresh visits or reloads
    if (navType === 'back_forward') {
      const saved = sessionStorage.getItem(SCROLL_KEY);
      if (saved) {
        const y = parseInt(saved, 10);
        const t = setTimeout(() => window.scrollTo({ top: y }), 80);
        return () => clearTimeout(t);
      }
    } else {
      // Clear stale scroll position on fresh navigation
      sessionStorage.removeItem(SCROLL_KEY);
    }
  }, []);

  // Save scroll position on scroll
  const handleScroll = useCallback(() => {
    sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const categoryMap: Record<string, string> = {
    musicians: 'Musicians',
    writers: 'Writers',
    rappers: 'Rappers',
    editors: 'Editors',
    scriptwriters: 'Scriptwriters',
    photographers: 'Photographers',
    illustrators: 'Illustrators',
    'voice-artists': 'Voice Artists',
    animators: 'Animators',
    designers: 'UI/UX Designers',
    singers: 'Singers',
    dancers: 'Dancers'
  };

  const initialCategory = (() => {
    const params = new URLSearchParams(location.search);
    const slug = params.get('category') || '';
    return categoryMap[slug] || 'all';
  })();

  const initialSearch = (() => {
    const params = new URLSearchParams(location.search);
    const slug = params.get('category') || '';
    return categoryMap[slug] || decodeURIComponent(slug || '');
  })();

  // `?tag=` deep links (e.g. from an artwork's tag chips). Comma-separated so
  // several tags can be combined in one link.
  const initialTags = (() => {
    const params = new URLSearchParams(location.search);
    return params.get('tag') || '';
  })();

  const toSlug = (name: string) =>
    encodeURIComponent(
      (name || '')
        .toLowerCase()
        .trim()
        .replace(/[\s_]+/g, '-')
        .replace(/[^a-z0-9\-]/g, '')
    );

  const handleFiltersChange = (filters: {
    search: string;
    category: string;
    artworkType: string;
    priceRange: string;
    tags: string[];
    sortBy: string;
    location: string;
    approvalStatus?: string;
    minLikes?: number;
    minViews?: number;
    hasAudio?: boolean;
    hasVideo?: boolean;
    forSaleOnly?: boolean;
  }) => {
    let filtered = [...(artworks || [])];
    setActiveSearchQuery(filters.search || '');
    setCurrentCategory(filters.category || 'all');
    setFiltersActive(
      Boolean(filters.search) ||
        (!!filters.category && filters.category !== 'all') ||
        (!!filters.artworkType && filters.artworkType !== 'all') ||
        (!!filters.priceRange && filters.priceRange !== 'all') ||
        (filters.tags?.length ?? 0) > 0 ||
        Boolean(filters.location)
    );
    if (filters.category && filters.category !== 'all') {
      const slug = toSlug(filters.category);
      const params = new URLSearchParams(location.search);
      params.set('category', slug);
      navigate(`/explore?${params.toString()}`, { replace: false });
    } else {
      const params = new URLSearchParams(location.search);
      params.delete('category');
      const query = params.toString();
      navigate(query ? `/explore?${query}` : '/explore', { replace: false });
    }


    // Search filter - prioritize artist name matches
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      filtered = filtered.filter(artwork => {
        const artistName = artwork.artist?.toLowerCase() || '';
        const title = artwork.title.toLowerCase();
        const category = artwork.category?.toLowerCase() || '';
        
        // Prioritize artist name matches
        return artistName.includes(searchTerm) || 
               title.includes(searchTerm) || 
               category.includes(searchTerm);
      });
    }

    // Category filter (artist category)
    if (filters.category && filters.category !== 'all') {
      filtered = filtered.filter(artwork => (artwork.category || '').toLowerCase() === (filters.category || '').toLowerCase());
    }

    // Artwork type filter
    if (filters.artworkType && filters.artworkType !== 'all') {
      filtered = filtered.filter(artwork => artwork.type === filters.artworkType);
    }

    // Price range filter
    if (filters.priceRange !== 'all') {
      filtered = filtered.filter(artwork => {
        if (!artwork.price && filters.priceRange === 'free') return true;
        if (!artwork.price) return filters.priceRange === 'all';
        
        switch (filters.priceRange) {
          case 'free':
            return artwork.price === 0;
          case '0-50':
            return artwork.price > 0 && artwork.price <= 50;
          case '50-100':
            return artwork.price > 50 && artwork.price <= 100;
          case '100-500':
            return artwork.price > 100 && artwork.price <= 500;
          case '500+':
            return artwork.price > 500;
          default:
            return true;
        }
      });
    }

    // Tags filter
    if (filters.tags.length > 0) {
      filtered = filtered.filter(artwork =>
        filters.tags.some(tag =>
          artwork.tags && artwork.tags.some(artworkTag =>
            artworkTag.toLowerCase().includes(tag.toLowerCase())
          )
        )
      );
    }

    // Location filter
    if (filters.location) {
      const searchLoc = filters.location.toLowerCase();
      filtered = filtered.filter(artwork => 
        artwork.artistLocation?.toLowerCase().includes(searchLoc)
      );
    }

    // Approval Status filter (NEW)
    if (filters.approvalStatus && filters.approvalStatus !== "all") {
      filtered = filtered.filter(
        artwork =>
          (artwork.approval_status || "").toLowerCase() === filters.approvalStatus
      );
    }

    // Minimum Likes filter (NEW)
    if (typeof filters.minLikes === "number" && filters.minLikes > 0) {
      filtered = filtered.filter(artwork => (artwork.likes || 0) >= filters.minLikes);
    }

    // Minimum Views filter (NEW)
    if (typeof filters.minViews === "number" && filters.minViews > 0) {
      filtered = filtered.filter(artwork => (artwork.views || 0) >= filters.minViews);
    }

    // Has Audio filter (NEW)
    if (filters.hasAudio) {
      filtered = filtered.filter(artwork => !!artwork.audioUrl);
    }

    // Has Video filter (NEW)
    if (filters.hasVideo) {
      filtered = filtered.filter(artwork => !!artwork.videoUrl);
    }

    // For Sale Only filter (NEW)
    if (filters.forSaleOnly) {
      filtered = filtered.filter(artwork => artwork.is_for_sale === true);
    }

    // Sort filter
    switch (filters.sortBy) {
      case 'artist_name':
        filtered.sort((a, b) => {
          const nameA = a.artist || '';
          const nameB = b.artist || '';
          return nameA.localeCompare(nameB);
        });
        break;
      case 'most_viewed':
        filtered.sort((a, b) => b.views - a.views);
        break;
      case 'most_liked':
        filtered.sort((a, b) => b.likes - a.likes);
        break;
      case 'top_rated':
        filtered.sort((a, b) => (b.views + b.likes) - (a.views + a.likes));
        break;
      case 'price_low':
        filtered.sort((a, b) => (a.price || 0) - (b.price || 0));
        break;
      case 'price_high':
        filtered.sort((a, b) => (b.price || 0) - (a.price || 0));
        break;
      case 'most_recent':
      default:
        // Keep original order for mock data
        break;
    }

    setFilteredArtworks(filtered);

    // ----- Analytics: search / filter / sort -----
    const prev = lastFiltersRef.current;
    const snapshot = {
      search: filters.search || '',
      category: filters.category,
      sortBy: filters.sortBy,
      artworkType: filters.artworkType,
      priceRange: filters.priceRange,
      tags: filters.tags,
    };

    // Debounced search_submitted / zero_results — only fire after user pauses typing.
    if (snapshot.search !== (prev?.search ?? '')) {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      const query = snapshot.search;
      const resultCount = filtered.length;
      searchDebounceRef.current = setTimeout(() => {
        if (!query || query === lastTrackedQueryRef.current) return;
        lastTrackedQueryRef.current = query;
        const started = performance.now();
        track('search_submitted', {
          query,
          result_count: resultCount,
          search_type: 'artwork',
          latency_ms: Math.round(performance.now() - started),
          surface: 'explore',
        });
        if (resultCount === 0) {
          track('zero_results', {
            query,
            filters: {
              category: snapshot.category,
              artworkType: snapshot.artworkType,
              priceRange: snapshot.priceRange,
              tags: snapshot.tags,
            },
            search_type: 'artwork',
          });
        }
        track('search_results_loaded', {
          query,
          result_count: resultCount,
          search_type: 'artwork',
        });
      }, 500);
    }

    if (prev && prev.sortBy !== snapshot.sortBy) {
      track('sort_changed', {
        sort_by: snapshot.sortBy,
        previous_sort: prev.sortBy,
        surface: 'explore',
      });
    }
    if (prev) {
      const filterDiffs: Array<[string, unknown]> = [];
      if (prev.category !== snapshot.category) filterDiffs.push(['category', snapshot.category]);
      if (prev.artworkType !== snapshot.artworkType) filterDiffs.push(['artwork_type', snapshot.artworkType]);
      if (prev.priceRange !== snapshot.priceRange) filterDiffs.push(['price_range', snapshot.priceRange]);
      if (prev.tags.join(',') !== snapshot.tags.join(',')) filterDiffs.push(['tags', snapshot.tags]);
      filterDiffs.forEach(([filter_type, filter_value]) => {
        track('filter_applied', { filter_type, filter_value, surface: 'explore' });
      });
    }
    lastFiltersRef.current = snapshot;
  };

  useEffect(() => {
    if (artworks) {
      setFilteredArtworks(artworks);
    }
  }, [artworks]);

  /* 
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <div className="flex-1 flex items-center justify-center pt-20 sm:pt-24">
          <LogoLoader text="Discovering artworks…" />
        </div>
      </div>
    );
  }
  */

  if (error) {
    console.error('Explore error:', error);
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-4">
          <GlassCard className="p-8 max-w-md w-full text-center space-y-6">
            <div className="text-4xl text-yellow-500"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10 mx-auto"><path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd"/></svg></div>
            <h3 className="text-xl font-semibold tracking-tight">Artwork is unavailable right now</h3>
            <p className="text-muted-foreground">
              Please try again shortly. If the issue continues, our gallery service needs attention.
            </p>
            <Button
              onClick={() => refetch()}
              className="w-full sm:w-auto rounded-2xl h-11 font-medium"
            >
              Try again
            </Button>
          </GlassCard>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background selection:bg-primary/20" ref={scrollRef}>
      <Navbar />
      
      {/* Explore is a browsing surface, not a landing page. The marketing
          headline and tagline that used to sit here pushed the actual work
          below the fold and said nothing a visitor who clicked "Explore"
          didn't already know. The feed starts straight after the navbar; the
          page title now lives only in the document head and for screen
          readers. */}
      <h1 className="sr-only">Explore artwork</h1>
      <div className="pt-[calc(4rem+var(--safe-top))] sm:pt-[calc(5rem+var(--safe-top))]" />

      {/* Recently Viewed — only outside the reel, where it would break the
          one-artwork-per-screen rhythm. */}
      {viewMode !== 'reel' && (
        <div className="relative z-10 mb-4">
          <RecentlyViewed />
        </div>
      )}

      {/* Filters & Content */}
      <div className="relative pb-24">
        {/* The filter toolbar is collapsed behind a single control on every
            screen size, desktop included. It was taking the top of the page
            — search box, three selects, filter and clear buttons, a count —
            before a visitor had seen a single artwork. Filtering is the
            occasional action here; browsing is the frequent one, so the
            toolbar is opened on demand and animates in over the feed. */}
        {/* The bar is a glass surface in its own right, not a transparent
            strip. Without it the count rendered as muted-foreground text
            directly on whatever artwork happened to scroll under it — on a
            dark photograph it was unreadable, and the button looked like it
            was floating loose over the feed rather than sitting on a
            toolbar. Full-bleed so the blur covers the whole band. */}
        <div className="liquid-glass sticky top-[calc(4rem+var(--safe-top))] z-40 mb-2 flex items-center justify-end gap-2 px-3 py-2 sm:top-[calc(5rem+var(--safe-top))] sm:px-6">
          <span className="mr-auto text-footnote tabular-nums text-muted-foreground">
            {filteredArtworks?.length || 0} artworks
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-controls="explore-filters"
            aria-label={filtersOpen ? 'Hide filters' : 'Show filters'}
            className={cn(
              "liquid-glass h-11 w-11 rounded-full transition-[transform,background-color,color] duration-200 ease-apple",
              filtersOpen && "text-primary"
            )}
          >
            <SlidersHorizontal
              className={cn(
                "h-5 w-5 transition-transform duration-300 ease-apple",
                filtersOpen && "rotate-90"
              )}
              aria-hidden="true"
            />
          </Button>
        </div>

        {/* grid-template-rows 0fr -> 1fr animates a panel of unknown height
            without measuring it in JS. */}
        <div
          id="explore-filters"
          className={cn(
            "grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-apple",
            filtersOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="min-h-0">
            <div className="liquid-glass relative z-30 mx-3 mb-3 rounded-2xl sm:mx-6">
              <TopFilters
                onFiltersChange={handleFiltersChange}
                onViewModeChange={setViewMode}
                viewMode={viewMode}
                resultsCount={filteredArtworks?.length || 0}
                initialCategory={initialCategory}
                initialSearch={initialSearch}
                initialTags={initialTags}
                resetSignal={resetSignal}
              />
            </div>
          </div>
        </div>

        {/* The feed is wider than the page container and its gutters are
            hairlines, so the grid reads as one sheet of work rather than a
            row of separate cards. */}
        <main className={cn("relative z-0 mt-2", viewMode === 'grid' ? "mx-auto max-w-[1600px] px-0.5 sm:px-2" : "container-responsive mx-auto")}>
          {(filteredArtworks && filteredArtworks.length > 0) || loading ? (
            viewMode === 'reel' ? (
              /*
               * Post feed. Deliberately NOT a scroll container: the page
               * itself scrolls, so the browser's own scrolling, the back
               * button's scroll restoration and the keyboard all behave
               * normally. A nested scroller here trapped the wheel and gave
               * the page two scrollbars.
               */
              <div className="mx-auto w-full max-w-[680px] space-y-6" aria-label="Artwork feed">
                {loading
                  ? [...Array(3)].map((_, i) => (
                      <div key={i} className="aspect-square w-full animate-pulse rounded-2xl bg-muted" />
                    ))
                  : filteredArtworks.map((artwork, idx) => (
                      <ArtworkDiscoveryCard
                        key={artwork.id}
                        {...artwork}
                        position={idx}
                        searchQuery={activeSearchQuery || undefined}
                        surface="explore"
                        layout="reel"
                      />
                    ))}
                {hasMore && !loading && (
                  <div className="flex h-40 items-center justify-center">
                    <Button onClick={loadMore} loading={loadingMore} className="rounded-2xl px-10 font-medium">
                      {loadingMore ? 'Loading more…' : 'Load more'}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
            <div className="space-y-12">
              <div className={cn(
                viewMode === 'grid'
                  ? 'grid grid-cols-3 gap-0.5 sm:gap-1 lg:grid-cols-4 sm:rounded-xl sm:overflow-hidden'
                  : 'flex flex-col gap-4 sm:gap-6 max-w-2xl mx-auto'
              )}>
                {loading ? (
                  [...Array(12)].map((_, idx) => (
                    viewMode === 'grid'
                      ? <div key={`skeleton-${idx}`} className="aspect-square w-full animate-pulse bg-muted" />
                      : <ArtworkSkeleton key={`skeleton-${idx}`} />
                  ))
                ) : (
                  filteredArtworks.map((artwork, idx) => (
                    <ArtworkDiscoveryCard
                      key={artwork.id}
                      {...artwork}
                      position={idx}
                      searchQuery={activeSearchQuery || undefined}
                      surface="explore"
                      layout={viewMode === 'grid' ? 'feed' : 'card'}
                    />
                  ))
                )}
              </div>

              {hasMore && (
                <div className="flex flex-col items-center justify-center py-12 border-t border-border/10">
                  <Button
                    onClick={loadMore}
                    loading={loadingMore}
                    className="rounded-2xl px-10 h-11 font-medium bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    {loadingMore ? 'Loading more…' : 'Load more artworks'}
                  </Button>
                </div>
              )}
            </div>
            )
          ) : (
            // Two causes, two states: a search or filter that found nothing
            // offers "Clear filters" and names the search; an empty library
            // offers the first thing to do instead.
            filtersActive ? (
              <EmptyState
                icon={ImageOff}
                size="lg"
                title={
                  activeSearchQuery
                    ? `No artworks match “${activeSearchQuery}”`
                    : 'No artworks match these filters'
                }
                description={
                  activeSearchQuery
                    ? 'Check the spelling, or clear the filters to see every artwork again.'
                    : 'Nothing matches this combination. Clear the filters to see every artwork again.'
                }
                action={
                  <Button
                    onClick={clearFilters}
                    className="rounded-2xl px-8 h-11 font-medium"
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={ImageOff}
                size="lg"
                title="No artworks yet"
                description="New work lands here as soon as artists publish it. Meet the artists in the meantime."
                action={
                  <Button
                    onClick={() => navigate('/explore-artists')}
                    className="rounded-2xl px-8 h-11 font-medium"
                  >
                    Browse artists
                  </Button>
                }
              />
            )
          )}
        </main>
      </div>

      <Footer />
    </div>
  );
};

export default Explore;
