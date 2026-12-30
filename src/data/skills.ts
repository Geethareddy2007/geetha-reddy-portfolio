export interface SkillCategory {
  id: string;
  title: string;
  subtitle: string;
  items: string[];
}

export const SKILL_CATEGORIES: SkillCategory[] = [
  {
    id: 'programming',
    title: 'Programming Languages',
    subtitle: 'Core languages used across coursework, algorithms, and prototypes.',
    items: ['Python', 'Java', 'C'],
  },
  {
    id: 'technology',
    title: 'Technologies & Domains',
    subtitle: 'Applied engineering areas spanning software, hardware, and emerging compute.',
    items: [
      'AI / Machine Learning',
      'Internet of Things (IoT)',
      'Quantum Computing',
      'Web Development',
      'MERN Stack',
    ],
  },
];

export interface EducationEntry {
  id: string;
  degree: string;
  institution: string;
  scoreLabel: string;
  stage: string;
  notes: string;
}

export const EDUCATION_TIMELINE: EducationEntry[] = [
  {
    id: 'btech',
    degree: 'B.Tech — Computer Science and Engineering',
    institution: 'KKR & KSR Institute of Technology',
    scoreLabel: 'Current CGPA: 8.2',
    stage: 'Undergraduate',
    notes: 'Focusing on AI/ML, IoT systems, software engineering, and quantum optimization research.',
  },
  {
    id: 'class12',
    degree: 'Class 12 — MPC (State Board)',
    institution: 'Bhasyam Junior College',
    scoreLabel: '81%',
    stage: 'Pre-University',
    notes: 'Completed higher secondary education in the MPC stream under State Board with strong foundations in mathematics and computing.',
  },
  {
    id: 'class10',
    degree: 'Class 10 — ICSE',
    institution: 'Loyola Public School',
    scoreLabel: '80%',
    stage: 'Secondary',
    notes: 'Completed secondary education under the ICSE syllabus, building disciplined problem-solving fundamentals and an early interest in technology.',
  },
];

export const INTEREST_AREAS: string[] = [
  'Artificial Intelligence & Machine Learning',
  'Software Engineering',
  'Internet of Things',
  'Quantum Computing',
  'Full-Stack Development',
  'Research & Innovation',
];

export interface AchievementItem {
  id: string;
  title: string;
  projectOrProgram: string;
  outcome: string;
  tier: 'patent' | 'top-placement' | 'participation';
  summary: string;
}

export const ACHIEVEMENTS: AchievementItem[] = [
  {
    id: 'ach-novapass',
    title: 'Patents Secured',
    projectOrProgram: 'NovaPass',
    outcome: 'Intellectual property milestone',
    tier: 'patent',
    summary: 'Patents secured for the NovaPass academic smart band concept and architecture.',
  },
  {
    id: 'ach-spixa',
    title: 'College Hackathon — Top 3',
    projectOrProgram: 'SPIXA / Mirchi Yard',
    outcome: 'Podium finish',
    tier: 'top-placement',
    summary: 'Awarded Top 3 placement at a college hackathon for combining AI/ML and IoT in agricultural monitoring.',
  },
  {
    id: 'ach-redflag',
    title: 'College Level — Top 5',
    projectOrProgram: 'RedFlag AI',
    outcome: 'Top 5 finalist',
    tier: 'top-placement',
    summary: 'Ranked Top 5 at college level for AI-driven spam and scam detection.',
  },
  {
    id: 'ach-wiser',
    title: 'Program Participation',
    projectOrProgram: 'WISER — Quantum Optimization',
    outcome: 'Completed project track',
    tier: 'participation',
    summary: 'Participated in quantum computing optimization work on distributed order management.',
  },
  {
    id: 'ach-ecoloop',
    title: 'Challenge Participation',
    projectOrProgram: 'ECOLOOP AI',
    outcome: 'Solution submission',
    tier: 'participation',
    summary: 'Participated with a smart organic waste-to-value ecosystem concept.',
  },
];

export const INTERNSHIP_RECORD = {
  organization: 'TechnoFutureIndia (TFI)',
  shortOrg: 'TFI',
  role: 'Virtual Summer Intern – AI & ML',
  domain: 'AI & ML',
  duration: '2 Months',
  period: '25 May 2026 – 25 July 2026',
  mode: 'Remote',
  project: 'RedFlag AI',
  documentType: 'Experience Letter',
  experienceLetterPath: '/assets/aistudio/tfi-ai-internship_e823b58f.pdf',
  description:
    'Completed the 2-month Virtual Summer Internship Program in AI & ML conducted by TechnoFutureIndia (TFI) in remote mode, working on the real-time RedFlag AI project with hands-on practical sessions and continuous mentorship.',
  highlights: [
    'Worked on real-time project work centered on RedFlag AI in the AI & ML domain.',
    'Engaged in hands-on practical sessions and industry-oriented training under continuous professional mentorship.',
    'Recognized for strong technical aptitude, disciplined work ethic, and collaborative conduct.',
  ],
};
