import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { soundEngine } from '../../utils/soundEngine';

interface LaptopPortalProps {
  onBackToRoom: () => void;
  onOpenPortfolio: () => void;
  onOpenKeyboard: () => void;
}

const LAPTOP_HAND_IMAGE = '/assets/aistudio/WhatsApp_Image_2026-12-06_at_6.21.15_PM_ae69e914.jpeg';

export const LaptopPortal: React.FC<LaptopPortalProps> = ({
  onBackToRoom,
  onOpenPortfolio,
  onOpenKeyboard,
}) => {
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.32 }}
      aria-label="Laptop Desktop Screen"
      className="relative h-[100dvh] w-full bg-[#F7EFE5] overflow-hidden"
    >
      {/* Subtle floating control to return to 3D Room — zero extra entry button */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-5 z-40">
        <button
          type="button"
          data-testid="back-to-room-from-laptop"
          onClick={() => {
            soundEngine.playClick();
            onBackToRoom();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9]/95 border border-[#E8DED2] text-xs sm:text-sm font-medium text-[#49372D] hover:border-[#344E41] shadow-xs transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#B76E79]" />
          <span>Return to 3D Room</span>
        </button>
      </div>

      {/* Full-viewport Pink Hand Holding Laptop stage (exact 600:1067 proportion) */}
      <div className="relative w-full h-full overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-[54.1%] translate-y-[-21.5%] sm:translate-y-[-24.2%] w-[186vw] sm:w-[min(98vw,calc(100dvh*1.24))] aspect-[600/1067]">
          <img
            src={LAPTOP_HAND_IMAGE}
            alt="Pink gloved hand holding open a silver laptop"
            referrerPolicy="no-referrer"
            style={{
              maskImage:
                'linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)',
            }}
            className="w-full h-full object-fill select-none pointer-events-none"
          />

          {/* Desktop Display with user's LOCKED IN wallpaper clickable to open Portfolio + decorative Appbar */}
          <div
            data-testid="laptop-desktop-screen"
            className="absolute overflow-hidden rounded-[2px] border border-[#49372D]/20 flex flex-col justify-end items-center pb-1.5 select-none bg-[#9F9789]"
            style={{
              left: '29.8%',
              top: '27.2%',
              width: '48.6%',
              height: '18.2%',
            }}
          >
            <button
              type="button"
              data-testid="portfolio-folder-btn"
              aria-label="Open Portfolio"
              title="Click wallpaper to open Portfolio"
              onClick={() => {
                soundEngine.playTransition();
                onOpenPortfolio();
              }}
              className="group absolute inset-0 w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFDF9]"
            >
              <img
                src="/assets/aistudio/image_0f5a6ef2.jpg"
                alt="Locked In study whiteboard desktop background"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] select-none pointer-events-none"
              />
            </button>

            {/* Minimal Translucent Bottom Appbar Only */}
            <div
              data-testid="laptop-appbar"
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto relative z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#49372D]/80 border border-[#FFFDF9]/20 shadow-sm cursor-default"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
                const bg =
                  idx % 3 === 0 ? '#E8BFC5' : idx % 3 === 1 ? '#D4E8D0' : '#FFFDF9';
                return (
                  <span
                    key={idx}
                    style={{ backgroundColor: bg }}
                    className="w-3 h-2.5 sm:w-3.5 sm:h-3 rounded-[2px] opacity-90"
                  />
                );
              })}
            </div>
          </div>

          {/* Interactive Clickable Laptop Keyboard Deck -> Opens 3D Social Keyboard (tightly scoped to keys only) */}
          <button
            type="button"
            data-testid="laptop-keyboard-hotspot"
            aria-label="Open interactive 3D social keyboard"
            onClick={() => {
              soundEngine.playTransition();
              onOpenKeyboard();
            }}
            style={{
              left: '30.7%',
              top: '46.45%',
              width: '47.4%',
              height: '2.45%',
              clipPath: 'polygon(6.6% 0%, 93.4% 0%, 100% 100%, 0% 100%)',
            }}
            className="group absolute bg-transparent hover:bg-[#D4E8D0]/30 focus-visible:outline-none transition-all cursor-pointer"
          >
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity"
            >
              <polygon
                points="6.6,2 93.4,2 99.6,98 0.4,98"
                fill="none"
                stroke="#344E41"
                strokeWidth="3.2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </button>
        </div>
      </div>
    </motion.section>
  );
};
