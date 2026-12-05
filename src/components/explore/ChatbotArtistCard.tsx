import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

type Artist = {
  id: string;
  name: string;
  category: string;
  city: string;
  price: number | null;
  image_url: string;
  profile_url: string;
  rating?: number;
  available?: boolean;
};

interface Props {
  artist: Artist;
  onFollow?: (artistId: string) => void;
  onMessage?: (artistId: string) => void;
}

const ChatbotArtistCard: React.FC<Props> = ({ artist, onFollow, onMessage }) => {
  const { user } = useAuth();
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    
    const checkFollowStatus = async () => {
      const { data } = await supabase
        .from('follows')
        .select('id')
        .eq('follower_id', user.id)
        .eq('following_id', artist.id)
        .maybeSingle();
      
      setIsFollowing(!!data);
    };
    checkFollowStatus();
  }, [user?.id, artist.id]);

  const handleFollow = async () => {
    if (!onFollow) return;
    setLoading(true);
    await onFollow(artist.id);
    setIsFollowing(!isFollowing);
    setLoading(false);
  };

  return (
    <Card className="flex items-center gap-3 p-3 my-2">
      <img loading="lazy" decoding="async" src={artist.image_url} alt="" className="h-14 w-14 shrink-0 object-cover rounded-md border border-border" />
      <CardContent className="flex-1 min-w-0 p-0">
        {/* 15px over 12px is inside 1.25x, so the name and its lines are set
            as one block at one line height rather than a stacked pair. */}
        <div className="font-semibold text-subhead leading-[1.4] truncate">{artist.name}</div>
        <div className="text-xs leading-[1.4] text-muted-foreground truncate">{artist.category} • {artist.city}</div>
        <div className="text-xs leading-[1.4] text-foreground tabular-nums">{artist.price ? `₹${artist.price}` : "Price on request"}</div>
        {typeof artist.rating === "number" && (
          <div className="text-xs leading-[1.4] text-muted-foreground tabular-nums">⭐ {artist.rating.toFixed(1)}</div>
        )}
        {artist.available !== undefined && (
          <div className={`text-xs leading-[1.4] font-medium ${artist.available ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{artist.available ? "Available" : "Busy"}</div>
        )}
        <div className="flex flex-wrap gap-2 mt-3">
          <Button asChild size="sm" variant="outline" className="h-11 px-4">
            <Link to={`/artist/${artist.id}`}>View profile</Link>
          </Button>
          {onFollow && (
            <Button size="sm" variant="secondary" className="h-11 px-4" onClick={handleFollow} loading={loading}>
              {!loading && (isFollowing ? 'Unfollow' : 'Follow')}
            </Button>
          )}
          {onMessage && (
            <Button size="sm" variant="ghost" className="h-11 px-4" onClick={() => onMessage(artist.id)}>
              Send a message
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ChatbotArtistCard;
