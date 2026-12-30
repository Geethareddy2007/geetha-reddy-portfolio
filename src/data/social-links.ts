export interface SocialLinkItem {
  id: 'instagram' | 'linkedin' | 'github' | 'leetcode' | 'hackerrank' | 'guvi' | 'email';
  label: string;
  handle: string;
  url: string;
  isExternal: boolean;
  keyCapLabel: string;
  accentHex: string;
  keyDescription: string;
}

export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@geetha_reddy_____',
    url: 'https://www.instagram.com/geetha_reddy_____/',
    isExternal: true,
    keyCapLabel: 'IG',
    accentHex: '#D77DAA',
    keyDescription: 'Life, snapshots & builder notes',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'in/geethareddy2007',
    url: 'https://www.linkedin.com/in/geethareddy2007',
    isExternal: true,
    keyCapLabel: 'IN',
    accentHex: '#2563EB',
    keyDescription: 'Academic & engineering profile',
  },
  {
    id: 'github',
    label: 'GitHub',
    handle: 'Geethareddy2007',
    url: 'https://github.com/Geethareddy2007',
    isExternal: true,
    keyCapLabel: 'GH',
    accentHex: '#25232A',
    keyDescription: 'Code repositories & experiments',
  },
  {
    id: 'leetcode',
    label: 'LeetCode',
    handle: 'u/Geethareddy2007',
    url: 'https://leetcode.com/u/Geethareddy2007/',
    isExternal: true,
    keyCapLabel: 'LC',
    accentHex: '#D97706',
    keyDescription: 'Algorithms & problem solving',
  },
  {
    id: 'hackerrank',
    label: 'HackerRank',
    handle: '24jr1a0581',
    url: 'https://www.hackerrank.com/profile/24jr1a0581',
    isExternal: true,
    keyCapLabel: 'HR',
    accentHex: '#059669',
    keyDescription: 'Coding tracks & practice',
  },
  {
    id: 'guvi',
    label: 'GUVI',
    handle: '24jr1a058172916',
    url: 'https://www.guvi.in/24jr1a058172916',
    isExternal: true,
    keyCapLabel: 'GV',
    accentHex: '#10B981',
    keyDescription: 'Technical skill portfolio',
  },
  {
    id: 'email',
    label: 'Email',
    handle: '24jr1a0581@gmail.com',
    url: 'mailto:24jr1a0581@gmail.com',
    isExternal: false,
    keyCapLabel: '@',
    accentHex: '#D77DAA',
    keyDescription: 'Direct mailto contact',
  },
];

export const COMPETITIVE_LINKS = SOCIAL_LINKS.filter((item) =>
  ['leetcode', 'hackerrank', 'github'].includes(item.id)
);
