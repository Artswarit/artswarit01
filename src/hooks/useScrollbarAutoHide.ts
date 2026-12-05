import { useEffect } from 'react';

/**
 * Shows the custom scrollbar thumb only while something is scrolling.
 *
 * The thumb's colour lives in index.css behind `html.is-scrolling`; this hook
 * just owns that class. Listening in the capture phase picks up scrolls on
 * any nested container (the reel feed, a dialog body, a menu), not only the
 * document, because `scroll` does not bubble.
 *
 * Runs under prefers-reduced-motion too. It used to pin the bar permanently
 * visible there, which meant anyone whose OS has animations turned off — not
 * rare on Windows — never saw the behaviour at all. Reduced motion is about
 * movement, not about keeping chrome on screen, and the global reduced-motion
 * block in index.css already drops the thumb's fade to an instant swap.
 */
export const useScrollbarAutoHide = (idleMs = 900) => {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const root = document.documentElement;

    let timer: number | undefined;
    const onScroll = () => {
      root.classList.add('is-scrolling');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => root.classList.remove('is-scrolling'), idleMs);
    };

    // capture: true — `scroll` does not bubble, so without it only the
    // document's own scrolling would be seen.
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.clearTimeout(timer);
      root.classList.remove('is-scrolling');
    };
  }, [idleMs]);
};

export default useScrollbarAutoHide;
