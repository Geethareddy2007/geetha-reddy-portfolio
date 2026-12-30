import React from 'react';
import { Code2, FileText, Github, Globe, Instagram, Linkedin, Mail, Terminal } from 'lucide-react';
import { SOCIAL_LINKS } from '../../data/social-links';
import { soundEngine } from '../../utils/soundEngine';

interface CircularSocialLinksProps {
  onResumeClick?: () => void;
  onEmailClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  includeCodingHandles?: boolean;
}

const BUTTON_STYLES: Record<string, string> = {
  email: 'bg-white text-[#212529] hover:bg-[#fff5f8]',
  linkedin: 'bg-[#1DA1F2] text-white hover:bg-[#1a91da]',
  github: 'bg-[#222222] text-white hover:bg-[#111111]',
  instagram: 'bg-[#E4405F] text-white hover:bg-[#d6294b]',
  leetcode: 'bg-[#FFA116] text-white hover:bg-[#e58e0d]',
  hackerrank: 'bg-[#059669] text-white hover:bg-[#047857]',
  guvi: 'bg-[#09D15E] text-white hover:bg-[#07b652]',
};

const renderIcon = (id: string) => {
  switch (id) {
    case 'email':
      return <Mail className="w-4 h-4" />;
    case 'linkedin':
      return <Linkedin className="w-4 h-4" />;
    case 'github':
      return <Github className="w-4 h-4" />;
    case 'instagram':
      return <Instagram className="w-4 h-4" />;
    case 'leetcode':
      return <Code2 className="w-4 h-4" />;
    case 'hackerrank':
      return <Terminal className="w-4 h-4" />;
    case 'guvi':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
          <path
            d="M16.5 8.3A6 6 0 1 0 17.8 13H12.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17.8 13v3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return <Globe className="w-4 h-4" />;
  }
};

export const CircularSocialLinks: React.FC<CircularSocialLinksProps> = ({
  onResumeClick,
  onEmailClick,
  includeCodingHandles = false,
}) => {
  const orderedIds = includeCodingHandles
    ? ['email', 'linkedin', 'github', 'instagram', 'leetcode', 'hackerrank', 'guvi']
    : ['email', 'linkedin', 'github', 'instagram'];

  const items = orderedIds
    .map((id) => SOCIAL_LINKS.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => {
        const useContactEmailHandler = item.id === 'email' && Boolean(onEmailClick);
        const openInNewTab = item.isExternal;
        return (
          <a
            key={item.id}
            href={item.url}
            target={openInNewTab ? '_blank' : undefined}
            rel={openInNewTab ? 'noopener noreferrer' : undefined}
            aria-label={item.label}
            title={`${item.label}: ${item.handle}`}
            onClick={(e) => {
              if (useContactEmailHandler && onEmailClick) {
                onEmailClick(e);
              } else {
                soundEngine.playClick();
              }
            }}
            className={`inline-flex items-center justify-center w-10 h-10 rounded-full shadow-[0_4px_10px_rgba(0,0,0,0.14)] transition-transform duration-150 hover:-translate-y-0.5 ${
              BUTTON_STYLES[item.id] ?? 'bg-white text-[#212529]'
            }`}
          >
            {renderIcon(item.id)}
          </a>
        );
      })}

      {onResumeClick && (
        <button
          type="button"
          onClick={onResumeClick}
          aria-label="Resume PDF"
          title="Download Resume PDF"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#FB6340] text-white shadow-[0_4px_10px_rgba(0,0,0,0.14)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#ea522e] cursor-pointer"
        >
          <FileText className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
