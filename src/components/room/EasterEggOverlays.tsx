import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { EASTER_EGG_CONFIG } from '../../data/easterEggs';
import type { EasterEggOverlayId } from '../../utils/easterEggLogic';

interface EasterEggOverlaysProps {
  activeOverlay: EasterEggOverlayId | null;
  onClose: () => void;
}

export const EasterEggOverlays: React.FC<EasterEggOverlaysProps> = ({
  activeOverlay,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [activeOverlay]);

  useEffect(() => {
    if (!activeOverlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeOverlay, onClose]);

  const showPolaroidPhoto = Boolean(EASTER_EGG_CONFIG.polaroid.imageUrl) && !photoFailed;

  return (
    <AnimatePresence>
      {activeOverlay && (
        <motion.div
          key="easter-egg-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.01 : 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#2A1F1B]/48"
        >
          {/* 1. SECRET STICKY NOTE REVEAL */}
          {activeOverlay === 'sticky-note' && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Hidden sticky note"
              data-testid="easter-egg-sticky-note-overlay"
              onClick={(e) => e.stopPropagation()}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.72, rotate: -6, rotateX: 38, y: 18 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, rotate: -2, rotateX: 0, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.84, rotate: -4, y: 10 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: 'spring', stiffness: 260, damping: 22 }
              }
              style={{ transformOrigin: '50% 0%' }}
              className="relative w-full max-w-[300px] aspect-square bg-gradient-to-br from-[#FAF0EE] via-[#F7DFE2] to-[#EEC8CE] p-7 shadow-[0_22px_50px_-14px_rgba(45,30,25,0.42)] flex flex-col justify-center items-center text-center"
            >
              {/* Soft adhesive top tape sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-20 h-6 bg-[#FFFDF9]/75 border border-[#E8DED2]/60 rotate-[1.5deg] shadow-xs"
              />

              {/* Curled lower-right paper corner effect */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 w-9 h-9 bg-gradient-to-tl from-[#D5A3AC]/70 via-[#F8E7E9] to-transparent"
              />

              <button
                type="button"
                data-testid="easter-egg-close"
                onClick={onClose}
                aria-label="Close note"
                className="absolute top-3 right-3 w-7 h-7 rounded-full text-[#795548] hover:text-[#49372D] hover:bg-[#FFFDF9]/65 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <p className="font-handwriting text-[28px] sm:text-[31px] leading-[1.28] font-semibold text-[#49372D] select-text">
                {EASTER_EGG_CONFIG.stickyNote.message}
              </p>

              <span
                aria-hidden="true"
                className="mt-4 text-sm text-[#B76E79] opacity-85"
              >
                ♡
              </span>
            </motion.div>
          )}

          {/* 2. HIDDEN BOOKMARK REVEAL */}
          {activeOverlay === 'bookmark' && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Hidden bookmark note"
              data-testid="easter-egg-bookmark-overlay"
              onClick={(e) => e.stopPropagation()}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.85, y: 26, rotate: 3 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, y: 0, rotate: -1 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.9, y: 18 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: 'spring', stiffness: 280, damping: 24 }
              }
              className="relative w-full max-w-[235px] pt-11 pb-16 px-7 bg-gradient-to-b from-[#F5E0E3] via-[#EFCBD1] to-[#E4B7BF] shadow-[0_24px_54px_-14px_rgba(45,30,25,0.44)] text-center flex flex-col items-center"
              style={{
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 89%, 0 100%)',
              }}
            >
              {/* Delicate stitched inner border */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 top-3 bottom-12 border border-dashed border-[#FFFDF9]/70"
              />

              {/* Tiny eyelet ribbon hole */}
              <div
                aria-hidden="true"
                className="w-4 h-4 rounded-full bg-[#3A2D28]/35 border-2 border-[#EBC36B]/85 mb-5"
              />

              <button
                type="button"
                data-testid="easter-egg-close"
                onClick={onClose}
                aria-label="Close bookmark"
                className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full text-[#795548] hover:text-[#49372D] hover:bg-[#FFFDF9]/60 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <p className="font-handwriting text-[23px] leading-[1.35] font-semibold text-[#49372D] select-text">
                {EASTER_EGG_CONFIG.bookmark.note}
              </p>

              <p className="mt-5 font-handwriting text-[17px] text-[#795548]">
                {EASTER_EGG_CONFIG.bookmark.attribution}
              </p>
            </motion.div>
          )}

          {/* 3. HIDDEN POLAROID REVEAL */}
          {activeOverlay === 'polaroid' && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Hidden Polaroid photograph"
              data-testid="easter-egg-polaroid-overlay"
              onClick={(e) => e.stopPropagation()}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.78, rotate: -5, y: 18 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, rotate: 1.2, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.86, rotate: -2, y: 10 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: 'spring', stiffness: 260, damping: 23 }
              }
              className="relative w-full max-w-[330px] bg-[#FCF9F3] p-4 pb-12 shadow-[0_26px_60px_-14px_rgba(25,18,16,0.52)] border border-[#E8DED2]"
            >
              {/* Soft blush washi tape detail at top */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 right-9 w-16 h-5 bg-[#E8BFC5]/82 rotate-[18deg] shadow-xs"
              />

              <button
                type="button"
                data-testid="easter-egg-close"
                onClick={onClose}
                aria-label="Close Polaroid"
                className="absolute -top-3.5 -right-3.5 w-8 h-8 rounded-full bg-[#FFFDF9] border border-[#E8DED2] text-[#49372D] hover:bg-[#F3DDE0] shadow-sm flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-full aspect-[4/4.3] overflow-hidden bg-[#F3DDE0] border border-[#E8DED2]">
                {showPolaroidPhoto ? (
                  <img
                    src={EASTER_EGG_CONFIG.polaroid.imageUrl!}
                    alt={EASTER_EGG_CONFIG.polaroid.caption || 'Personal Polaroid memory'}
                    onError={() => setPhotoFailed(true)}
                    className="w-full h-full object-cover object-[50%_48%]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-b from-[#F3DDE0] via-[#F7EFE5] to-[#D4E8D0] flex flex-col items-center justify-center gap-2 p-6 text-center">
                    <div className="w-14 h-14 rounded-full bg-[#FFFDF9]/75 border border-[#E8DED2]" />
                    <p className="font-handwriting text-xl text-[#795548]">
                      replace with your memory
                    </p>
                  </div>
                )}
              </div>

              {EASTER_EGG_CONFIG.polaroid.caption && (
                <p className="mt-4 font-handwriting text-[23px] leading-none text-center text-[#49372D] select-text">
                  {EASTER_EGG_CONFIG.polaroid.caption}
                </p>
              )}
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
