import React, { useEffect, useRef, useState } from 'react';
import lottie, { type AnimationItem } from 'lottie-web';

interface DisplayLottieProps {
  animationPath: string;
  ariaLabel?: string;
  className?: string;
}

export const DisplayLottie: React.FC<DisplayLottieProps> = ({
  animationPath,
  ariaLabel = 'Animated developer illustration',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let anim: AnimationItem | null = null;
    let cancelled = false;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    fetch(animationPath)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((animationData) => {
        if (cancelled || !containerRef.current) return;
        anim = lottie.loadAnimation({
          container: containerRef.current,
          renderer: 'svg',
          loop: !prefersReduced,
          autoplay: !prefersReduced,
          animationData,
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });

    return () => {
      cancelled = true;
      anim?.destroy();
    };
  }, [animationPath]);

  if (loadFailed) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className={`w-full max-w-[360px] mx-auto aspect-square rounded-full bg-[#FFD1DC]/35 border border-[#ffc0ca] flex items-center justify-center text-sm font-medium text-[#064e3b] ${className}`}
      >
        {ariaLabel}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      className={`w-full max-w-[440px] mx-auto ${className}`}
    />
  );
};
