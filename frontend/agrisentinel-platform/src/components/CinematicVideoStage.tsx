import React, { useEffect, useRef, useState } from 'react';
import { smoothScrollToId } from '../utils/smoothScroll';

/**
 * Persistent Cinematic Background Video Stage
 * -------------------------------------------
 * Uses the user's supplied /media/agrisentinel-scroll.mp4 across the entire page.
 * - ZERO heavy CSS blur/filter or SVG grain overlays (preserves crisp native playback & 60 FPS).
 * - Single idle-sleeping requestAnimationFrame loop (0% CPU when not scrolling).
 * - Coalesces video seeks cleanly while `video.seeking` is true.
 * - Graceful static poster fallback for `prefers-reduced-motion` or decode failure.
 */

const STORY_ACTS = [
  { id: 'act-intro', label: 'Intro' },
  { id: 'act-mission', label: 'Mission' },
  { id: 'act-problem', label: 'Challenge' },
  { id: 'act-solution', label: 'How It Works' },
  { id: 'act-field', label: 'Field View' },
  { id: 'act-risk', label: 'Risk' },
  { id: 'act-voice', label: 'Voice Call' },
  { id: 'act-trust', label: 'Trust' },
  { id: 'act-finale', label: 'Summary' },
];

export const CinematicVideoStage: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLDivElement>(null);
  const actLabelRef = useRef<HTMLSpanElement>(null);
  const activeDotRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const scrim = scrimRef.current;
    const railFill = railFillRef.current;

    let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    let targetProgress = 0;
    let currentProgress = 0;
    let duration = 0;
    let isSeeking = false;
    let seekTimer = 0;
    let pendingTime: number | null = null;
    let rafId = 0;
    let lastActiveIdx = -1;
    let destroyed = false;

    const recalcBounds = () => {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      scheduleFrame();
    };

    const updateActiveAct = () => {
      const anchorY = window.innerHeight * 0.42;
      let idx = 0;
      for (let i = STORY_ACTS.length - 1; i >= 0; i--) {
        const el = document.getElementById(STORY_ACTS[i].id);
        if (el && el.getBoundingClientRect().top <= anchorY) {
          idx = i;
          break;
        }
      }
      if (idx !== lastActiveIdx) {
        lastActiveIdx = idx;
        if (actLabelRef.current) actLabelRef.current.textContent = STORY_ACTS[idx].label;
        activeDotRefs.current.forEach((btn, i) => {
          if (btn) btn.setAttribute('data-active', i === idx ? 'true' : 'false');
        });
      }
    };

    const applyVisualProgress = (progress: number) => {
      if (railFill) railFill.style.transform = `scaleY(${progress})`;
      if (scrim) {
        // Light scrim keeps the video vivid and clear across every slide
        let base = 0.08;
        if (progress > 0.46 && progress < 0.86) base = 0.18;
        else if (progress >= 0.22 && progress <= 0.46) base = 0.12;
        else if (progress >= 0.86) base = 0.14;
        scrim.style.opacity = String(base);
      }
      updateActiveAct();
    };

    const commitVideoSeek = (time: number) => {
      if (!video || duration <= 0 || videoFailed || reducedMotion) return;
      const clamped = Math.min(Math.max(0, time), Math.max(0, duration - 0.04));

      if (isSeeking) {
        pendingTime = clamped;
        return;
      }

      if (Math.abs(video.currentTime - clamped) < 0.025) return;

      isSeeking = true;
      pendingTime = null;
      window.clearTimeout(seekTimer);
      seekTimer = window.setTimeout(() => {
        isSeeking = false;
        if (pendingTime !== null) {
          const next = pendingTime;
          pendingTime = null;
          commitVideoSeek(next);
        }
      }, 220);

      try {
        video.currentTime = clamped;
      } catch {
        isSeeking = false;
      }
    };

    const tick = () => {
      rafId = 0;
      if (destroyed) return;
      const delta = targetProgress - currentProgress;
      if (Math.abs(delta) < 0.0008) {
        currentProgress = targetProgress;
      } else {
        currentProgress += delta * 0.2;
      }
      applyVisualProgress(currentProgress);
      if (duration > 0 && !reducedMotion && !videoFailed) {
        commitVideoSeek(currentProgress * duration);
      }
      if (Math.abs(targetProgress - currentProgress) >= 0.0008) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleFrame = () => {
      if (!rafId && !destroyed) rafId = window.requestAnimationFrame(tick);
    };

    const onScroll = () => {
      targetProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      scheduleFrame();
    };

    const onLoadedMetadata = () => {
      if (video && Number.isFinite(video.duration) && video.duration > 0) {
        duration = video.duration;
        video.pause();
        currentProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        targetProgress = currentProgress;
        applyVisualProgress(currentProgress);
        commitVideoSeek(currentProgress * duration);
      }
    };

    const onSeeked = () => {
      window.clearTimeout(seekTimer);
      isSeeking = false;
      if (pendingTime !== null && !destroyed) {
        const next = pendingTime;
        pendingTime = null;
        commitVideoSeek(next);
      }
    };

    if (video && !reducedMotion) {
      if (video.readyState >= 1 && Number.isFinite(video.duration)) {
        onLoadedMetadata();
      }
      video.addEventListener('loadedmetadata', onLoadedMetadata);
      video.addEventListener('seeked', onSeeked);
    }

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', recalcBounds, { passive: true });
    const ro = new ResizeObserver(recalcBounds);
    ro.observe(document.body);

    return () => {
      destroyed = true;
      window.clearTimeout(seekTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', recalcBounds);
      ro.disconnect();
      if (video) {
        video.removeEventListener('loadedmetadata', onLoadedMetadata);
        video.removeEventListener('seeked', onSeeked);
      }
    };
  }, [reducedMotion, videoFailed]);

  const jumpToAct = (id: string) => {
    smoothScrollToId(id);
  };

  const showVideo = !reducedMotion && !videoFailed;

  return (
    <>
      {/* Persistent Fixed Video Layer — user's own agrisentinel-scroll.mp4 */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0e1410]"
        aria-hidden="true"
      >
        {showVideo ? (
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            style={{ transform: 'translate3d(0,0,0)' }}
            poster="/media/agrisentinel-hero.jpg"
            preload="auto"
            muted
            playsInline
            disablePictureInPicture
            onError={() => setVideoFailed(true)}
          >
            <source src="/media/agrisentinel-scroll.mp4" type="video/mp4" />
          </video>
        ) : (
          <img
            src="/media/agrisentinel-hero.jpg"
            alt=""
            className="h-full w-full object-cover"
          />
        )}

        {/* Light cinematic edge vignette — no filters or grain for maximum clarity */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,20,16,0.34) 0%, rgba(14,20,16,0.03) 34%, rgba(14,20,16,0.06) 68%, rgba(14,20,16,0.50) 100%)',
          }}
        />

        {/* Dynamic scroll-modulated scrim (opacity mutated directly in rAF) */}
        <div
          ref={scrimRef}
          className="absolute inset-0 bg-[#0d130f]"
          style={{ opacity: 0.08 }}
        />
      </div>

      {/* Subtle Vertical Story Progress Rail (Wide Desktop Gutter Only) */}
      <aside
        className="fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-4 2xl:flex"
        aria-label="Story chapters"
      >
        <span
          ref={actLabelRef}
          className="eyebrow text-[10px] tracking-[0.22em] text-[#e7d6ae]"
        >
          Intro
        </span>
        <div className="relative flex flex-col items-center gap-4 py-1">
          <div className="absolute top-0 bottom-0 right-[5px] w-[1px] bg-[#f4efe6]/20" />
          <div
            ref={railFillRef}
            className="absolute top-0 bottom-0 right-[5px] w-[1px] origin-top bg-[#c89b3c]"
            style={{ transform: 'scaleY(0)' }}
          />
          {STORY_ACTS.map((act, i) => (
            <button
              key={act.id}
              ref={(el) => {
                activeDotRefs.current[i] = el;
              }}
              type="button"
              onClick={() => jumpToAct(act.id)}
              data-active={i === 0 ? 'true' : 'false'}
              title={act.label}
              aria-label={`Jump to ${act.label}`}
              className="group relative z-10 flex items-center gap-2 pr-0.5"
            >
              <span className="eyebrow pointer-events-none mr-1 text-[9px] text-[#f4efe6]/0 transition-colors group-hover:text-[#f4efe6]/85">
                {act.label}
              </span>
              <span className="block h-[11px] w-[11px] rounded-full border border-[#f4efe6]/45 bg-[#0f1511]/70 transition-all group-data-[active=true]:scale-125 group-data-[active=true]:border-[#c89b3c] group-data-[active=true]:bg-[#c89b3c]" />
            </button>
          ))}
        </div>
      </aside>
    </>
  );
};
