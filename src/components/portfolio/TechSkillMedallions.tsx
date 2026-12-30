import React from 'react';

export interface TechMedallionItem {
  id: string;
  label: string;
  renderIcon: () => React.ReactNode;
}

export const TECH_MEDALLIONS: TechMedallionItem[] = [
  {
    id: 'python',
    label: 'Python',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <path
          fill="#3776AB"
          d="M15.88 3C9.6 3 10.02 5.72 10.02 5.72l.01 2.82h5.98v.85H7.65S3.6 8.93 3.6 15.16c0 6.23 3.53 6 3.53 6h2.1v-2.88s-.11-3.53 3.47-3.53h5.97s3.36.05 3.36-3.25V6.05S22.54 3 15.88 3Zm-3.32 1.77a1.08 1.08 0 1 1 0 2.16 1.08 1.08 0 0 1 0-2.16Z"
        />
        <path
          fill="#FFD43B"
          d="M16.12 29c6.28 0 5.86-2.72 5.86-2.72l-.01-2.82h-5.98v-.85h8.36s4.05.46 4.05-5.77c0-6.23-3.53-6-3.53-6h-2.1v2.88s.11 3.53-3.47 3.53h-5.97s-3.36-.05-3.36 3.25v5.45S9.46 29 16.12 29Zm3.32-1.77a1.08 1.08 0 1 1 0-2.16 1.08 1.08 0 0 1 0 2.16Z"
        />
      </svg>
    ),
  },
  {
    id: 'java',
    label: 'Java',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <path
          fill="#E76F00"
          d="M12.2 21.8s-1.2.7.85.94c2.48.28 3.75.24 6.48-.28 0 0 .72.45 1.72.84-6.11 2.62-13.84-.15-9.05-1.5Zm-.74-3.38s-1.35 1 .71 1.21c2.65.27 4.74.3 8.37-.4 0 0 .5.5 1.28.78-7.4 2.16-15.64.17-10.36-1.59Z"
        />
        <path
          fill="#5382A1"
          d="M17.5 13.4c1.5 1.72-.4 3.27-.4 3.27s3.82-1.97 2.07-4.44c-1.64-2.3-2.9-3.44 3.92-7.38 0 0-10.7 2.67-5.59 8.55Z"
        />
        <path
          fill="#E76F00"
          d="M24.2 24.9s.89.73-.98 1.3c-3.55 1.08-14.78 1.4-17.9.04-1.12-.49.98-1.17 1.64-1.31.69-.15 1.08-.12 1.08-.12-1.25-.88-8.05 1.73-3.46 2.47 12.53 2.03 22.84-.91 19.62-2.38Z"
        />
      </svg>
    ),
  },
  {
    id: 'c',
    label: 'C',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <polygon fill="#00599C" points="16,3 27.3,9.5 27.3,22.5 16,29 4.7,22.5 4.7,9.5" />
        <path
          fill="#FFFFFF"
          d="M16 10.2a5.8 5.8 0 1 0 5.02 8.7l-2.6-1.5a2.8 2.8 0 1 1 0-2.8l2.6-1.5A5.8 5.8 0 0 0 16 10.2Z"
        />
      </svg>
    ),
  },
  {
    id: 'ai-ml',
    label: 'AI / Machine Learning',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <circle cx="16" cy="16" r="12" fill="#FFF0F5" stroke="#D77DAA" strokeWidth="1.8" />
        <circle cx="11" cy="12" r="2" fill="#296a3f" />
        <circle cx="21" cy="12" r="2" fill="#296a3f" />
        <circle cx="16" cy="16" r="2.3" fill="#D77DAA" />
        <circle cx="11" cy="21" r="2" fill="#296a3f" />
        <circle cx="21" cy="21" r="2" fill="#296a3f" />
        <path
          d="M11 12 L16 16 L21 12 M11 21 L16 16 L21 21"
          stroke="#32325d"
          strokeWidth="1.4"
          fill="none"
        />
      </svg>
    ),
  },
  {
    id: 'iot',
    label: 'Internet of Things (IoT)',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <rect x="9" y="9" width="14" height="14" rx="3" fill="#296a3f" />
        <rect x="12.5" y="12.5" width="7" height="7" rx="1.2" fill="#FFD1DC" />
        <path
          d="M13 5v4M19 5v4M13 23v4M19 23v4M5 13h4M5 19h4M23 13h4M23 19h4"
          stroke="#2dce89"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'quantum',
    label: 'Quantum Computing',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <ellipse
          cx="16"
          cy="16"
          rx="11.5"
          ry="4.8"
          transform="rotate(30 16 16)"
          fill="none"
          stroke="#5e72e4"
          strokeWidth="1.8"
        />
        <ellipse
          cx="16"
          cy="16"
          rx="11.5"
          ry="4.8"
          transform="rotate(-30 16 16)"
          fill="none"
          stroke="#D77DAA"
          strokeWidth="1.8"
        />
        <ellipse
          cx="16"
          cy="16"
          rx="11.5"
          ry="4.8"
          transform="rotate(90 16 16)"
          fill="none"
          stroke="#2dce89"
          strokeWidth="1.8"
        />
        <circle cx="16" cy="16" r="2.6" fill="#32325d" />
      </svg>
    ),
  },
  {
    id: 'react',
    label: 'Web & React',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <circle cx="16" cy="16" r="2.6" fill="#61DAFB" />
        <ellipse cx="16" cy="16" rx="12" ry="4.5" fill="none" stroke="#61DAFB" strokeWidth="1.6" />
        <ellipse
          cx="16"
          cy="16"
          rx="12"
          ry="4.5"
          transform="rotate(60 16 16)"
          fill="none"
          stroke="#61DAFB"
          strokeWidth="1.6"
        />
        <ellipse
          cx="16"
          cy="16"
          rx="12"
          ry="4.5"
          transform="rotate(120 16 16)"
          fill="none"
          stroke="#61DAFB"
          strokeWidth="1.6"
        />
      </svg>
    ),
  },
  {
    id: 'mern',
    label: 'MERN Stack',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
        <path fill="#13AA52" d="M16 4c2.8 4.4 5 8.1 5 12.2A5 5 0 0 1 16 21a5 5 0 0 1-5-4.8C11 12.1 13.2 8.4 16 4Z" />
        <path fill="#064e3b" d="M15.4 20.5h1.2V28h-1.2z" />
      </svg>
    ),
  },
  {
    id: 'github',
    label: 'GitHub',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="w-6 h-6 text-[#24292e]" fill="currentColor" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
      </svg>
    ),
  },
];

export const TechSkillMedallions: React.FC = () => {
  return (
    <div className="flex flex-wrap justify-center gap-3 mb-6">
      {TECH_MEDALLIONS.map((item) => (
        <div key={item.id} className="group relative">
          <div
            tabIndex={0}
            aria-label={item.label}
            className="w-14 h-14 rounded-full bg-white shadow-[0_6px_18px_rgba(50,50,93,0.12)] border border-[#ffe4ec] flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-1 group-hover:shadow-[0_10px_24px_rgba(215,125,170,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]"
          >
            {item.renderIcon()}
          </div>
          <span
            role="tooltip"
            className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-20 px-2.5 py-1 rounded-md bg-[#32325d] text-white text-[11px] font-medium whitespace-nowrap shadow-md"
          >
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
};
