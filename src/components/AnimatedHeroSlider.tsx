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
    overlay: "hero-overlay-showcase",
  },
  {
    title: "Connect With Global Clients",
    subtitle: "Expand your reach and grow your creative business",
    overlay: "hero-overlay-connect",
  },
  {
    title: "Monetize Your Art",
    subtitle: "Turn your passion into a sustainable career",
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
        <div className="group absolute inset-x-0 bottom-3 z-20 flex items-center justify-center gap-0">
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
            className="absolute left-[calc(50%+4.5rem)] h-11 w-11 text-[hsl(var(--hero-foreground))] opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 hover:bg-[hsl(var(--hero-foreground)/0.1)] hover:text-[hsl(var(--hero-foreground))]"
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
