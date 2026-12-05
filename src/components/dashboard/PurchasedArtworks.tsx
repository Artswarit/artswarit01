
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import ArtworkCard from "@/components/artwork/ArtworkCard";
import GlassCard from "@/components/ui/glass-card";
import { Loader2, ShoppingBag, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface PurchasedArtwork {
  id: string;
  title: string;
  artist: string;
  artist_id: string;
  type: string;
  imageUrl: string;
  likes: number;
  views: number;
  price: number;
  category: string;
  audioUrl?: string | null;
  videoUrl?: string | null;
}

const PurchasedArtworks = () => {
  const { user } = useAuth();
  const [artworks, setArtworks] = useState<PurchasedArtwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchPurchasedArtworks = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      // Fetch unlocks for this user
      const { data: unlocks, error: unlocksError } = await supabase
        .from('artwork_unlocks')
        .select('artwork_id')
        .eq('user_id', user.id);

      if (unlocksError) throw unlocksError;

      if (!unlocks || unlocks.length === 0) {
        setArtworks([]);
        setLoading(false);
        return;
      }

      const artworkIds = unlocks.map(u => u.artwork_id);

      // Fetch artwork details for those IDs
      const { data: artworkData, error: artworkError } = await supabase
        .from('artworks')
        .select('*')
        .in('id', artworkIds);

      if (artworkError) throw artworkError;

      // Fetch artist names from public_profiles (no FK relation available)
      const artistIds = Array.from(new Set((artworkData || []).map(a => a.artist_id).filter(Boolean)));
      let artistMap = new Map<string, string>();
      if (artistIds.length > 0) {
        const { data: artists } = await supabase
          .from('public_profiles')
          .select('id, full_name')
          .in('id', artistIds);
        artistMap = new Map((artists || []).map(p => [p.id, p.full_name || 'Unknown Artist']));
      }

      // Transform data to match ArtworkCard expectations
      const transformedArtworks: PurchasedArtwork[] = (artworkData || []).map(a => ({
        id: a.id,
        title: a.title,
        artist: artistMap.get(a.artist_id) || 'Unknown Artist',
        artist_id: a.artist_id,
        type: a.media_type,
        imageUrl: a.media_url,
        likes: (a.metadata as any)?.likes_count || 0,
        views: (a.metadata as any)?.views_count || 0,
        price: a.price || 0,
        category: a.category || 'Uncategorized',
        audioUrl: a.media_type === 'audio' ? a.media_url : null,
        videoUrl: a.media_type === 'video' ? a.media_url : null
      }));


      setArtworks(transformedArtworks);
    } catch (error) {
      console.error('Error fetching purchased artworks:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchPurchasedArtworks();
    if (!user?.id) return;

    const unlocksChannel = supabase
      .channel(`collection-unlocks-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'artwork_unlocks', filter: `user_id=eq.${user.id}` },
        () => fetchPurchasedArtworks()
      )
      .subscribe();

    const artworksChannel = supabase
      .channel(`collection-artworks-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'artworks' },
        () => fetchPurchasedArtworks()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(unlocksChannel);
      supabase.removeChannel(artworksChannel);
    };
  }, [fetchPurchasedArtworks]);

  const filteredArtworks = artworks.filter(artwork => 
    artwork.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    artwork.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <ShoppingBag className="h-6 w-6 text-primary" />
            My collection
          </h2>
          <p className="text-muted-foreground">Artworks you've purchased and unlocked.</p>
        </div>
        
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            id="collection-search"
            type="search"
            aria-label="Search your collection"
            placeholder="Search your collection…"
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {filteredArtworks.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <div className="mb-4 text-muted-foreground/40"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10 mx-auto"><path fillRule="evenodd" d="M20.599 1.5c-.376 0-.743.111-1.055.32l-5.08 3.385a18.747 18.747 0 00-3.471 2.987 10.04 10.04 0 014.815 4.815 18.748 18.748 0 002.987-3.472l3.386-5.079A1.902 1.902 0 0020.599 1.5zm-8.3 14.025a18.76 18.76 0 001.896-1.207 8.026 8.026 0 00-4.513-4.513A18.75 18.75 0 008.475 11.7l-.278.5a5.26 5.26 0 013.601 3.602l.502-.278zM6.75 13.5A3.75 3.75 0 003 17.25a1.5 1.5 0 01-1.601 1.497.75.75 0 00-.7 1.143 5.25 5.25 0 009.8-2.62 3.75 3.75 0 00-3.75-3.75z" clipRule="evenodd"/></svg></div>
          {/* One empty state per cause: a search that found nothing clears the
              search, an empty collection sends people to browse. */}
          <h3 className="text-xl font-semibold mb-2">
            {searchQuery ? `No match for “${searchQuery}”` : 'Nothing in your collection yet'}
          </h3>
          <p className="text-muted-foreground mb-6">
            {searchQuery
              ? 'No artwork in your collection matches that search.'
              : 'Artworks you buy are unlocked here in full quality, ready to download.'}
          </p>
          {searchQuery ? (
            <Button variant="outline" onClick={() => setSearchQuery('')}>
              Clear search
            </Button>
          ) : (
            <Button asChild>
              <a href="/explore">Browse artworks</a>
            </Button>
          )}
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredArtworks.map((artwork) => (
            <ArtworkCard
              key={artwork.id}
              id={artwork.id}
              title={artwork.title}
              artist={artwork.artist}
              artistId={artwork.artist_id}
              type={artwork.type}
              imageUrl={artwork.imageUrl}
              likes={artwork.likes}
              views={artwork.views}
              price={artwork.price}
              category={artwork.category}
              audioUrl={artwork.audioUrl || undefined}
              videoUrl={artwork.videoUrl || undefined}
              alreadyUnlocked
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default PurchasedArtworks;
