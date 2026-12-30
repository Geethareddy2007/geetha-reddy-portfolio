import React, { useEffect, useState } from 'react';
import { ArrowLeft, Pin, X } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  VISION_AFFIRMATION,
  VISION_PIN_ITEMS,
  VISION_THEMES,
  type VisionPinItem,
  type VisionThemeId,
} from '../../data/visionBoard';
import { VISION_BOARD_IMAGES } from '../../data/visionBoardImages';

interface VisionBoardOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VisionBoardOverlay: React.FC<VisionBoardOverlayProps> = ({ isOpen, onClose }) => {
  const reducedMotion = useReducedMotion();
  const [selectedTheme, setSelectedTheme] = useState<VisionThemeId | 'all'>('all');
  const [selectedPin, setSelectedPin] = useState<VisionPinItem | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedPin(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedPin) setSelectedPin(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, selectedPin, onClose]);

  const visibleItems =
    selectedTheme === 'all'
      ? VISION_PIN_ITEMS
      : VISION_PIN_ITEMS.filter((item) => item.theme === selectedTheme);

  const getThemeLabel = (theme: VisionThemeId) =>
    VISION_THEMES.find((t) => t.id === theme)?.label ?? theme;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="vision-board-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Personal Vision Board"
          data-testid="vision-board-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#2A1E19]/65 backdrop-blur-[6px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.24 }}
          onClick={onClose}
        >
          <motion.div
            className="relative w-full max-w-5xl max-h-[90dvh] flex flex-col rounded-2xl overflow-hidden border-[10px] border-[#795548] shadow-2xl"
            style={{
              backgroundColor: '#C69F7D',
              backgroundImage:
                'radial-gradient(rgba(73,55,45,0.12) 1px, transparent 1px), radial-gradient(rgba(255,253,249,0.16) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
              backgroundPosition: '0 0, 9px 9px',
            }}
            initial={reducedMotion ? undefined : { opacity: 0, scale: 0.94, y: 14 }}
            animate={reducedMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 bg-[#49372D]/90 text-[#F7EFE5]">
              <button
                type="button"
                data-testid="vision-board-close"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFDF9]/15 hover:bg-[#B76E79] text-[#F7EFE5] text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to room</span>
              </button>

              <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#F3DDE0]">
                Personal Vision Board
              </p>

              <button
                type="button"
                aria-label="Close vision board"
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-[#FFFDF9]/12 hover:bg-[#FFFDF9]/25 text-[#F7EFE5] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Corkboard Canvas */}
            <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
              {/* Centerpiece Main Affirmation Note */}
              <div className="flex justify-center mb-5">
                <div
                  className="relative px-7 py-4 sm:px-10 sm:py-5 rounded-sm bg-[#F3DDE0] shadow-md border border-[#E8BFC5]"
                  style={{ transform: 'rotate(-1.2deg)' }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#B76E79] shadow-sm border-2 border-[#FFFDF9]/70 flex items-center justify-center"
                  >
                    <Pin className="w-2.5 h-2.5 text-[#FFFDF9]" />
                  </span>
                  <p
                    className="text-2xl sm:text-4xl font-bold text-[#49372D] text-center tracking-wide leading-tight"
                    style={{ fontFamily: '"Caveat", Georgia, serif' }}
                  >
                    {VISION_AFFIRMATION}
                  </p>
                </div>
              </div>

              {/* Subtle Theme Filter Tabs */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-6">
                <button
                  type="button"
                  onClick={() => setSelectedTheme('all')}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider transition-colors cursor-pointer ${
                    selectedTheme === 'all'
                      ? 'bg-[#344E41] text-[#F7EFE5]'
                      : 'bg-[#FFFDF9]/90 text-[#49372D] hover:bg-[#F3DDE0]'
                  }`}
                >
                  ALL DREAMS
                </button>
                {VISION_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedTheme(theme.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider transition-colors cursor-pointer ${
                      selectedTheme === theme.id
                        ? 'bg-[#344E41] text-[#F7EFE5]'
                        : 'bg-[#FFFDF9]/90 text-[#49372D] hover:bg-[#F3DDE0]'
                    }`}
                  >
                    {theme.label}
                  </button>
                ))}
              </div>

              {/* Pinned Polaroids & Handwritten Notes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {visibleItems.map((item) => {
                  const imgSrc = item.imageKey ? VISION_BOARD_IMAGES[item.imageKey] : null;
                  const tiltDeg = (item.rotation * 180) / Math.PI;
                  const isWashi = item.tapeStyle.startsWith('washi');

                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`vision-pin-${item.id}`}
                      onClick={() => setSelectedPin(item)}
                      className="group relative text-left p-3 pb-4 rounded-[3px] shadow-md hover:shadow-xl transition-transform duration-200 hover:-translate-y-1 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#344E41]"
                      style={{
                        backgroundColor: item.cardTint,
                        transform: `rotate(${(tiltDeg * 0.45).toFixed(2)}deg)`,
                      }}
                    >
                      {/* Pushpin or Washi Tape */}
                      {isWashi ? (
                        <span
                          aria-hidden="true"
                          className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 rounded-[2px] opacity-85 shadow-sm"
                          style={{
                            backgroundColor:
                              item.tapeStyle === 'washi-sage' ? '#A3B18A' : '#E8BFC5',
                            transform: 'translateX(-50%) rotate(-3deg)',
                          }}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="absolute -top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full shadow-sm border border-[#FFFDF9]/80"
                          style={{
                            backgroundColor:
                              item.tapeStyle === 'pushpin-sage'
                                ? '#344E41'
                                : item.tapeStyle === 'pushpin-gold'
                                  ? '#D5A956'
                                  : item.tapeStyle === 'clip'
                                    ? '#795548'
                                    : '#B76E79',
                          }}
                        />
                      )}

                      {imgSrc ? (
                        <div className="aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-[#E8DED2] mb-2.5 border border-[#49372D]/10">
                          <img
                            src={imgSrc}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                      ) : (
                        <div className="min-h-[112px] p-3 mb-2 rounded-[2px] border border-dashed border-[#795548]/35 flex flex-col justify-between bg-[#FFFDF9]/45">
                          <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#795548]">
                            {getThemeLabel(item.theme)}
                          </p>
                          <p
                            className="text-xl leading-snug text-[#49372D] my-2"
                            style={{ fontFamily: '"Caveat", Georgia, serif' }}
                          >
                            {item.kind === 'stamp'
                              ? 'Paris • London • New York • Aurora • Kyoto • Everywhere'
                              : item.caption}
                          </p>
                        </div>
                      )}

                      <div className="px-0.5">
                        <p className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#B76E79]">
                          {getThemeLabel(item.theme)}
                        </p>
                        <h3 className="text-sm font-semibold text-[#49372D] mt-0.5">
                          {item.title}
                        </h3>
                        <p
                          className="text-lg text-[#795548] leading-tight mt-0.5"
                          style={{ fontFamily: '"Caveat", Georgia, serif' }}
                        >
                          {item.caption}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subtle Detail Card Modal for Individual Pinned Item */}
            <AnimatePresence>
              {selectedPin && (
                <motion.div
                  key="pin-detail"
                  className="absolute inset-0 z-10 flex items-center justify-center p-4 bg-[#2A1E19]/65"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSelectedPin(null)}
                >
                  <motion.div
                    className="relative w-full max-w-md rounded-xl p-5 sm:p-6 bg-[#FFFDF9] border border-[#E8DED2] shadow-2xl"
                    initial={reducedMotion ? undefined : { opacity: 0, scale: 0.94, y: 12 }}
                    animate={reducedMotion ? undefined : { opacity: 1, scale: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, scale: 0.95 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label="Close note"
                      onClick={() => setSelectedPin(null)}
                      className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-[#795548] hover:bg-[#F3DDE0] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#B76E79] mb-1">
                      {getThemeLabel(selectedPin.theme)}
                    </p>
                    <h4 className="text-lg font-semibold text-[#49372D] mb-3 pr-6">
                      {selectedPin.title}
                    </h4>

                    {selectedPin.imageKey && (
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#E8DED2] mb-4 border border-[#E8DED2]">
                        <img
                          src={VISION_BOARD_IMAGES[selectedPin.imageKey]}
                          alt={selectedPin.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <p
                      className="text-2xl text-[#49372D] leading-snug mb-2"
                      style={{ fontFamily: '"Caveat", Georgia, serif' }}
                    >
                      &ldquo;{selectedPin.caption}&rdquo;
                    </p>
                    <p className="text-sm text-[#795548] leading-relaxed">
                      {selectedPin.note}
                    </p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
