import { useEffect, useRef, useState } from 'react';

/**
 * Triggers a slide's choreographed one-by-one entrance right as the slide
 * opens into view (never lagging until the slide is almost over).
 * Also resets cleanly when scrolled completely out of view so re-entering
 * or clicking a quick-select link replays the polished entrance transition.
 */
export function useSlideInView(threshold = 0.22) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
        } else if (entry.intersectionRatio === 0) {
          // Reset only once fully offscreen so elements never blink near the edge
          setInView(false);
        }
      },
      {
        threshold: [0, threshold],
        rootMargin: '-4% 0px -4% 0px',
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, inView };
}
