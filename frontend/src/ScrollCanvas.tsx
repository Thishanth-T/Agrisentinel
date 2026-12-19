import React, { useEffect, useRef } from 'react';

interface ScrollCanvasProps {
  frameCount?: number;
}

export const ScrollCanvas: React.FC<ScrollCanvasProps> = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let animId: number;
    let targetTime = 0;

    const onScroll = () => {
      if (!video.duration || Number.isNaN(video.duration)) return;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const fraction = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      targetTime = fraction * video.duration;
    };

    const tick = () => {
      if (video.readyState >= 2 && Math.abs(video.currentTime - targetTime) > 0.02) {
        video.currentTime += (targetTime - video.currentTime) * 0.2;
      }
      animId = requestAnimationFrame(tick);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    animId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      src="/bg-video.mp4"
      muted
      playsInline
      preload="auto"
      className="fixed inset-0 w-full h-full object-cover pointer-events-none z-0"
    />
  );
};
