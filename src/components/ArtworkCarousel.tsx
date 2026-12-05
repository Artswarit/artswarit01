import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselDots,
} from "@/components/ui/carousel";
import { Eye, Heart } from "lucide-react";
import { imageOrDefault, onImageError } from "@/lib/default-images";
import { usePublicArtworks } from "@/hooks/usePublicArtworks";
import { Skeleton } from "@/components/ui/skeleton";
import Autoplay from "embla-carousel-autoplay";

const ArtworkCarousel = () => {
  const { artworks, loading } = usePublicArtworks();

  // Get top 6 artworks for carousel
  const featuredArtwork = artworks.slice(0, 6);

  if (loading) {
    return (
      <section id="artwork" className="py-12 sm:py-16 lg:py-20 bg-muted/40 relative overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 sm:mb-12 gap-4">
            <div>
              <h2 className="section-title">Featured <span className="text-brand-blue">artwork</span></h2>
              <p className="section-subtitle">Explore stunning creations from our talented artists</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[280px] sm:h-[350px] lg:h-[450px] rounded-2xl" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (featuredArtwork.length === 0) {
    return (
      <section id="artwork" className="py-12 sm:py-16 lg:py-20 bg-muted/40 relative overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          {/* Tip 19 â€” what is empty, why, and one button that is the next
              step for the cause (nothing uploaded yet). */}
          <h2 className="section-title">No artwork yet</h2>
          <p className="section-subtitle mb-8">
            Featured work appears here as soon as artists start uploading.
          </p>
          <Button
            asChild
            className="h-auto rounded-[0.5em] border-none bg-brand-gradient px-[1em] py-[0.5em] text-[1.35rem] sm:text-[1.6rem] font-semibold leading-[1.4] text-primary-foreground shadow-token-brand"
          >
            <Link to="/signup">Upload your first artwork</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section id="artwork" className="py-12 sm:py-16 lg:py-20 bg-muted/40 relative overflow-hidden">
      <div className="absolute inset-0 opacity-50">
        <div className="absolute -top-20 -left-20 w-48 h-48 sm:w-72 sm:h-72 md:w-96 md:h-96 bg-violet-300/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-20 -right-20 w-48 h-48 sm:w-72 sm:h-72 md:w-96 md:h-96 bg-indigo-300/20 rounded-full blur-3xl"></div>
        <div className="absolute top-1/4 right-1/4 w-32 h-32 sm:w-48 sm:h-48 md:w-64 md:h-64 bg-blue-200/10 rounded-full blur-2xl"></div>
        <div className="absolute bottom-1/3 left-1/3 w-36 h-36 sm:w-56 sm:h-56 md:w-72 md:h-72 bg-purple-200/15 rounded-full blur-3xl"></div>
      </div>
      
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 sm:mb-12 gap-4">
          <div>
            <h2 className="section-title">Featured <span className="text-brand-blue">artwork</span></h2>
            <p className="section-subtitle">
              Explore stunning creations from our talented artists
            </p>
          </div>
          <Button asChild variant="outline" className="hidden sm:flex border-primary hover:bg-primary hover:text-primary-foreground transition-[transform,background-color,border-color,color,fill,stroke] duration-300">
            <Link to="/explore">View all artwork</Link>
          </Button>
        </div>
        
        <Carousel
          opts={{
            align: "start",
            loop: true,
          }}
          plugins={[
            Autoplay({ delay: 5000, stopOnInteraction: false, stopOnMouseEnter: true })
          ]}
          className="w-full group"
        >
          <CarouselContent className="-ml-3 sm:-ml-4">
            {featuredArtwork.map((artwork) => (
              <CarouselItem key={artwork.id} className="pl-3 sm:pl-4 basis-full sm:basis-1/2 lg:basis-1/3">
                <Link to={`/artwork/${artwork.id}`} className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                  <div className="h-full overflow-hidden rounded-2xl border border-muted/20 bg-card shadow-token-sm transition-shadow duration-200 ease-apple hover:shadow-token-md flex flex-col isolate">
                    <div className="relative aspect-[3/4] overflow-hidden [transform:translateZ(0)]">
                      {artwork.type === 'video' ? (
                        <video 
                          src={artwork.imageUrl} 
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover transition-transform duration-500 ease-apple group-hover:scale-105"
                        />
                      ) : (
                        <img
                          src={imageOrDefault(artwork.imageUrl, 'artwork')}
                          alt={artwork.title}
                          onError={onImageError('artwork')}
                          className="w-full h-full object-cover transition-transform duration-500 ease-apple group-hover:scale-105"
                          loading="lazy"
                        />
                      )}
                      {/* Premium/Type Badge overlay could go here */}
                    </div>

                    <div className="p-5 sm:p-7 flex-1 bg-card space-y-3">
                      <div>
                        <h3 className="font-semibold text-base sm:text-lg text-foreground tracking-tight line-clamp-1 group-hover:text-primary transition-colors">
                          {artwork.title}
                        </h3>
                        {/* Was a click handler on a <p> nested inside this
                            card's link: it looked like plain text, could not
                            be reached by keyboard, and hijacked the card's
                            own destination. The artist is reachable from the
                            artwork page. */}
                        <p className="mt-1 flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
                          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-primary/40" />
                          by {artwork.artist}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-muted/10">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Heart className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                            <span className="text-xs font-medium">{artwork.likes}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Eye className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                            <span className="text-xs font-medium">{artwork.views}</span>
                          </div>
                        </div>
                        <div className="text-caption2 font-medium text-primary bg-primary/5 px-2.5 py-1.5 rounded-lg border border-primary/10">
                          View Work
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselDots className="mt-4" label="Choose artwork" />
        </Carousel>
        
        <div className="mt-8 sm:mt-12 text-center sm:hidden">
          <Button asChild variant="outline" className="border-primary hover:bg-primary hover:text-primary-foreground transition-[transform,background-color,border-color,color,fill,stroke] duration-300">
            <Link to="/explore">View all artwork</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default ArtworkCarousel;
