import React from 'react';
import type { GuestbookSticker } from '../../utils/guestbookLogic';

export const STICKER_META: Record<
  GuestbookSticker,
  { label: string }
> = {
  none: { label: 'Plain' },
  heart: { label: 'Heart' },
  star: { label: 'Star' },
  sparkle: { label: 'Sparkle' },
  flower: { label: 'Blossom' },
  ribbon: { label: 'Bow' },
};

export const StickerIcon: React.FC<{
  sticker: GuestbookSticker;
  className?: string;
}> = ({ sticker, className = 'w-6 h-6' }) => {
  if (sticker === 'none') return null;

  if (sticker === 'heart') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path
          d="M16 27.5 C16 27.5 4.5 20.2 4.5 11.8 C4.5 7.9 7.6 5 11.2 5 C13.5 5 15.1 6.2 16 7.7 C16.9 6.2 18.5 5 20.8 5 C24.4 5 27.5 7.9 27.5 11.8 C27.5 20.2 16 27.5 16 27.5 Z"
          fill="#FF8AB3"
          stroke="#B76E79"
          strokeWidth="1.6"
        />
        <ellipse cx="10.2" cy="10.2" rx="2.1" ry="1.2" transform="rotate(-25 10.2 10.2)" fill="#FFFDF9" opacity="0.78" />
      </svg>
    );
  }

  if (sticker === 'star') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path
          d="M16 3.5 L19.6 11.2 L28 12.2 L21.8 18 L23.5 26.4 L16 22.2 L8.5 26.4 L10.2 18 L4 12.2 L12.4 11.2 Z"
          fill="#FFD97D"
          stroke="#B76E79"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (sticker === 'sparkle') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <path
          d="M16 3 C16.9 11.2 20.8 15.1 29 16 C20.8 16.9 16.9 20.8 16 29 C15.1 20.8 11.2 16.9 3 16 C11.2 15.1 15.1 11.2 16 3 Z"
          fill="#F3DDE0"
          stroke="#D77DAA"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="7.5" r="2" fill="#A3B18A" />
      </svg>
    );
  }

  if (sticker === 'flower') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <circle cx="16" cy="8.5" r="4.8" fill="#FFD1DC" stroke="#B76E79" strokeWidth="1.3" />
        <circle cx="23.2" cy="13.8" r="4.8" fill="#FFD1DC" stroke="#B76E79" strokeWidth="1.3" />
        <circle cx="20.4" cy="22.2" r="4.8" fill="#FFD1DC" stroke="#B76E79" strokeWidth="1.3" />
        <circle cx="11.6" cy="22.2" r="4.8" fill="#FFD1DC" stroke="#B76E79" strokeWidth="1.3" />
        <circle cx="8.8" cy="13.8" r="4.8" fill="#FFD1DC" stroke="#B76E79" strokeWidth="1.3" />
        <circle cx="16" cy="16" r="4" fill="#FFE8A3" stroke="#B76E79" strokeWidth="1.3" />
      </svg>
    );
  }

  // ribbon / bow
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M15 15 C10 10 4.5 9.5 4.5 15 C4.5 20.5 10 20 15 15 Z"
        fill="#E8BFC5"
        stroke="#B76E79"
        strokeWidth="1.5"
      />
      <path
        d="M17 15 C22 10 27.5 9.5 27.5 15 C27.5 20.5 22 20 17 15 Z"
        fill="#E8BFC5"
        stroke="#B76E79"
        strokeWidth="1.5"
      />
      <path d="M14.2 17 L9.5 27.5 L13.2 25.5 L15.6 17.5 Z" fill="#D77DAA" />
      <path d="M17.8 17 L22.5 27.5 L18.8 25.5 L16.4 17.5 Z" fill="#D77DAA" />
      <circle cx="16" cy="15" r="3" fill="#FFFDF9" stroke="#B76E79" strokeWidth="1.5" />
    </svg>
  );
};
