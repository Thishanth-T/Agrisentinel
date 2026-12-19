let activeRafId = 0;
let cancelListenersAttached = false;

function stopActiveScroll() {
  if (activeRafId) {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = 0;
  }
  if (cancelListenersAttached) {
    window.removeEventListener('wheel', stopActiveScroll);
    window.removeEventListener('touchstart', stopActiveScroll);
    window.removeEventListener('keydown', onCancelKey);
    cancelListenersAttached = false;
  }
}

function onCancelKey(e: KeyboardEvent) {
  if (
    e.key === 'ArrowUp' ||
    e.key === 'ArrowDown' ||
    e.key === 'PageUp' ||
    e.key === 'PageDown' ||
    e.key === 'Home' ||
    e.key === 'End' ||
    e.key === ' '
  ) {
    stopActiveScroll();
  }
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

/**
 * Smoothly glides the viewport directly to a full slide frame (top aligned with 0px offset;
 * every slide handles top clearance for the 64px fixed navbar internally).
 * Plays the persistent background video continuously along the journey.
 * Cancels immediately if the user scrolls manually.
 */
export function smoothScrollToId(targetId: string, headerOffset = 0) {
  const cleanId = targetId.replace(/^#/, '');
  const el = document.getElementById(cleanId);
  if (!el) return;

  stopActiveScroll();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startY = window.scrollY;
  const rawTargetY =
    cleanId === 'act-intro'
      ? 0
      : Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset);
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const targetY = Math.min(maxScroll, rawTargetY);
  const distance = targetY - startY;

  if (Math.abs(distance) < 4) return;

  if (prefersReduced) {
    window.scrollTo(0, targetY);
    return;
  }

  // Smooth cinematic slide travel time (~0.75s adjacent slide, up to ~2.1s full film)
  const duration = Math.min(2100, Math.max(750, Math.abs(distance) * 0.36));
  const startTime = performance.now();

  if (!cancelListenersAttached) {
    window.addEventListener('wheel', stopActiveScroll, { passive: true });
    window.addEventListener('touchstart', stopActiveScroll, { passive: true });
    window.addEventListener('keydown', onCancelKey, { passive: true });
    cancelListenersAttached = true;
  }

  const step = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const eased = easeInOutQuart(progress);

    window.scrollTo(0, startY + distance * eased);

    if (progress < 1) {
      activeRafId = window.requestAnimationFrame(step);
    } else {
      stopActiveScroll();
    }
  };

  activeRafId = window.requestAnimationFrame(step);
}
