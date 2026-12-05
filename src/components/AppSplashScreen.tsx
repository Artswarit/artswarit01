
import { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

// DESIGN_TOKENS §7 — the canonical curve, as a cubic-bezier array because
// framer-motion does not read CSS custom properties for easing.
const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const AppSplashScreen = () => {
  const [isVisible, setIsVisible] = useState(true);
  // Reduced motion: no pulsing, no looping, no sweeping bar — the same
  // information (brand, "we're loading") with nothing moving.
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    // Dismiss when the page has actually finished loading (assets, fonts, etc.)
    // but keep a minimum visible duration so the loader animation completes one
    // full cycle (~1.8s) and never cuts mid-animation on fast devices. A hard
    // cap guards against environments where 'load' never fires.
    const MIN_DURATION = reduceMotion ? 300 : 1800;
    const MAX_DURATION = 5000;
    const start = performance.now();

    let timer: ReturnType<typeof setTimeout> | null = null;

    const dismiss = () => {
      const elapsed = performance.now() - start;
      const remaining = Math.max(0, MIN_DURATION - elapsed);
      timer = setTimeout(() => setIsVisible(false), remaining);
    };

    if (document.readyState === "complete") {
      dismiss();
    } else {
      window.addEventListener("load", dismiss, { once: true });
    }

    const safety = setTimeout(() => setIsVisible(false), MAX_DURATION);

    return () => {
      window.removeEventListener("load", dismiss);
      if (timer) clearTimeout(timer);
      clearTimeout(safety);
    };
  }, [reduceMotion]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.3, ease: EASE_APPLE }}
          // inset-0 already sizes this to the viewport. The inline 100dvw it
          // used to carry includes the scrollbar gutter, so the layer ran past
          // the right edge and put a horizontal scrollbar under the splash.
          className="fixed inset-0 z-[1000] flex flex-col items-center justify-center bg-background"
          role="status"
          aria-live="polite"
          aria-label="Loading Artswarit"
        >
          <motion.div
            initial={reduceMotion ? false : { scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: EASE_APPLE }}
            className="relative"
          >
            {/* First thing painted on a cold start, so it is never lazy. */}
            <img
              decoding="async"
              {...({ fetchpriority: "high" } as { fetchpriority?: "high" | "low" | "auto" })}
              src="/icons/artswarit-logo-96.png"
              alt=""
              aria-hidden="true"
              className="h-24 w-24 sm:h-32 sm:w-32 object-contain"
            />
            {!reduceMotion && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-full bg-primary/10 blur-2xl"
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              />
            )}
          </motion.div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduceMotion ? 0 : 0.3, duration: 0.4, ease: EASE_APPLE }}
            className="mt-4 flex flex-col items-center"
          >
            <p className="font-heading text-2xl font-bold tracking-[-0.01em] text-brand-gradient">
              ARTSWARIT
            </p>
            {/* The progress track keeps moving under reduced motion — a frozen
                loader reads as a hang — but it fills once and does not loop. */}
            <div className="mt-4 h-1 w-48 overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full bg-primary"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: reduceMotion ? 0.3 : 1.8, ease: "linear" }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
