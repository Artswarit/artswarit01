
import React from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Users, BadgeCheck } from "lucide-react";
import { imageOrDefault, onImageError } from "@/lib/default-images";

interface FeaturedArtistCardProps {
  id: string;
  name: string;
  category: string;
  imageUrl: string;
  followers?: number;
  bio?: string;
  verified?: boolean;
}

const FeaturedArtistCard = ({
  id,
  name,
  category,
  imageUrl,
  followers = 0,
  bio = "",
  verified = false,
}: FeaturedArtistCardProps) => {
  const src = imageOrDefault(imageUrl, "artwork");
  return (
    <Link to={`/artist/${id}`} className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
      {/* The image takes the whole card and the identity block is the only
          thing below it, instead of the picture stopping at a square and
          leaving a tall white slab underneath. min-h gives the column a
          definite height so `flex-1` on the image has something to fill. */}
      <Card className="relative flex h-full min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-muted/20 bg-card shadow-token-sm transition-shadow duration-200 ease-apple hover:shadow-token-md isolate sm:min-h-[34rem]">
        <div className="relative min-h-0 flex-1 overflow-hidden bg-muted [transform:translateZ(0)]">
          {/* The picture fills the frame edge to edge. A blurred copy still
              sits behind it so that an image too small to cover, or one that
              fails to decode, leaves colour rather than a grey rectangle. */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            onError={onImageError("artwork")}
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl saturate-150"
            loading="lazy"
          />
          <img
            src={src}
            alt={name}
            onError={onImageError("artwork")}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-apple group-hover:scale-[1.03]"
            loading="lazy"
          />
          {/* Reads the lower third only, where the chip sits. A full-height
              wash would grey down the middle of the artwork. */}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />

          {/* Verified Badge — only shown for accounts the platform has explicitly verified */}
          {verified && (
             <div className="absolute top-4 right-4 z-10">
               <div className="liquid-glass-dark px-3 py-1.5 rounded-full flex items-center gap-1.5">
                <BadgeCheck className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                <span className="text-caption2 font-semibold uppercase tracking-[0.08em] text-white">Verified</span>
              </div>
             </div>
          )}

          {/* Social Proof Overlay (Mobile specialized) */}
          <div className="absolute bottom-4 left-4 right-4 z-10 flex">
              <div className="liquid-glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-white">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-caption2 font-semibold">{followers.toLocaleString()} followers</span>
              </div>
          </div>
        </div>

        {/* Identity strip only — fixed, compact, and never growing into the
            picture's space. The bio is one line here; the full version is on
            the profile this card links to. */}
        <CardContent className="shrink-0 bg-card p-3 sm:p-4">
          <h3 className="line-clamp-1 text-headline text-foreground transition-colors group-hover:text-primary">
            {name}
          </h3>
          <p className="mt-0.5 flex items-center gap-2 text-caption1 font-medium uppercase tracking-[0.08em] text-muted-foreground">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary/40" />
            {category}
          </p>
          {bio && (
            <p className="mt-1.5 line-clamp-1 max-w-[68ch] text-footnote leading-[1.5] text-muted-foreground">
              &ldquo;{bio}&rdquo;
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
};

export default FeaturedArtistCard;
