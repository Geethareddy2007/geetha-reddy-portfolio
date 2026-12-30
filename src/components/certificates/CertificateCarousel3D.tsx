import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { CERTIFICATES, type CertificateItem } from '../../data/certificates';
import {
  getCarouselCardTransform,
  getCircularOffset,
  wrapCarouselIndex,
} from '../../utils/portfolioLogic';
import { soundEngine } from '../../utils/soundEngine';

const CertificateImage: React.FC<{
  cert: CertificateItem;
  eager?: boolean;
  large?: boolean;
}> = ({ cert, eager = false, large = false }) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center bg-[#fffaf8] overflow-hidden ${
        large ? 'rounded-xl border border-[#ffe4ec] p-2 sm:p-3' : 'rounded-lg border border-[#f5e3e8] p-1.5'
      }`}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#fff5f8] via-[#fffdf9] to-[#edf7f1] animate-pulse"
        />
      )}
      <img
        src={cert.imagePath}
        alt={`${cert.title} — ${cert.organization}`}
        width={cert.width}
        height={cert.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
        className={`relative z-10 w-full h-full object-contain select-none transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

export const CertificateCarousel3D: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [enlargedIndex, setEnlargedIndex] = useState<number | null>(null);
  const dragStartX = useRef<number | null>(null);
  const draggedEnough = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const total = CERTIFICATES.length;
  const activeCert = CERTIFICATES[activeIndex];
  const enlargedCert = enlargedIndex !== null ? CERTIFICATES[enlargedIndex] : null;

  const stepTo = useCallback(
    (nextIdx: number) => {
      soundEngine.playClick();
      setActiveIndex(wrapCarouselIndex(nextIdx, total));
    },
    [total]
  );

  const stepModalTo = useCallback(
    (nextIdx: number) => {
      const wrapped = wrapCarouselIndex(nextIdx, total);
      soundEngine.playClick();
      setActiveIndex(wrapped);
      setEnlargedIndex(wrapped);
    },
    [total]
  );

  useEffect(() => {
    if (enlargedIndex === null) return;
    closeButtonRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundEngine.playClick();
        setEnlargedIndex(null);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepModalTo(enlargedIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepModalTo(enlargedIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enlargedIndex, stepModalTo]);

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepTo(activeIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepTo(activeIndex + 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      soundEngine.playClick();
      setEnlargedIndex(activeIndex);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStartX.current = e.clientX;
    draggedEnough.current = false;
    pointerIdRef.current = e.pointerId;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null || pointerIdRef.current !== e.pointerId) return;
    const delta = e.clientX - dragStartX.current;
    if (Math.abs(delta) > 52) {
      draggedEnough.current = true;
      stepTo(delta < 0 ? activeIndex + 1 : activeIndex - 1);
      dragStartX.current = e.clientX;
    }
  };

  const handlePointerUp = () => {
    dragStartX.current = null;
    pointerIdRef.current = null;
  };

  return (
    <div className="w-full">
      {/* 3D Perspective Carousel Stage */}
      <div
        role="region"
        aria-label="3D Certificates Carousel"
        aria-roledescription="carousel"
        tabIndex={0}
        onKeyDown={handleStageKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative h-[340px] sm:h-[395px] md:h-[420px] w-full overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#296a3f] rounded-2xl"
        style={{ perspective: '1250px' }}
      >
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {CERTIFICATES.map((cert, index) => {
            const offset = getCircularOffset(index, activeIndex, total);
            const visual = getCarouselCardTransform(offset, 250);
            if (!visual.visible) return null;
            const isNear = Math.abs(offset) <= 1;

            return (
              <div
                key={cert.id}
                style={{
                  position: 'absolute',
                  width: 'min(82vw, 336px)',
                  transform: `translateX(${visual.translateX}px) translateZ(${visual.translateZ}px) rotateY(${visual.rotateY}deg) scale(${visual.scale})`,
                  opacity: visual.opacity,
                  zIndex: visual.zIndex,
                  transition: 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1), opacity 280ms ease',
                  willChange: 'transform, opacity',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (draggedEnough.current) {
                      draggedEnough.current = false;
                      return;
                    }
                    if (visual.isCenter) {
                      soundEngine.playClick();
                      setEnlargedIndex(index);
                    } else {
                      stepTo(index);
                    }
                  }}
                  aria-label={
                    visual.isCenter
                      ? `Enlarge certificate: ${cert.title} by ${cert.organization}`
                      : `Select certificate: ${cert.title} by ${cert.organization}`
                  }
                  className={`w-full text-left rounded-xl bg-white p-3.5 sm:p-4 border transition-colors cursor-pointer ${
                    visual.isCenter
                      ? 'border-[#296a3f] shadow-[0_18px_40px_rgba(50,50,93,0.16)]'
                      : 'border-[#ffdce5] shadow-md hover:border-[#f3a4b5]'
                  }`}
                >
                  <div className="aspect-[4/3] w-full mb-3">
                    <CertificateImage cert={cert} eager={isNear} />
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#d77daa] truncate">
                        {cert.organization} · {cert.track}
                      </p>
                      <h3 className="text-sm sm:text-base font-bold text-[#32325d] truncate mt-0.5">
                        {cert.title}
                      </h3>
                    </div>
                    {visual.isCenter && (
                      <span
                        aria-hidden="true"
                        className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#d4f5e9] text-[#064e3b]"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Carousel Controls & Active Counter */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#ffe4ec] pt-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#525f7f] truncate">
            <span className="font-mono-code text-[#32325d] font-semibold">
              {String(activeIndex + 1).padStart(2, '0')} / {total}
            </span>
            <span className="mx-2">·</span>
            <span>
              {activeCert.organization} — {activeCert.title}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => stepTo(activeIndex - 1)}
            aria-label="Previous certificate"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white border border-[#ffdce5] text-[#32325d] hover:border-[#064e3b] hover:bg-[#fff5f8] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setEnlargedIndex(activeIndex);
            }}
            className="px-4 py-2 rounded-lg bg-[#FFD1DC] border border-[#f7a0a0] text-xs font-semibold text-[#212529] hover:bg-[#ffc0ca] transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            View Full Certificate
          </button>

          <button
            type="button"
            onClick={() => stepTo(activeIndex + 1)}
            aria-label="Next certificate"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white border border-[#ffdce5] text-[#32325d] hover:border-[#064e3b] hover:bg-[#fff5f8] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Enlarged Lightbox Modal */}
      {enlargedCert && enlargedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${enlargedCert.title} by ${enlargedCert.organization} certificate preview`}
          className="fixed inset-0 z-50 bg-[#32325d]/80 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setEnlargedIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-2xl border border-[#ffdce5]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#d77daa]">
                  {enlargedCert.organization} · {enlargedCert.track}
                </p>
                <h3 className="text-lg sm:text-xl font-bold text-[#32325d] mt-0.5">
                  {enlargedCert.title}
                </h3>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setEnlargedIndex(null);
                }}
                aria-label="Close certificate preview"
                className="shrink-0 w-9 h-9 rounded-lg bg-[#FFD1DC] text-[#212529] hover:bg-[#ffc0ca] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full h-[58vh] sm:h-[66vh] min-h-[260px]">
              <CertificateImage cert={enlargedCert} eager large />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-[#ffe4ec]">
              <p className="text-xs font-medium text-[#525f7f]">
                <span className="font-mono-code text-[#32325d] font-semibold">
                  {String(enlargedIndex + 1).padStart(2, '0')} / {total}
                </span>
                <span className="hidden sm:inline"> · Use arrow keys or Esc</span>
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepModalTo(enlargedIndex - 1)}
                  aria-label="Previous certificate in preview"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#ffdce5] text-xs font-semibold text-[#32325d] hover:border-[#064e3b] hover:bg-[#fff5f8] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepModalTo(enlargedIndex + 1)}
                  aria-label="Next certificate in preview"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#ffdce5] text-xs font-semibold text-[#32325d] hover:border-[#064e3b] hover:bg-[#fff5f8] transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
