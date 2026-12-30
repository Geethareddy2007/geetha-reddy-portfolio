import React, { useEffect } from 'react';
import { ArrowLeft, Disc3, Music2, X } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  DEFAULT_MUSIC_ENTRIES,
  MUSIC_CORNER_SUBTITLE,
  MUSIC_CORNER_TITLE,
} from '../../data/musicCorner';

interface MusicCornerOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MusicCornerOverlay: React.FC<MusicCornerOverlayProps> = ({ isOpen, onClose }) => {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="music-corner-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Music Corner"
          data-testid="music-corner-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2A1E19]/65 backdrop-blur-[6px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.22 }}
          onClick={onClose}
        >
          <motion.div
            className="relative w-full max-w-2xl rounded-2xl overflow-hidden bg-[#FFFDF9] border-[6px] border-[#49372D] shadow-2xl"
            initial={reducedMotion ? undefined : { opacity: 0, scale: 0.94, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dark Espresso Top Frame */}
            <div className="flex items-center justify-between px-5 py-3 bg-[#49372D] text-[#F7EFE5]">
              <button
                type="button"
                data-testid="music-corner-close"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFDF9]/15 hover:bg-[#B76E79] text-[#F7EFE5] text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to room</span>
              </button>
              <button
                type="button"
                aria-label="Close music corner"
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-[#FFFDF9]/12 hover:bg-[#FFFDF9]/25 text-[#F7EFE5] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Turntable-Inspired Body */}
            <div className="p-5 sm:p-7 bg-[#FFFDF9]">
              <div className="flex flex-col sm:flex-row items-center gap-5 mb-6 pb-5 border-b border-[#E8DED2]">
                {/* Blush-Pink Vinyl Disc Emblem matching uploaded reference */}
                <div className="relative w-28 h-28 shrink-0 rounded-full bg-gradient-to-br from-[#F7D7DC] via-[#E8BFC5] to-[#D99DA8] border border-[#E8BFC5] shadow-md flex items-center justify-center">
                  <div
                    className={`w-full h-full rounded-full flex items-center justify-center ${
                      reducedMotion ? '' : 'animate-[spin_10s_linear_infinite]'
                    }`}
                    style={{
                      backgroundImage:
                        'repeating-radial-gradient(circle, rgba(255,253,249,0.22) 0px, rgba(255,253,249,0.22) 1px, transparent 1px, transparent 5px)',
                    }}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#FFFDF9] border border-[#B76E79]/35 flex items-center justify-center shadow-inner">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#A68A78]" />
                    </div>
                  </div>
                </div>

                <div className="text-center sm:text-left">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B76E79] mb-1">
                    <Music2 className="w-3.5 h-3.5" />
                    <span>Wall Turntable Display</span>
                  </p>
                  <h2 className="text-lg sm:text-xl font-bold text-[#49372D] tracking-wide">
                    {MUSIC_CORNER_TITLE}
                  </h2>
                  <p
                    className="text-xl text-[#795548] mt-1 leading-snug"
                    style={{ fontFamily: '"Caveat", Georgia, serif' }}
                  >
                    {MUSIC_CORNER_SUBTITLE}
                  </p>
                </div>
              </div>

              {/* Clean list showing only the names */}
              <div className="space-y-2.5 max-h-[44dvh] overflow-y-auto pr-1">
                {DEFAULT_MUSIC_ENTRIES.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[#E8DED2] bg-[#F7EFE5]/60 px-4 py-3 flex items-center gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center border border-[#FFFDF9]"
                      style={{ backgroundColor: entry.accentHex }}
                    >
                      <Disc3 className="w-4 h-4 text-[#FFFDF9]" />
                    </span>
                    <p className="text-sm font-semibold text-[#49372D] truncate">
                      {entry.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
