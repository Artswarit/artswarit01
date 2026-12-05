/**
 * LogoLoader — uses the Artswarit logo as a premium loading indicator.
 *
 * Two modes:
 *   • inline  (default) — compact loader for use inside cards/sections
 *   • fullPage          — centred full-screen overlay with backdrop blur
 */

import React from 'react';
import { cn } from '@/lib/utils';

interface LogoLoaderProps {
  /** Loading message shown below the logo */
  text?: string;
  /** Render as a full-screen centred overlay */
  fullPage?: boolean;
  /** Additional class names on the outermost wrapper */
  className?: string;
}

const LogoLoader = ({ text = 'Loading…', fullPage = false, className }: LogoLoaderProps) => {
  const loader = (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center gap-3', className)}
    >
      {/* Logo with animated rings */}
      <div className="relative grid place-items-center w-16 h-16 sm:w-20 sm:h-20 scale-[0.85] sm:scale-100">
        {/* Outer ring – symmetric dual-arc spin so rotation feels centred, not "upward" */}
        <span
          className="absolute inset-0 m-auto h-full w-full rounded-full border-2 border-primary/20 border-t-primary border-b-primary animate-spin"
          style={{ animationDuration: '1.4s', transformOrigin: '50% 50%' }}
        />
        {/* Middle glow pulse */}
        <span
          className="absolute inset-0 m-auto h-4/5 w-4/5 rounded-full bg-primary/5 animate-ping"
          style={{ animationDuration: '2s' }}
          aria-hidden="true"
        />
        {/* Logo — absolutely centred so flex/grid alignment can never push it
            off-axis. The ring is the one thing that moves: the logo and the
            caption used to pulse on their own clocks on top of it, which is
            three motions competing for the same eye. */}
        <img
          src="/icons/artswarit-logo-96.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 m-auto w-3/5 h-3/5 object-contain"
        />
      </div>

      {/* Text */}
      {/* 10px was under the 12px floor for readable text; 0.2em is more than twice the +0.08em caps want. */}
      {text && (
        <p className="text-caption1 font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          {text}
        </p>
      )}
    </div>
  );

  if (fullPage) {
    return (
      <div
        // z-[9999] meant nobody could tell what it sat above; 200 is one step
        // over the dialog/sheet layer (110) used in this codebase.
        //
        // Opaque, and no backdrop-blur. `backdrop-filter` on a full-viewport
        // layer samples pixels outside the viewport, which do not exist, so
        // Chromium averages them toward transparent-black and paints a dark
        // band down every edge — the grey frame around the blurred page on a
        // refresh. There is also nothing to see through a loader: the page
        // behind it is half-built, which is exactly what it should hide.
        //
        // inset-0 sizes it; the old inline 100vw/100vh fought that and, with
        // `scrollbar-gutter: stable` reserving 10px, pushed the layer past the
        // right edge and added a horizontal scrollbar while it was up.
        className="fixed inset-0 z-[200] isolate grid place-items-center bg-background"
      >
        {loader}
      </div>
    );
  }

  return loader;
};

export default LogoLoader;
