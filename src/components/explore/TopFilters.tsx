
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import GlassCard from '@/components/ui/glass-card';
import { Search, Filter, Grid, List, SlidersHorizontal, X, Clapperboard } from 'lucide-react';
import { useCurrencyFormat } from '@/hooks/useCurrencyFormat';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface FilterState {
  search: string;
  category: string;
  artworkType: string;
  sortBy: string;
}

interface TopFiltersProps {
  onFiltersChange: (filters: FilterState & { tags: string[]; location: string; priceRange: string }) => void;
  onViewModeChange: (mode: 'reel' | 'grid' | 'list') => void;
  viewMode: 'reel' | 'grid' | 'list';
  resultsCount: number;
  initialCategory?: string;
  initialSearch?: string;
  /** Comma-separated tags, e.g. seeded from an `?tag=` deep link. */
  initialTags?: string;
  /** Bumped by the parent (e.g. from the "Clear filters" empty state) to clear
   *  every control here, so the chips and selects match the results. */
  resetSignal?: number;
}

const TopFilters = ({ onFiltersChange, onViewModeChange, viewMode, resultsCount, initialCategory, initialSearch, initialTags, resetSignal }: TopFiltersProps) => {
  const { format, userCurrencySymbol } = useCurrencyFormat();
  
  const [filters, setFilters] = useState<FilterState>({
    search: initialSearch || '',
    category: initialCategory || 'all',
    artworkType: 'all',
    sortBy: 'most_recent'
  });

  const [advancedFilters, setAdvancedFilters] = useState({
    tags: initialTags || '',
    location: ''
  });

  // Open the advanced panel when arriving on a tag deep link, so the active
  // tag filter is visible rather than silently applied.
  const [showAdvanced, setShowAdvanced] = useState(!!initialTags);

  const categories = [
    "Digital Art", "Music", "Hip-Hop", "Abstract Art", "Landscape", 
    "Portrait", "Music Video", "Contemporary", "Traditional", "Photography",
    "Musicians", "Writers", "Rappers", "Editors", "Scriptwriters", 
    "Photographers", "Illustrators", "Voice Artists", "Animators", 
    "UI/UX Designers", "Singers", "Dancers"
  ];

  const activeFiltersCount = [
    filters.category !== 'all',
    filters.artworkType !== 'all',
    filters.sortBy !== 'most_recent',
    advancedFilters.tags.length > 0,
    advancedFilters.location.length > 0
  ].filter(Boolean).length;

  const handleFilterChange = (key: keyof FilterState, value: string) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFiltersChange({ 
      ...newFilters, 
      tags: advancedFilters.tags.split(',').map(t => t.trim()).filter(Boolean), 
      location: advancedFilters.location,
      priceRange: 'all'
    });
  };

  const handleAdvancedFilterChange = (key: 'tags' | 'location', value: string) => {
    const newAdvanced = { ...advancedFilters, [key]: value };
    setAdvancedFilters(newAdvanced);
    onFiltersChange({ 
      ...filters, 
      tags: newAdvanced.tags.split(',').map(t => t.trim()).filter(Boolean), 
      location: newAdvanced.location,
      priceRange: 'all'
    });
  };

  useEffect(() => {
    onFiltersChange({ 
      ...filters, 
      tags: advancedFilters.tags.split(',').map(t => t.trim()).filter(Boolean), 
      location: advancedFilters.location,
      priceRange: 'all'
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setFilters(prev => ({
      ...prev,
      search: initialSearch || '',
      category: initialCategory || prev.category
    }));
    // A tag deep link replaces whatever was typed in the tags box; when no
    // tag is in the URL, keep the user's current entry.
    const nextTags = initialTags !== undefined ? initialTags : advancedFilters.tags;
    if (initialTags !== undefined && initialTags !== advancedFilters.tags) {
      setAdvancedFilters(prev => ({ ...prev, tags: initialTags }));
      if (initialTags) setShowAdvanced(true);
    }
    onFiltersChange({
      search: initialSearch || '',
      category: initialCategory || 'all',
      artworkType: filters.artworkType,
      sortBy: filters.sortBy,
      tags: nextTags.split(',').map(t => t.trim()).filter(Boolean),
      location: advancedFilters.location,
      priceRange: 'all'
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSearch, initialCategory, initialTags]);

  const resetFilters = () => {
    const resetF = {
      search: '',
      category: 'all',
      artworkType: 'all',
      sortBy: 'most_recent'
    };
    const resetA = {
      tags: '',
      location: ''
    };
    setFilters(resetF);
    setAdvancedFilters(resetA);
    onFiltersChange({ ...resetF, tags: [], location: '', priceRange: 'all' });
  };

  useEffect(() => {
    if (resetSignal === undefined || resetSignal === 0) return;
    resetFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  return (
    <div className="bg-background border-b border-border/40 transition-all duration-300">
      <div className="container mx-auto px-4 py-1.5 sm:py-3">
        {/* Main Filter Row */}
        <div className="flex flex-col lg:flex-row gap-2.5 sm:gap-4 items-stretch lg:items-center">
          {/* Results Count (visible on desktop in row) */}
          <div className="hidden xl:block shrink-0 pr-2">
            <p className="text-xs font-medium text-muted-foreground bg-muted/30 px-4 py-2 rounded-full whitespace-nowrap tabular-nums">
              {resultsCount} artwork{resultsCount !== 1 ? 's' : ''}
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative flex-1 lg:max-w-[240px]">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground/60 w-3.5 h-3.5" />
            <Input
              placeholder="Search artworks…"
              aria-label="Search artworks"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="pl-9 h-10 sm:h-11 bg-white/50 dark:bg-card/50 border-border/20 rounded-xl focus-visible:ring-primary/20 text-xs sm:text-sm"
            />
          </div>

          {/* Quick Filters - Responsive Grid on mobile, flex on desktop */}
          <div className="grid grid-cols-2 xs:grid-cols-3 lg:flex gap-2 items-center flex-1">
            <Select value={filters.category} onValueChange={(value) => handleFilterChange('category', value)}>
              <SelectTrigger className="w-full lg:w-[160px] bg-white/50 dark:bg-card/50 border-border/20 rounded-xl h-10 sm:h-11 text-xs sm:text-sm font-medium">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent className="bg-white/95 dark:bg-card/95 backdrop-blur-md border-border/30 rounded-2xl max-h-[300px]">
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filters.artworkType} onValueChange={(value) => handleFilterChange('artworkType', value)}>
              <SelectTrigger className="w-full lg:w-[140px] bg-white/50 dark:bg-card/50 border-border/20 rounded-xl h-10 sm:h-11 text-xs sm:text-sm font-medium">
                <SelectValue placeholder="Media" />
              </SelectTrigger>
              <SelectContent className="bg-white/95 dark:bg-card/95 backdrop-blur-md border-border/30 rounded-xl">
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="image">Images</SelectItem>
                <SelectItem value="video">Videos</SelectItem>
                <SelectItem value="audio">Audio</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.sortBy} onValueChange={(value) => handleFilterChange('sortBy', value)}>
              <SelectTrigger className="w-full lg:w-[160px] bg-white/50 dark:bg-card/50 border-border/20 rounded-xl h-10 sm:h-11 text-xs sm:text-sm font-medium">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent className="bg-white/95 dark:bg-card/95 backdrop-blur-md border-border/30 rounded-xl">
                <SelectItem value="most_recent">Most recent</SelectItem>
                <SelectItem value="most_liked">Most liked</SelectItem>
                <SelectItem value="most_viewed">Most viewed</SelectItem>
                <SelectItem value="price_low">Price: low to high</SelectItem>
                <SelectItem value="price_high">Price: high to low</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2 justify-between lg:justify-start">
            <div className="flex items-center gap-2 flex-1 lg:flex-none">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className={cn(
                  "h-10 px-5 flex-1 xs:flex-none rounded-xl transition-all relative overflow-hidden group active:scale-95 border border-border/10",
                  showAdvanced 
                    ? "bg-primary text-primary-foreground shadow-md" 
                    : "bg-white/40 dark:bg-card/40 hover:bg-primary/5 hover:text-primary"
                )}
              >
                <SlidersHorizontal className={cn("w-3.5 h-3.5 mr-2 transition-transform duration-300", showAdvanced && "rotate-180")} />
                <span className="font-semibold text-xs">Filters</span>
                {activeFiltersCount > 0 && (
                  <Badge 
                    variant="secondary" 
                    className="ml-1.5 bg-primary/20 text-primary border-none h-4 min-w-4 flex items-center justify-center p-0 text-caption2"
                  >
                    {activeFiltersCount}
                  </Badge>
                )}
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="h-10 px-5 rounded-xl bg-white/40 dark:bg-card/40 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-[transform,background-color,border-color,color,fill,stroke] active:scale-95 border border-border/10"
                title="Clear filters"
                aria-label="Clear filters"
              >
                <X className="w-3.5 h-3.5 xs:mr-1.5" aria-hidden="true" />
                <span className="hidden xs:inline font-semibold text-xs">Clear</span>
              </Button>
            </div>

            <div className="flex items-center justify-center bg-muted/40 rounded-xl p-1 border border-border/5 self-end xs:self-auto">
              <Button
                variant={viewMode === 'reel' ? 'default' : 'ghost'}
                size="icon"
                onClick={() => onViewModeChange('reel')}
                aria-label="Reel view"
                aria-pressed={viewMode === 'reel'}
                className={cn(
                  "h-10 w-10 rounded-lg transition-[transform,background-color,color] duration-300",
                  viewMode === 'reel' ? "bg-white dark:bg-background text-primary" : "hover:bg-primary/5"
                )}
              >
                <Clapperboard className="h-5 w-5" aria-hidden="true" />
              </Button>
              <Button
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="icon"
                onClick={() => onViewModeChange('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  // Real 40px box rather than a pseudo-element: the two sit
                  // edge to edge, so expanded hit areas would overlap.
                  "h-10 w-10 rounded-lg transition-all duration-300",
                  viewMode === 'grid' ? "bg-white dark:bg-background text-primary" : "hover:bg-primary/5"
                )}
              >
                <Grid className="h-5 w-5" aria-hidden="true" />
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="icon"
                onClick={() => onViewModeChange('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                className={cn(
                  "h-10 w-10 rounded-lg transition-all duration-300",
                  viewMode === 'list' ? "bg-white dark:bg-background text-primary" : "hover:bg-primary/5"
                )}
              >
                <List className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>

        {/* Desktop results count removed from bottom as it's now in the main row */}
        <div className="mt-2 flex xl:hidden flex-wrap items-center gap-2">
          <p className="text-xs font-medium text-muted-foreground bg-muted/30 px-3 py-1.5 rounded-full tabular-nums">
            {resultsCount} artwork{resultsCount !== 1 ? 's' : ''}
          </p>
          
          <div className="flex flex-wrap gap-1.5">
            {filters.category !== 'all' && (
              <Badge variant="secondary" className="pl-3 pr-1 py-1 rounded-full bg-primary/5 text-primary border-primary/10 hover:bg-primary/10 transition-colors text-[10px]">
                {filters.category}
                <Button variant="ghost" size="icon" aria-label={`Remove ${filters.category} category filter`} className="h-4 w-4 ml-1 hover:bg-transparent" onClick={() => handleFilterChange('category', 'all')}>
                  <X className="h-3 w-3" aria-hidden="true" />
                </Button>
              </Badge>
            )}
            {filters.artworkType !== 'all' && (
              <Badge variant="secondary" className="pl-3 pr-1 py-1 rounded-full bg-primary/5 text-primary border-primary/10 hover:bg-primary/10 transition-colors text-[10px]">
                {filters.artworkType}
                <Button variant="ghost" size="icon" aria-label={`Remove ${filters.artworkType} type filter`} className="h-4 w-4 ml-1 hover:bg-transparent" onClick={() => handleFilterChange('artworkType', 'all')}>
                  <X className="h-3 w-3" aria-hidden="true" />
                </Button>
              </Badge>
            )}
          </div>
        </div>

        {/* Advanced Filters (Collapsible) */}
        {showAdvanced && (
          <div className="mt-4 animate-in fade-in slide-in-from-top-2 duration-300">
            <GlassCard className="p-5 border-primary/10 bg-white/40 dark:bg-card/40 backdrop-blur-2xl shadow-token-md rounded-3xl">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-muted-foreground ml-1">Search by tags</label>
                  <div className="relative group">
                    <Input
                      placeholder="e.g. abstract, blue, digital"
                      value={advancedFilters.tags}
                      onChange={(e) => handleAdvancedFilterChange('tags', e.target.value)}
                      className="bg-white/60 dark:bg-background/60 border-border/20 rounded-2xl pl-4 h-11 focus-visible:ring-primary/20 transition-[box-shadow,background-color,border-color,color,fill,stroke] group-hover:border-primary/30"
                    />
                  </div>
                  <p className="text-caption2 text-muted-foreground/70 ml-1">Separate tags with commas</p>
                </div>

                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-muted-foreground ml-1">Artist location</label>
                  <Input 
                    placeholder="e.g. New York, London" 
                    value={advancedFilters.location}
                    onChange={(e) => handleAdvancedFilterChange('location', e.target.value)}
                    className="bg-white/60 dark:bg-background/60 border-border/20 rounded-2xl h-11 focus-visible:ring-primary/20 transition-[box-shadow,background-color,border-color,color,fill,stroke] hover:border-primary/30"
                  />
                </div>

                <div className="space-y-2.5 flex flex-col justify-end">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={resetFilters}
                    className="w-full bg-white/40 dark:bg-background/40 border-border/20 rounded-2xl h-11 text-sm font-semibold hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-[transform,background-color,border-color,color,fill,stroke] active:scale-[0.98]"
                  >
                    Clear all filters
                  </Button>
                </div>
              </div>
            </GlassCard>
          </div>
        )}
      </div>
    </div>
  );
};

export default TopFilters;
