import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FeaturedArtistCard from "@/components/FeaturedArtistCard";
import CategoryCard from "@/components/CategoryCard";
import { Music, BookOpen, Edit, Pencil, User, Briefcase, ArrowRight, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import AnimatedHeroSlider from "@/components/AnimatedHeroSlider";
import ArtworkCarousel from "@/components/ArtworkCarousel";
import { Carousel, CarouselContent, CarouselItem, CarouselDots } from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import { useCategoryCounts } from "@/hooks/useCategoryCounts";
import { Skeleton } from "@/components/ui/skeleton";
import { useFeaturedArtists } from "@/hooks/useFeaturedArtists";
import { usePlatformReviews } from "@/hooks/usePlatformReviews";

const Index = () => {
  const location = useLocation();
  const { artists: featuredArtists, loading: artistsLoading } = useFeaturedArtists(6);
  const { getCount, loading: categoriesLoading } = useCategoryCounts();
  const { reviews, loading: reviewsLoading } = usePlatformReviews(3);

  // Base categories with icons and slugs
  const baseCategories = [{
    title: "Musicians",
    icon: <Music size={24} />,
    slug: "musicians"
  }, {
    title: "Writers",
    icon: <BookOpen size={24} />,
    slug: "writers"
  }, {
    title: "Rappers",
    icon: <Music size={24} />,
    slug: "rappers"
  }, {
    title: "Editors",
    icon: <Edit size={24} />,
    slug: "editors"
  }, {
    title: "Photographers",
    icon: <Edit size={24} />,
    slug: "photographers"
  }, {
    title: "Illustrators",
    icon: <Pencil size={24} />,
    slug: "illustrators"
  }, {
    title: "Voice Artists",
    icon: <Music size={24} />,
    slug: "voice-artists"
  }, {
    title: "Animators",
    icon: <Edit size={24} />,
    slug: "animators"
  }, {
    title: "Scriptwriters",
    icon: <Pencil size={24} />,
    slug: "scriptwriters"
  }];

  // Categories with real-time counts
  const categories = baseCategories.map(cat => ({
    ...cat,
    count: getCount(cat.title)
  }));


  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Navbar />
      
      <AnimatedHeroSlider />
      
      {/* Featured Artists Section */}
      <section id="featured-artists" className="container mx-auto px-4 py-12 sm:py-16 sm:px-6 lg:px-8 mt-4 sm:mt-8">
        <div className="text-center mb-8 sm:mb-12">
          <h2 className="font-heading text-3xl md:text-4xl font-semibold tracking-normal mb-4 text-foreground">
            Featured <span className="text-brand-blue">artists</span>
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto px-4">
            Discover trending creators making waves on Artswarit, updated regularly based on popularity.
          </p>
        </div>
        
        <div className="relative">
          <Carousel opts={{
          align: "start",
          loop: true
        }} plugins={[
          Autoplay({ delay: 4000, stopOnInteraction: false, stopOnMouseEnter: true })
        ]} className="w-full group">
            <CarouselContent className="-ml-2 md:-ml-4">
              {artistsLoading ? (
                // Skeleton loading state for artists
                Array.from({ length: 3 }).map((_, index) => (
                  <CarouselItem key={index} className="pl-2 md:pl-4 basis-full sm:basis-1/2 lg:basis-1/3">
                    <div className="h-full space-y-4 p-4 border rounded-xl">
                      <Skeleton className="h-48 w-full rounded-lg" />
                      <Skeleton className="h-6 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </CarouselItem>
                ))
              ) : (
                featuredArtists.map(artist => (
                  <CarouselItem key={artist.id} className="pl-2 md:pl-4 basis-full sm:basis-1/2 lg:basis-1/3">
                    <div className="h-full">
                      <FeaturedArtistCard {...artist} />
                    </div>
                  </CarouselItem>
                ))
              )}
            </CarouselContent>
            {/* Dots under the track instead of arrows over the artwork. */}
            <CarouselDots className="mt-4" label="Choose featured artist" />
          </Carousel>
        </div>
      </section>
      
      {/* Artwork Carousel Section */}
      <ArtworkCarousel />

      {/* Categories Section */}
      <section className="py-12 sm:py-16 bg-muted/40">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl font-semibold tracking-normal mb-4 text-foreground">
              Popular categories
            </h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto px-4">
              Find the perfect creative professional for your project from our diverse selection of specialized talents.
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              <span className="inline-block w-2 h-2 bg-success rounded-full mr-2"></span>
              Live counts · updated regularly
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {categoriesLoading ? (
              // Skeleton loading state for categories
              Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-32 w-full rounded-xl" />
              ))
            ) : (
              categories.slice(0, 6).map((category, index) => (
                <CategoryCard key={index} {...category} />
              ))
            )}
          </div>
          <div className="text-center mt-8">
            <p className="text-base sm:text-lg italic text-muted-foreground mb-4 px-4">
              ...and many more categories to explore with thousands of talented artists
            </p>
            <Button asChild variant="outline" size="lg" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground transition-[transform,background-color,border-color,color,fill,stroke]">
              <Link to="/categories">View all categories</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="container mx-auto px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
        <div className="text-center mb-8 sm:mb-12">
          <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl font-semibold tracking-normal mb-4 text-foreground">
            How Artswarit works
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto px-4">
            A simple process to showcase your talent or find the perfect creative professional.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          <div className="text-center p-4 sm:p-6 bg-card rounded-lg border border-border/60 shadow-token-xs hover:shadow-token-sm transition-shadow duration-300 ease-apple">
            <div className="bg-brand-gradient h-12 w-12 sm:h-16 sm:w-16 rounded-full flex items-center justify-center text-primary-foreground mx-auto mb-4">
              <span className="font-semibold text-lg sm:text-xl">1</span>
            </div>
            <h3 className="font-heading text-lg sm:text-xl font-semibold mb-2">Create your profile</h3>
            <p className="text-sm sm:text-base text-muted-foreground">
              Sign up as an artist and build your custom profile showcasing your skills, portfolio, and services.
            </p>
          </div>
          <div className="text-center p-4 sm:p-6 bg-card rounded-lg border border-border/60 shadow-token-xs hover:shadow-token-sm transition-shadow duration-300 ease-apple">
            <div className="bg-brand-gradient h-12 w-12 sm:h-16 sm:w-16 rounded-full flex items-center justify-center text-primary-foreground mx-auto mb-4">
              <span className="font-semibold text-lg sm:text-xl">2</span>
            </div>
            <h3 className="font-heading text-lg sm:text-xl font-semibold mb-2">Upload your content</h3>
            <p className="text-sm sm:text-base text-muted-foreground">
              Share your work with the world. Upload audio, video, or text content to showcase your talent.
            </p>
          </div>
          <div className="text-center p-4 sm:p-6 bg-card rounded-lg border border-border/60 shadow-token-xs hover:shadow-token-sm transition-shadow duration-300 ease-apple">
            <div className="bg-brand-gradient h-12 w-12 sm:h-16 sm:w-16 rounded-full flex items-center justify-center text-primary-foreground mx-auto mb-4">
              <span className="font-semibold text-lg sm:text-xl">3</span>
            </div>
            <h3 className="font-heading text-lg sm:text-xl font-semibold mb-2">Connect and earn</h3>
            <p className="text-sm sm:text-base text-muted-foreground">
              Get discovered by clients, receive project offers, and monetize your creative skills.
            </p>
          </div>
        </div>
        <div className="text-center mt-8 sm:mt-10">
          {/* Tip 20 — a marketing-section CTA sits above the 1rem of product
              buttons, and it is the only filled button in this section. The
              size itself is the shared `cta` variant rather than hand-tuned
              em values, so every big CTA on this page matches. */}
          <Button
            asChild
            size="cta"
                rounded="2xl"
            className="border-none bg-brand-gradient font-semibold text-primary-foreground shadow-token-brand"
          >
            <Link to="/signup">Create your account</Link>
          </Button>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-12 sm:py-16 bg-muted/40">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl font-semibold tracking-normal mb-4 text-foreground">
              Success stories
            </h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto px-4">
              Hear from artists who have transformed their careers with Artswarit.
            </p>
          </div>
          {/* Once duplicates are collapsed there may genuinely be only one or
              two testimonials. Narrow and centre the grid in that case rather
              than leaving a lone card stranded in a three-column layout —
              and never pad it out with invented reviews. */}
          <div className={cn(
            "grid grid-cols-1 gap-6 sm:gap-8",
            reviews.length >= 3
              ? "md:grid-cols-3"
              : reviews.length === 2
                ? "mx-auto max-w-3xl md:grid-cols-2"
                : "mx-auto max-w-xl"
          )}>
            {reviewsLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-48 w-full rounded-2xl" />
              ))
            ) : (
              reviews.map((testimonial) => (
                <figure key={testimonial.id} className="liquid-glass flex h-full flex-col rounded-2xl p-5 sm:p-6">
                  {/* Lucide stars rather than the ★ glyph: the glyph renders
                      at a different weight and baseline in every font, and
                      every other rating in the app uses this icon. */}
                  <div className="mb-4 flex gap-0.5" role="img" aria-label={`${testimonial.rating || 5} out of 5 stars`}>
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        aria-hidden="true"
                        className={cn(
                          "h-4 w-4",
                          i < (testimonial.rating || 5)
                            ? "fill-pro-from text-pro-from"
                            : "text-muted-foreground/30"
                        )}
                      />
                    ))}
                  </div>
                  <blockquote className="mb-5 max-w-[68ch] flex-1 text-callout leading-[1.5] text-foreground">
                    &ldquo;{testimonial.content}&rdquo;
                  </blockquote>
                  <figcaption className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 rounded-xl">
                      <AvatarImage src={testimonial.avatarUrl || undefined} alt="" />
                      <AvatarFallback className="rounded-xl bg-primary/10 text-subhead font-semibold text-primary">
                        {testimonial.author.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-heading text-subhead font-semibold text-foreground">{testimonial.author}</p>
                      <p className="truncate text-footnote capitalize text-muted-foreground">{testimonial.role}</p>
                    </div>
                  </figcaption>
                </figure>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Enhanced CTA Section */}
      <section className="bg-brand-gradient text-primary-foreground py-12 sm:py-16 relative overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <div className="max-w-3xl mx-auto">
            <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl font-semibold tracking-normal mb-4">
              Ready to showcase your talent?
            </h2>
            <p className="text-lg sm:text-xl mb-8 text-primary-foreground/90">
              Join thousands of creative professionals building their careers with Artswarit.
            </p>

            {/* Von Restorff — these two are parallel choices, so they share
                one size (`cta`) and the emphasis comes from filled vs
                outline. Sizing them differently made the pair look broken
                rather than ranked. */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button
                asChild
                size="cta"
                rounded="2xl"
                className="group w-full sm:w-auto border-none bg-card font-semibold text-primary hover:bg-card/90 shadow-token-md"
              >
                <Link to="/signup" className="flex items-center justify-center gap-2">
                  <User aria-hidden="true" />
                  <span>Join as an artist</span>
                  <ArrowRight className="transition-transform duration-150 ease-apple group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </Button>

              <Button
                asChild
                variant="outline"
                size="cta"
                rounded="2xl"
                className="w-full sm:w-auto border-primary-foreground/60 bg-transparent font-medium text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground hover:border-primary-foreground"
              >
                <Link to="/signup?role=client" className="flex items-center justify-center gap-2">
                  <Briefcase aria-hidden="true" />
                  <span>Join as a client</span>
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Index;
