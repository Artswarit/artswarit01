import React, { useState, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { useArtworks } from '@/hooks/useArtworks';
import { useAuth } from '@/contexts/AuthContext';
import { useArtistPlan } from '@/hooks/useArtistPlan';
import { useFeatureGating } from '@/hooks/useFeatureGating';
import { useRealAnalytics } from '@/hooks/useRealAnalytics';
import { broadcastRefresh } from '@/lib/realtime-sync';
import { Grid3X3, List, Plus, BarChart3, ImagePlus, FolderOpen, Pin, Lock, Crown } from 'lucide-react';
import ArtworkUploadForm from './artwork/ArtworkUploadForm';
import ArtworkEditModal from './artwork/ArtworkEditModal';
import ArtworkSearchFilters from './artwork/ArtworkSearchFilters';
import ArtworkBulkActions from './artwork/ArtworkBulkActions';
import ArtworkAnalytics from './artwork/ArtworkAnalytics';
import AdvancedAnalytics from './artist/AdvancedAnalytics';
import ArtworkManagementCard from './artwork/ArtworkManagementCard';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Link } from 'react-router-dom';
import LogoLoader from '@/components/ui/LogoLoader';

const ArtworkManagement = () => {
  const { user } = useAuth();
  const { artworks, loading, error: fetchError, fetchArtworks } = useArtworks();
  const { toast } = useToast();
  const { isProArtist, portfolioLimit, loading: gatingLoading, refresh: refreshGating } = useFeatureGating(user?.id);
  const { analytics, loading: analyticsLoading } = useRealAnalytics();
  
  const [selectedArtworks, setSelectedArtworks] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [editingArtwork, setEditingArtwork] = useState<any>(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Bumped to remount ArtworkSearchFilters, which owns its own control state —
  // without this the "Clear filters" empty-state button would clear the results
  // but leave the toolbar still showing the old search text and selects.
  const [filtersKey, setFiltersKey] = useState(0);
  const [filters, setFilters] = useState({
    search: '',
    category: 'all',
    status: 'all',
    type: 'all',
    tags: [] as string[],
    sortBy: 'newest',
  });

  // Handle upload button click with premium gating
  const handleUploadClick = () => {
    if (!isProArtist && artworks.length >= portfolioLimit) {
      setShowUpgradePrompt(true);
    } else {
      setShowUploadForm(true);
    }
  };

  // Toggle analytics panel. For non-Pro users the panel renders in a
  // locked (blurred) state via LockedFeature so they can preview the data.
  const analyticsRef = React.useRef<HTMLDivElement | null>(null);
  const handleAnalyticsClick = () => {
    setShowAnalytics((v) => {
      const next = !v;
      if (next) {
        // Scroll the panel into view so the upgrade CTA is visible immediately.
        requestAnimationFrame(() => {
          analyticsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
      return next;
    });
  };

  const filteredArtworks = useMemo(() => {
    let filtered = [...artworks];

    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      filtered = filtered.filter(
        (artwork) =>
          (artwork.title?.toLowerCase().includes(searchTerm)) ||
          (artwork.description?.toLowerCase().includes(searchTerm)) ||
          (artwork.tags?.some((tag: string) => tag.toLowerCase().includes(searchTerm)))
      );
    }

    if (filters.category !== 'all') {
      filtered = filtered.filter((artwork) => artwork.category === filters.category);
    }

    if (filters.status !== 'all') {
      filtered = filtered.filter((artwork) => artwork.status === filters.status);
    }

    if (filters.type !== 'all') {
      filtered = filtered.filter((artwork) => artwork.media_type === filters.type);
    }

    if (filters.tags.length > 0) {
      filtered = filtered.filter((artwork) =>
        artwork.tags?.some((tag: string) => filters.tags.includes(tag))
      );
    }

    // Apply sorting based on filter
    switch (filters.sortBy) {
      case 'oldest':
        filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        break;
      case 'most_liked':
        filtered.sort((a, b) => (b.metadata?.likes_count || 0) - (a.metadata?.likes_count || 0));
        break;
      case 'most_viewed':
        filtered.sort((a, b) => (b.metadata?.views_count || 0) - (a.metadata?.views_count || 0));
        break;
      case 'price_high':
        filtered.sort((a, b) => (b.price || 0) - (a.price || 0));
        break;
      case 'price_low':
        filtered.sort((a, b) => (a.price || 0) - (b.price || 0));
        break;
      default:
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
    }

    // Always sort pinned artworks first
    filtered.sort((a, b) => {
      const aPinned = a.metadata?.is_pinned || false;
      const bPinned = b.metadata?.is_pinned || false;
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      return 0;
    });

    return filtered;
  }, [artworks, filters]);

  // Count pinned artworks
  const pinnedCount = useMemo(() => {
    return artworks.filter((artwork) => artwork.metadata?.is_pinned).length;
  }, [artworks]);

  const handleSelectArtwork = (artworkId: string, checked: boolean) => {
    if (checked) {
      setSelectedArtworks([...selectedArtworks, artworkId]);
    } else {
      setSelectedArtworks(selectedArtworks.filter((id) => id !== artworkId));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedArtworks(filteredArtworks.map((artwork) => artwork.id));
    } else {
      setSelectedArtworks([]);
    }
  };

  const handleBulkAction = async (action: string, options?: any) => {
    if (selectedArtworks.length === 0) return;
    if (bulkLoading) return;
    setBulkLoading(true);
    try {
      switch (action) {
        case 'delete': {
          // Parallel delete — previously this was a serial for-loop (N×RTT)
          await Promise.all(
            selectedArtworks.map(artworkId =>
              supabase.functions.invoke('delete-artwork-and-media', { body: { artworkId } })
                .then(({ error }) => { if (error) throw error; })
            )
          );
          toast({
            title: 'Artworks deleted',
            description: `${selectedArtworks.length} artwork(s) have been deleted.`,
          });
          setSelectedArtworks([]);
          broadcastRefresh('artworks');
          fetchArtworks();
          break;
        }
        case 'changeStatus': {
          const { error } = await supabase
            .from('artworks')
            .update({ status: options.status })
            .in('id', selectedArtworks);
          if (error) throw error;
          toast({
            title: 'Status updated',
            description: `${selectedArtworks.length} artwork(s) status changed to ${options.status}.`,
          });
          broadcastRefresh('artworks');
          fetchArtworks();
          break;
        }
        case 'archive': {
          const { error } = await supabase
            .from('artworks')
            .update({ status: 'archived' })
            .in('id', selectedArtworks);
          if (error) throw error;
          toast({
            title: 'Artworks archived',
            description: `${selectedArtworks.length} artwork(s) have been archived.`,
          });
          setSelectedArtworks([]);
          broadcastRefresh('artworks');
          fetchArtworks();
          break;
        }
        case 'export': {
          const exportData = artworks.filter(a => selectedArtworks.includes(a.id));
          const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `artworks-export-${new Date().toISOString().split('T')[0]}.json`;
          a.click();
          URL.revokeObjectURL(url);
          toast({
            title: 'Export complete',
            description: `${selectedArtworks.length} artwork(s) exported.`,
          });
          break;
        }
      }
    } catch (err: any) {
      const detail = err?.message?.includes('not found') ? 'One or more artworks were not found.'
        : err?.message?.includes('unauthorized') || err?.status === 401 ? 'Permission denied. You can only edit your own artworks.'
        : err?.message || 'Bulk action failed';
      toast({ title: 'Error', description: detail, variant: 'destructive' });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleArtworkUpdate = (updatedArtwork: any) => {
    broadcastRefresh('artworks');
    fetchArtworks(); // Refresh the list
    toast({
      title: 'Artwork updated',
      description: 'Your artwork has been updated successfully.',
    });
  };

  const handleDeleteArtwork = async (artworkId: string) => {
    if (deletingId) return; // Prevent double-delete
    setDeletingId(artworkId);
    try {
      const { data, error } = await supabase.functions.invoke('delete-artwork-and-media', {
        body: { artworkId }
      });

      if (error) throw error;

      toast({
        title: 'Artwork deleted',
        description: 'Your artwork has been deleted successfully.',
      });
      broadcastRefresh('artworks');
      fetchArtworks();
      refreshGating();
    } catch (err: any) {
      const detail = err?.message?.includes('not found') ? 'Artwork not found or already deleted.'
        : err?.message?.includes('unauthorized') ? 'Permission denied. You can only delete your own artworks.'
        : err?.message || 'Failed to delete artwork.';
      toast({ title: 'Error', description: detail, variant: 'destructive' });
    } finally {
      setDeletingId(null);
    }
  };


  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LogoLoader text="Loading your artworks…" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center space-y-4 max-w-md mx-auto px-4">
          <div className="bg-destructive/10 text-destructive p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
            <span className="text-2xl font-bold">!</span>
          </div>
          <h2 className="text-xl font-semibold">Couldn't load your artworks</h2>
          <p className="text-muted-foreground">{fetchError}</p>
          <Button onClick={() => fetchArtworks()}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-10 py-2 sm:py-6">
      {/* Action row. The "My Works" title and description live on the parent
          WorksTab so the two don't render the same heading twice. */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-end animate-in fade-in slide-in-from-top-4 duration-500">
        <div className="flex items-center gap-3 sm:gap-4">
          <Button
            variant={showAnalytics ? 'secondary' : 'outline'}
            size="sm"
            onClick={handleAnalyticsClick}
            className={cn(
              "flex-1 sm:flex-none gap-2 h-10 sm:h-12 px-4 sm:px-6 rounded-2xl font-bold shadow-sm transition-all hover:shadow-md border-border/40",
              showAnalytics && "bg-primary/10 text-primary border-primary/20"
            )}
          >
            {isProArtist ? (
              <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
            ) : (
              <Lock className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground/60" />
            )}
            <span className="text-xs sm:text-sm">Analytics</span>
            {!isProArtist && <Crown className="h-3.5 w-3.5 text-warning animate-pulse" />}
          </Button>
          <Button 
            onClick={handleUploadClick} 
            size="sm" 
            className="flex-1 sm:flex-none gap-2 h-10 sm:h-12 px-4 sm:px-6 rounded-2xl font-medium shadow-lg shadow-primary/20 transition-[transform,box-shadow] hover:shadow-xl hover:-translate-y-0.5 active:scale-95"
          >
            <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
            <span className="text-xs sm:text-sm">Upload artwork</span>
          </Button>
        </div>
      </div>

      {/* Analytics panel — basic artwork metrics for Pro + advanced PostHog analytics
          (locked preview for non-Pro). */}
      {showAnalytics && (
        <div ref={analyticsRef} className="animate-in fade-in zoom-in-95 duration-500 space-y-8 scroll-mt-24">
          {isProArtist && !analyticsLoading && <ArtworkAnalytics data={analytics} />}
          <AdvancedAnalytics />
        </div>
      )}

      {/* Search and Filters */}
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 delay-150">
        <ArtworkSearchFilters key={filtersKey} onFiltersChange={setFilters} />
      </div>

      {/* Bulk Actions */}
      <ArtworkBulkActions
        selectedArtworks={selectedArtworks}
        onClearSelection={() => setSelectedArtworks([])}
        onBulkAction={handleBulkAction}
        isLoading={bulkLoading}
      />

      {/* View Controls */}
      {/* Padding steps up at md, not sm: index.css enforces a 44px button
          min-height below 640px for touch targets, while this project's `sm`
          breakpoint is 480px. Using `sm:` here would stack roomier padding on
          top of already-enlarged targets between 480-640px and bloat the row. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-border/60 bg-card px-3 py-1.5 shadow-token-xs md:py-2.5">
        {filteredArtworks.length > 0 && (
          <div className="flex shrink-0 items-center gap-2">
            <Checkbox
              checked={selectedArtworks.length === filteredArtworks.length && filteredArtworks.length > 0}
              onCheckedChange={handleSelectAll}
              id="select-all"
              className="h-4 w-4 rounded border-border/60 data-[state=checked]:border-primary data-[state=checked]:bg-primary"
            />
            <label
              htmlFor="select-all"
              className="cursor-pointer select-none text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Select all
            </label>
          </div>
        )}

        <span className="shrink-0 text-xs text-muted-foreground/70 tabular-nums">
          {filteredArtworks.length} item{filteredArtworks.length !== 1 ? 's' : ''}
        </span>

        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary tabular-nums">
          <Pin className="h-3 w-3" />
          {pinnedCount}/5
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 rounded-lg border border-border/60 bg-muted/40 p-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            className={cn(
              'h-7 w-7 rounded-md transition-colors',
              viewMode === 'grid'
                ? 'bg-background text-primary shadow-token-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setViewMode('list')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
            className={cn(
              'h-7 w-7 rounded-md transition-colors',
              viewMode === 'list'
                ? 'bg-background text-primary shadow-token-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <List className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Artworks Grid/List */}
      <div className="animate-in fade-in slide-in-from-bottom-6 duration-700 delay-500">
        {filteredArtworks.length > 0 ? (
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8'
                : 'space-y-4 sm:space-y-6'
            }
          >
            {filteredArtworks.map((artwork) => (
              <ArtworkManagementCard
                key={artwork.id}
                artwork={artwork}
                isSelected={selectedArtworks.includes(artwork.id)}
                onSelect={(checked) => handleSelectArtwork(artwork.id, checked as boolean)}
                onEdit={() => setEditingArtwork(artwork)}
                onDelete={() => handleDeleteArtwork(artwork.id)}
                onUpdate={handleArtworkUpdate}
                viewMode={viewMode}
                pinnedCount={pinnedCount}
                isDeleting={deletingId === artwork.id}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 px-6 rounded-[3rem] border-2 border-dashed border-border/40 bg-muted/20 backdrop-blur-sm">
            <div className="rounded-[2rem] bg-muted/50 p-6 mb-6 shadow-inner">
              <FolderOpen className="h-10 w-10 text-muted-foreground/40" />
            </div>
            {/* Tip 19: one empty state per cause, each ending on the step that fixes it. */}
            <h3 className="text-xl font-medium text-foreground mb-2 tracking-tight">
              {artworks.length === 0 ? 'No artworks yet' : 'No artworks match these filters'}
            </h3>
            <p className="text-sm sm:text-base text-muted-foreground text-center max-w-md mb-8 font-medium leading-relaxed opacity-70">
              {artworks.length === 0
                ? 'Your portfolio is what clients browse before they hire you, so one good piece is enough to start.'
                : 'Your search or filters are hiding every artwork you have.'}
            </p>
            {artworks.length === 0 ? (
              <Button onClick={handleUploadClick} className="gap-3 h-12 px-8 rounded-2xl font-medium shadow-lg shadow-primary/20 hover:shadow-xl transition-[transform,box-shadow] hover:-translate-y-0.5">
                <Plus className="h-5 w-5" />
                Upload your first artwork
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setFilters({
                    search: '',
                    category: 'all',
                    status: 'all',
                    type: 'all',
                    tags: [],
                    sortBy: 'newest',
                  });
                  setFiltersKey((k) => k + 1);
                }}
                className="h-12 px-8 rounded-2xl font-medium"
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Upload Form Modal */}
      <Dialog open={showUploadForm} onOpenChange={setShowUploadForm}>
        <DialogContent className="w-screen h-[100dvh] max-w-none max-h-none sm:max-w-2xl sm:w-[95vw] sm:h-auto sm:max-h-[90vh] overflow-hidden rounded-none sm:rounded-[2.5rem] p-0 border-none bg-background shadow-2xl flex flex-col">
 <div className="sticky top-0 z-20 liquid-glass px-6 py-5 sm:px-8 sm:py-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3 text-xl sm:text-2xl font-medium tracking-tight">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <ImagePlus className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                Upload new artwork
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm font-medium text-muted-foreground opacity-70">
                Share your creativity with the Artswarit community
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 pb-[calc(1.25rem+var(--safe-bottom))]">
            <ArtworkUploadForm onCancel={() => setShowUploadForm(false)} onSuccess={() => { setShowUploadForm(false); fetchArtworks(); }} />
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Modal */}
      {editingArtwork && (
        <ArtworkEditModal
          artwork={editingArtwork}
          isOpen={!!editingArtwork}
          onClose={() => setEditingArtwork(null)}
          onSave={(updatedArtwork) => {
            handleArtworkUpdate(updatedArtwork);
            setEditingArtwork(null);
          }}
        />
      )}

      {/* Upgrade Prompt for Non-Pro Artists */}
      <Dialog open={showUpgradePrompt} onOpenChange={setShowUpgradePrompt}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-warning" />
              Upgrade to upload more
            </DialogTitle>
            <DialogDescription>
              You've reached the portfolio upload limit for Starter artists. Upgrade to Pro to upload unlimited artworks and unlock premium features.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-warning-muted p-4 rounded-lg border border-warning/30">
              <h4 className="font-semibold mb-2">Pro artist benefits</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Real-time views, likes, and revenue tracking</li>
                <li>• 30-day growth metrics</li>
                <li>• Follower analytics</li>
                <li>• 0% platform fee on all earnings</li>
              </ul>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowUpgradePrompt(false)} className="flex-1">
                Not now
              </Button>
              <Button asChild className="flex-1 bg-warning text-warning-foreground hover:bg-warning/90">
                <Link to="/artist-dashboard?tab=membership">
                  Upgrade to Pro
                </Link>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ArtworkManagement;