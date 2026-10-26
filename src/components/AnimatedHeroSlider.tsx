import { forwardRef, useEffect, useState } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import "@/styles/homepage-hero.css";

const slides = [
  {
    title: "Showcase Your Creative Talent",
    subtitle: "Join thousands of artists making an impact with their work",
    imageUrl: "https://images.unsplash.com/photo-1579546929662-711aa81148cf?auto=format&fit=crop&w=1470&q=80",
    overlay: "hero-overlay-showcase",
  },
  {
    title: "Connect With Global Clients",
    subtitle: "Expand your reach and grow your creative business",
    imageUrl: "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1469&q=80",
    overlay: "hero-overlay-connect",
  },
  {
    title: "Monetize Your Art",
    subtitle: "Turn your passion into a sustainable career",
    imageUrl: "https://images.unsplash.com/photo-1614850523459-c2f4c699c52e?auto=format&fit=crop&w=1470&q=80",
    overlay: "hero-overlay-earn",
  },
];

export interface AnimatedHeroSliderProps extends ComponentPropsWithoutRef<"section"> {}

const AnimatedHeroSlider = forwardRef<HTMLElement, AnimatedHeroSliderProps>(
  ({ className = "", ...props }, ref) => {
    const [currentSlide, setCurrentSlide] = useState(0);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (paused || reducedMotion.matches) return;
      const interval = window.setInterval(() => {
        setCurrentSlide((previous) => (previous + 1) % slides.length);
      }, 5000);
      return () => window.clearInterval(interval);
    }, [paused]);

    const slide = slides[currentSlide];
    return (
      <section
        ref={ref}
        aria-label="Artswarit introduction"
        aria-roledescription="carousel"
        className={`homepage-photo-hero relative isolate overflow-hidden ${className}`}
        {...props}
      >
        {slides.map((item, index) => (
          <div
            key={item.title}
            aria-hidden="true"
            className={`absolute inset-0 transition-opacity duration-[var(--hero-crossfade)] ease-apple motion-reduce:transition-none ${index === currentSlide ? "opacity-100" : "opacity-0"}`}
          >
            <img
              src={item.imageUrl}
              alt=""
              loading={index === 0 ? "eager" : "lazy"}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className={`absolute inset-0 ${item.overlay}`} />
          </div>
        ))}
        <div className="relative z-10 flex h-full items-center pb-20 pt-[calc(var(--navbar-height-mobile,4rem)+var(--safe-top))] sm:pt-[calc(var(--navbar-height-desktop,5rem)+var(--safe-top))]">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl text-[hsl(var(--hero-foreground))]">
              <h1 className="mb-6 font-heading text-4xl font-bold leading-tight tracking-normal sm:text-5xl md:text-6xl lg:text-7xl">
                {slide.title}
              </h1>
              <p className="mb-8 max-w-xl text-lg leading-relaxed opacity-90 sm:text-xl md:text-2xl">
                {slide.subtitle}
              </p>
              <Button asChild size="lg" className="bg-[hsl(var(--hero-foreground))] text-[hsl(var(--hero-action))] transition-all ease-apple hover:bg-[hsl(var(--hero-foreground)/0.9)] active:scale-[0.97]">
                <Link to="/signup"><Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />Join Now</Link>
              </Button>
            </div>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-6 z-20 flex items-center justify-center gap-1">
          {slides.map((item, index) => (
            <Button
              key={item.title}
              variant="ghost"
              size="icon"
              aria-label={`Go to slide ${index + 1}: ${item.title}`}
              aria-current={index === currentSlide ? "true" : undefined}
              className="h-11 w-11 text-[hsl(var(--hero-foreground))] hover:bg-[hsl(var(--hero-foreground)/0.1)] hover:text-[hsl(var(--hero-foreground))]"
              onClick={() => { setCurrentSlide(index); setPaused(true); }}
            >
              <span aria-hidden="true" className={`h-3 rounded-full bg-current transition-all duration-300 ease-apple motion-reduce:transition-none ${index === currentSlide ? "w-8 opacity-100" : "w-3 opacity-50"}`} />
            </Button>
          ))}
          <Button
            variant="ghost"
            size="icon"
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            className="h-11 w-11 text-[hsl(var(--hero-foreground))] hover:bg-[hsl(var(--hero-foreground)/0.1)] hover:text-[hsl(var(--hero-foreground))]"
            onClick={() => setPaused((value) => !value)}
          >
            <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
          </Button>
        </div>
      </section>
    );
  },
);
AnimatedHeroSlider.displayName = "AnimatedHeroSlider";
export default AnimatedHeroSlider;
