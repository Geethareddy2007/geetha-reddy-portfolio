import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Box,
  Briefcase,
  Code2,
  Download,
  FileText,
  FlaskConical,
  Github,
  Instagram,
  Laptop,
  Linkedin,
  Mail,
  MapPin,
  Menu,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PROJECTS, type ProjectCategory, type ProjectItem } from '../../data/projects';
import {
  ACHIEVEMENTS,
  EDUCATION_TIMELINE,
  INTEREST_AREAS,
  INTERNSHIP_RECORD,
  SKILL_CATEGORIES,
} from '../../data/skills';
import { COMPETITIVE_LINKS, SOCIAL_LINKS } from '../../data/social-links';
import { RESUME_CONFIG } from '../../config/resume';
import { filterProjectsByCategory } from '../../utils/portfolioLogic';
import { soundEngine } from '../../utils/soundEngine';
import { CertificateCarousel3D } from '../certificates/CertificateCarousel3D';
import { ProjectDetailView } from '../projects/ProjectDetailView';
import { CircularSocialLinks } from './CircularSocialLinks';
import { DisplayLottie } from './DisplayLottie';
import { ScrollFade } from './ScrollFade';
import { TechSkillMedallions } from './TechSkillMedallions';

interface PortfolioViewProps {
  onBackToRoom: () => void;
  onBackToLaptop?: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onActiveSectionChange?: (sectionId: string) => void;
  requestedSectionScroll?: { id: string; seq: number } | null;
  embedded?: boolean;
}

const SECTION_IDS = [
  'home',
  'about',
  'proficiency',
  'education',
  'experience',
  'projects',
  'certifications',
  'achievements',
  'research',
  'competitive',
  'resume',
  'contact',
] as const;

const PROFICIENCY_BARS = [
  { label: 'AI / Machine Learning', percentage: 85 },
  { label: 'Full-Stack / MERN & Web Development', percentage: 80 },
  { label: 'Internet of Things (IoT) & Embedded Hardware', percentage: 78 },
  { label: 'Programming (Python, Java, C) & Quantum Computing', percentage: 82 },
];

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  onBackToRoom,
  onBackToLaptop,
  isMuted,
  onToggleMute,
  onActiveSectionChange,
  requestedSectionScroll,
  embedded = false,
}) => {
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [projectFilter, setProjectFilter] = useState<ProjectCategory>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [resumeNote, setResumeNote] = useState<string | null>(null);
  const [contactEmailNote, setContactEmailNote] = useState<string | null>(null);
  const [portraitSrc, setPortraitSrc] = useState('/assets/aistudio/image_200921eb.jpg');
  const [portraitFailedAll, setPortraitFailedAll] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const scrollToTop = () => {
    if (embedded && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Track scroll position to toggle transparent -> frosted white navbar (Headroom style)
  useEffect(() => {
    const target: HTMLElement | Window =
      embedded && scrollContainerRef.current ? scrollContainerRef.current : window;

    const handleScroll = () => {
      const y =
        target instanceof Window ? window.scrollY : (target as HTMLElement).scrollTop;
      setIsScrolled(y > 36);
    };

    handleScroll();
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, [embedded]);

  // Jump to requested section
  useEffect(() => {
    if (!requestedSectionScroll) return;
    setSelectedProject(null);
    const id = requestedSectionScroll.id;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [requestedSectionScroll]);

  // Report current visible section
  useEffect(() => {
    if (selectedProject) {
      onActiveSectionChange?.('projects');
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestId: string | null = null;
        let bestRatio = 0;
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestId = entry.target.id;
          }
        });
        if (bestId) {
          onActiveSectionChange?.(bestId);
        }
      },
      {
        root: embedded ? scrollContainerRef.current : null,
        rootMargin: '-18% 0px -48% 0px',
        threshold: [0.1, 0.35, 0.65],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [selectedProject, onActiveSectionChange, embedded]);

  if (selectedProject) {
    return (
      <div
        ref={scrollContainerRef}
        className={
          embedded
            ? 'h-full w-full overflow-y-auto overflow-x-hidden bg-white text-[#32325d]'
            : 'min-h-screen bg-white text-[#32325d]'
        }
      >
        <ProjectDetailView
          project={selectedProject}
          allProjects={PROJECTS}
          onBack={() => setSelectedProject(null)}
          onSelectProject={(proj) => setSelectedProject(proj)}
          onScrollTop={scrollToTop}
        />
      </div>
    );
  }

  const visibleProjects = filterProjectsByCategory(PROJECTS, projectFilter);

  const handleResumeDownload = async () => {
    soundEngine.playClick();
    try {
      const res = await fetch(RESUME_CONFIG.url, { method: 'HEAD' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('pdf')) {
        const a = document.createElement('a');
        a.href = RESUME_CONFIG.url;
        a.download = RESUME_CONFIG.fileName;
        a.click();
        setResumeNote(`Downloading ${RESUME_CONFIG.fileName}`);
        window.setTimeout(() => setResumeNote(null), 3500);
        return;
      }
    } catch {
      // Fallback below
    }
    setResumeNote(`Resume PDF is currently unavailable at ${RESUME_CONFIG.url}.`);
  };

  const handleContactEmailClick = () => {
    soundEngine.playClick();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText('24jr1a0581@gmail.com').catch(() => {});
    }
    setContactEmailNote('Email copied: 24jr1a0581@gmail.com');
  };

  const navSocials = [
    {
      id: 'instagram',
      label: 'Instagram',
      href: SOCIAL_LINKS.find((s) => s.id === 'instagram')?.url ?? '#',
      icon: <Instagram className="w-4 h-4" />,
      external: true,
    },
    {
      id: 'github',
      label: 'GitHub',
      href: SOCIAL_LINKS.find((s) => s.id === 'github')?.url ?? '#',
      icon: <Github className="w-4 h-4" />,
      external: true,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: SOCIAL_LINKS.find((s) => s.id === 'linkedin')?.url ?? '#',
      icon: <Linkedin className="w-4 h-4" />,
      external: true,
    },
    {
      id: 'email',
      label: 'Email',
      href: 'mailto:24jr1a0581@gmail.com',
      icon: <Mail className="w-4 h-4" />,
      external: false,
    },
  ];

  return (
    <div
      ref={scrollContainerRef}
      className={`font-open-sans text-[#32325d] bg-white ${
        embedded
          ? 'h-full w-full overflow-y-auto overflow-x-hidden'
          : 'min-h-screen overflow-x-hidden'
      }`}
    >
      {/* Top Navbar (recreated Navigation.tsx: Agustina #064e3b name + #064e3b nav + room/laptop portals) */}
      <header
        className={`sticky top-0 z-30 transition-colors duration-200 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-md shadow-[0_4px_20px_rgba(50,50,93,0.08)] border-b border-[#ffe4ec]'
            : 'bg-[#FFD1DC]'
        }`}
      >
        <div
          className={`max-w-7xl mx-auto flex items-center justify-between gap-4 lg:gap-6 ${
            embedded ? 'px-3 sm:px-4 py-2.5' : 'px-4 sm:px-6 lg:px-8 py-3 sm:py-3.5'
          }`}
        >
          {/* Brand Wordmark in Agustina font */}
          <a
            href="#home"
            id="nav-title"
            className="font-agustina text-[18px] sm:text-[26px] leading-none text-[#064e3b] whitespace-nowrap shrink-0 tracking-normal pt-1 pr-3"
          >
            K. Geetha Reddy
          </a>

          {/* Section Links */}
          <nav
            aria-label="Portfolio sections"
            className={`items-center font-semibold text-[#064e3b] ${
              embedded ? 'hidden lg:flex gap-4 text-xs' : 'hidden lg:flex gap-5 text-[13.5px]'
            }`}
          >
            <a href="#about" className="hover:text-[#d77daa] transition-colors whitespace-nowrap">
              Skills
            </a>
            <a href="#education" className="hover:text-[#d77daa] transition-colors whitespace-nowrap">
              Education
            </a>
            <a href="#experience" className="hover:text-[#d77daa] transition-colors whitespace-nowrap">
              Experience
            </a>
            <a href="#projects" className="hover:text-[#d77daa] transition-colors whitespace-nowrap">
              Projects
            </a>
            <a href="#certifications" className="hover:text-[#d77daa] transition-colors whitespace-nowrap">
              Certificates
            </a>
            <a href="#contact" className="hover:text-[#d77daa] transition-colors whitespace-nowrap">
              Contact
            </a>
          </nav>

          {/* Right Socials + Portal Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden xl:flex items-center gap-1 mr-1">
              {navSocials.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  aria-label={item.label}
                  onClick={() => soundEngine.playClick()}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#064e3b] hover:bg-white/70 transition-colors"
                >
                  {item.icon}
                </a>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/85 border border-[#ffc0ca] text-[#064e3b] hover:bg-white transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {onBackToLaptop && (
              <button
                type="button"
                data-testid="portfolio-back-to-laptop"
                onClick={() => {
                  soundEngine.playTransition();
                  onBackToLaptop();
                }}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-md bg-white text-[#064e3b] text-[11px] sm:text-xs font-semibold shadow-xs hover:bg-[#fff5f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Laptop className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#d77daa]" />
                <span>Laptop</span>
              </button>
            )}

            <button
              type="button"
              data-testid="portfolio-back-to-room"
              onClick={() => {
                soundEngine.playTransition();
                onBackToRoom();
              }}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-md bg-[#064e3b] text-white text-[11px] sm:text-xs font-semibold shadow-xs hover:bg-[#296a3f] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>3D Room</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-white/85 border border-[#ffc0ca] text-[#064e3b] cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-[#ffc0ca] bg-white px-6 py-4 flex flex-col gap-2.5 text-sm font-semibold text-[#064e3b]"
          >
            {[
              ['#about', 'Skills & Interests'],
              ['#proficiency', 'Proficiency'],
              ['#education', 'Education'],
              ['#experience', 'Experience'],
              ['#projects', 'Projects (7)'],
              ['#certifications', 'Certifications (12)'],
              ['#achievements', 'Achievements'],
              ['#research', 'Research & Patents'],
              ['#competitive', 'Competitive Programming'],
              ['#contact', 'Contact & Resume'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-[#d77daa]"
              >
                {label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                onToggleMute();
                setMobileMenuOpen(false);
              }}
              className="mt-1 inline-flex items-center gap-2 py-1.5 text-left text-xs font-semibold text-[#296a3f] cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{isMuted ? 'Sound Effects: Off' : 'Sound Effects: On'}</span>
            </button>
          </nav>
        )}
      </header>

      <main>
        {/* 1. HERO / GREETINGS (#FFD1DC + floating translucent bubbles + gg.png + skew white divider) */}
        <section
          id="home"
          className="relative bg-[#FFD1DC] overflow-hidden pt-10 pb-28 sm:pt-14 sm:pb-36"
        >
          {/* Floating white translucent bubbles matching .shape-style-1 */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <span
              className="absolute rounded-full"
              style={{
                width: '120px',
                height: '120px',
                top: '6%',
                left: '-2%',
                background: 'rgba(255, 255, 255, 0.4)',
              }}
            />
            <span
              className="absolute rounded-full"
              style={{
                width: '150px',
                height: '150px',
                top: '10%',
                right: '4%',
                background: 'rgba(255, 255, 255, 0.3)',
              }}
            />
            <span
              className="absolute rounded-full"
              style={{
                width: '90px',
                height: '90px',
                top: '58%',
                right: '26%',
                background: 'rgba(255, 255, 255, 0.3)',
              }}
            />
            <span
              className="absolute rounded-full"
              style={{
                width: '140px',
                height: '140px',
                bottom: '12%',
                left: '34%',
                background: 'rgba(255, 255, 255, 0.22)',
              }}
            />
            <span
              className="absolute rounded-full"
              style={{
                width: '72px',
                height: '72px',
                top: '28%',
                left: '44%',
                background: 'rgba(255, 255, 255, 0.22)',
              }}
            />
          </div>

          <div className="relative z-10 max-w-6xl mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
              {/* Left side: Greeting, updated bio, circular social buttons, SEE MY RESUME */}
              <div className="lg:col-span-6">
                <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#064e3b] mb-3">
                  K. Geetha Reddy · Software Engineering | AI/ML | IoT | Quantum Computing
                </p>
                <h1 className="text-4xl sm:text-[46px] font-bold tracking-tight text-[#212529] leading-[1.12]">
                  Hi all, I’m Geetha
                </h1>
                <p className="text-lg sm:text-xl font-semibold text-[#064e3b] mt-2">
                  Student by day. Builder by night.
                </p>
                <p className="text-[15.5px] sm:text-base font-medium text-[#212529]/90 leading-relaxed mt-4 max-w-xl">
                  Undergraduate Computer Science & Engineering student at KKR & KSR Institute of
                  Technology (CGPA: 8.2), passionate about Artificial Intelligence, IoT &amp;
                  wearable hardware, Quantum Optimization, and Full-Stack Web applications.
                </p>

                <div className="mt-6">
                  <CircularSocialLinks onResumeClick={handleResumeDownload} />
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResumeDownload}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-white text-[#212529] text-xs sm:text-sm font-bold tracking-wide shadow-[0_4px_14px_rgba(50,50,93,0.14)] hover:-translate-y-0.5 hover:shadow-lg transition-all cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4 text-[#064e3b]" />
                    <span>SEE MY RESUME</span>
                  </button>

                  <a
                    href="#projects"
                    onClick={() => soundEngine.playClick()}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-[#2dce89] text-white text-xs sm:text-sm font-bold tracking-wide shadow-[0_4px_14px_rgba(45,206,137,0.3)] hover:bg-[#24b47e] hover:-translate-y-0.5 transition-all whitespace-nowrap"
                  >
                    <span>Explore 7 Projects</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>

                {resumeNote && (
                  <p
                    role="status"
                    className="mt-4 inline-block text-xs font-semibold text-[#064e3b] bg-white/90 border border-[#ffc0ca] rounded-md px-3.5 py-2 shadow-xs"
                  >
                    {resumeNote}
                  </p>
                )}
              </div>

              {/* Right side: Exact static girl illustration /img/icons/common/gg.png */}
              <div className="lg:col-span-6 flex justify-center">
                <img
                  src="/img/icons/common/gg.png"
                  alt="Illustration of Geetha coding at triple monitors"
                  className="w-full max-w-[300px] sm:max-w-[350px] h-auto rounded-3xl object-contain"
                  style={{
                    filter: 'drop-shadow(0 18px 36px rgba(50, 50, 93, 0.14))',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Bottom diagonal white SVG divider */}
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 leading-none overflow-hidden">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              preserveAspectRatio="none"
              viewBox="0 0 2560 100"
              className="w-full h-[52px] sm:h-[74px] block"
            >
              <polygon fill="#ffffff" points="2560 0 2560 100 0 100" />
            </svg>
          </div>
        </section>

        {/* 2. WHAT I'M INTERESTED IN / SKILLS (Skills.tsx recreation + higuys.json Lottie + medallions) */}
        <section id="about" className="py-16 sm:py-20 bg-white">
          <div id="skills" className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="text-center max-w-3xl mx-auto mb-12">
                <h2 className="text-3xl sm:text-4xl font-bold text-[#32325d] tracking-tight">
                  What I’m Interested In
                </h2>
                <p className="text-base sm:text-lg text-[#525f7f] mt-3 leading-relaxed">
                  Curious builder combining software engineering, machine learning, embedded
                  hardware, and emerging quantum algorithms to ship practical solutions.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
                <div className="lg:col-span-6 order-2 lg:order-1">
                  <DisplayLottie
                    animationPath="/lottie/skills/higuys.json"
                    ariaLabel="Developer coding at desk animation"
                  />
                </div>

                <div className="lg:col-span-6 order-1 lg:order-2">
                  <h3 className="text-2xl font-bold text-[#32325d] text-center mb-5">
                    Full-Stack, AI/ML &amp; Hardware Stack
                  </h3>

                  <TechSkillMedallions />

                  <div className="space-y-2.5 text-center sm:text-left mb-7">
                    {INTEREST_AREAS.map((area) => (
                      <p key={area} className="text-[15px] text-[#525f7f] leading-relaxed">
                        <span className="mr-2" aria-hidden="true">
                          ⚡
                        </span>
                        {area}
                      </p>
                    ))}
                  </div>

                  {/* Updated Skill Categories */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {SKILL_CATEGORIES.map((cat, idx) => (
                      <div
                        key={cat.id}
                        className="rounded-xl bg-white border border-[#ffe4ec] p-4 argon-card"
                      >
                        <h4 className="text-sm font-bold text-[#296a3f]">{cat.title}</h4>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {cat.items.map((skill) => (
                            <span
                              key={skill}
                              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                                idx % 2 === 0
                                  ? 'bg-[#FFD1DC]/70 text-[#212529]'
                                  : 'bg-[#d4f5e9]/75 text-[#064e3b]'
                              }`}
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollFade>
          </div>
        </section>

        {/* 3. PROFICIENCY (Proficiency.tsx recreation + green progress bars + build.json Lottie) */}
        <section id="proficiency" className="py-12 sm:py-16 bg-white">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
                <div className="lg:col-span-6">
                  <h2 className="text-3xl sm:text-4xl font-bold text-[#32325d] tracking-tight mb-8">
                    Proficiency
                  </h2>

                  <div className="space-y-6">
                    {PROFICIENCY_BARS.map((bar) => (
                      <div key={bar.label}>
                        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#525f7f] mb-2">
                          <span className="bg-[#d4f5e9] text-[#064e3b] px-2.5 py-0.5 rounded-full">
                            {bar.label}
                          </span>
                          <span className="font-mono-code text-[#32325d]">{bar.percentage}%</span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={bar.label}
                          aria-valuenow={bar.percentage}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-2.5 w-full rounded-full bg-[#e9ecef] overflow-hidden shadow-inner"
                        >
                          <div
                            className="h-full rounded-full bg-[#2dce89] transition-all duration-700"
                            style={{ width: `${bar.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <DisplayLottie
                    animationPath="/lottie/build.json"
                    ariaLabel="Robotic arms engineering animation"
                  />
                </div>
              </div>
            </ScrollFade>
          </div>
        </section>

        {/* 4. EDUCATION (#FFC0CA Baby Pink Band + Left-Fading Argon Cards + Skew White Bottom) */}
        <section id="education" className="relative bg-[#FFC0CA] pt-16 pb-28 sm:pb-32 overflow-hidden">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="flex items-center gap-4 mb-10">
                <div className="w-12 h-12 rounded-full bg-white shadow-md flex items-center justify-center shrink-0">
                  <BookOpen className="w-6 h-6 text-[#feb2b6]" />
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold text-[#1b4723] tracking-tight">
                  Education
                </h2>
              </div>
            </ScrollFade>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {EDUCATION_TIMELINE.map((edu, idx) => (
                <ScrollFade key={edu.id} direction="left" delay={idx * 0.08}>
                  <div className="h-full rounded-lg bg-white p-7 argon-card flex flex-col justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-[#296a3f] leading-snug">
                        {edu.institution}
                      </h3>
                      <p className="text-sm font-semibold text-[#32325d] mt-1.5">{edu.degree}</p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide bg-[#297242] text-white">
                          {edu.stage}
                        </span>
                        <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide bg-[#ffa8a8] text-white">
                          {edu.scoreLabel}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-[#525f7f] mt-4 leading-relaxed">{edu.notes}</p>
                  </div>
                </ScrollFade>
              ))}
            </div>
          </div>

          <div className="pointer-events-none absolute bottom-0 left-0 right-0 leading-none overflow-hidden">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              preserveAspectRatio="none"
              viewBox="0 0 2560 100"
              className="w-full h-[52px] sm:h-[70px] block"
            >
              <polygon fill="#ffffff" points="2560 0 2560 100 0 100" />
            </svg>
          </div>
        </section>

        {/* 5. PROFESSIONAL EXPERIENCE / TFI AI & ML INTERNSHIP */}
        <section id="experience" className="py-16 bg-white">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="flex items-center gap-4 mb-10">
                <div className="w-12 h-12 rounded-full bg-white shadow-md border border-[#ffe4ec] flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5 text-[#f7a0a0]" />
                </div>
                <div>
                  <h2 className="text-3xl sm:text-4xl font-bold text-[#204522] tracking-tight">
                    Professional Experience
                  </h2>
                  <p className="text-sm text-[#525f7f]">
                    Industry internship verified by official experience letter
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#ffe4ec] p-6 sm:p-8 argon-card grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2.5">
                      <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide bg-[#297242] text-white">
                        {INTERNSHIP_RECORD.documentType}
                      </span>
                      <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#FFD1DC] text-[#212529]">
                        {INTERNSHIP_RECORD.domain}
                      </span>
                      <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[#d4f5e9] text-[#064e3b]">
                        {INTERNSHIP_RECORD.mode}
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold text-[#32325d]">
                      {INTERNSHIP_RECORD.role}
                    </h3>
                    <p className="text-sm font-semibold text-[#296a3f] mt-1">
                      {INTERNSHIP_RECORD.organization}
                    </p>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-lg bg-[#fff9fb] border border-[#ffe4ec] px-4 py-3">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#525f7f]">
                        Duration
                      </dt>
                      <dd className="text-sm font-bold text-[#32325d] mt-0.5">
                        {INTERNSHIP_RECORD.duration}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#fff9fb] border border-[#ffe4ec] px-4 py-3">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#525f7f]">
                        Period
                      </dt>
                      <dd className="text-sm font-bold text-[#32325d] mt-0.5">
                        {INTERNSHIP_RECORD.period}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#fff9fb] border border-[#ffe4ec] px-4 py-3">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#525f7f]">
                        Mode
                      </dt>
                      <dd className="text-sm font-bold text-[#32325d] mt-0.5">
                        {INTERNSHIP_RECORD.mode}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-[#fff9fb] border border-[#ffe4ec] px-4 py-3">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#525f7f]">
                        Project
                      </dt>
                      <dd className="text-sm font-bold text-[#32325d] mt-0.5">
                        {INTERNSHIP_RECORD.project}
                      </dd>
                    </div>
                  </dl>

                  <p className="text-sm text-[#525f7f] leading-relaxed">
                    {INTERNSHIP_RECORD.description}
                  </p>

                  <ul className="space-y-2 pt-2 border-t border-[#ffe4ec]">
                    {INTERNSHIP_RECORD.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#525f7f] leading-relaxed">
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full bg-[#d77daa] mt-2 shrink-0"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-5">
                  <div className="w-full rounded-xl border border-[#ffdce5] bg-gradient-to-br from-[#fff5f8] via-[#fffdf9] to-[#edf7f1] p-6 sm:p-7 flex flex-col justify-between gap-6">
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-white border border-[#ffc0ca] shadow-xs flex items-center justify-center shrink-0">
                        <FileText className="w-6 h-6 text-[#d77daa]" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#296a3f]">
                          Official Document · PDF
                        </p>
                        <h4 className="text-lg font-bold text-[#32325d] mt-0.5 leading-snug">
                          TFI Experience Letter
                        </h4>
                        <p className="text-xs text-[#525f7f] mt-1">
                          {INTERNSHIP_RECORD.organization} · {INTERNSHIP_RECORD.period}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[#525f7f] leading-relaxed">
                      Original experience letter confirming completion of the 2-month Virtual Summer Internship in AI &amp; ML on project <strong className="text-[#32325d]">{INTERNSHIP_RECORD.project}</strong>.
                    </p>

                    <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5">
                      <a
                        href={INTERNSHIP_RECORD.experienceLetterPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => soundEngine.playClick()}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#297242] text-white text-sm font-semibold hover:bg-[#205934] transition-colors shadow-xs"
                      >
                        <FileText className="w-4 h-4" />
                        <span>View Experience Letter</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </ScrollFade>
          </div>
        </section>

        {/* 6. PROJECTS (ALL 7 PROJECTS + Argon Cards + ProjectDetailView case studies) */}
        <section id="projects" className="py-16 bg-white border-t border-[#fff0f4]">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-white shadow-md border border-[#ffe4ec] flex items-center justify-center shrink-0">
                    <Laptop className="w-5 h-5 text-[#f7a0a0]" />
                  </div>
                  <div>
                    <h2 className="text-3xl sm:text-4xl font-bold text-[#204522] tracking-tight">
                      Projects
                    </h2>
                    <p className="text-sm text-[#525f7f]">
                      7 engineering, AI/ML, IoT hardware, and quantum prototypes
                    </p>
                  </div>
                </div>

                {/* Filter Tabs */}
                <div
                  role="tablist"
                  aria-label="Filter projects by category"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#fff5f8] rounded-lg border border-[#ffdce5]"
                >
                  {(
                    [
                      ['all', 'All Projects'],
                      ['ai-ml', 'AI & ML'],
                      ['iot-hardware', 'IoT & Hardware'],
                      ['quantum', 'Quantum'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={projectFilter === key}
                      onClick={() => {
                        soundEngine.playClick();
                        setProjectFilter(key);
                      }}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        projectFilter === key
                          ? 'bg-[#297242] text-white shadow-xs'
                          : 'text-[#525f7f] hover:text-[#212529]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </ScrollFade>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {visibleProjects.map((proj, idx) => (
                <ScrollFade key={proj.id} direction="bottom" delay={(idx % 2) * 0.08}>
                  <div className="h-full rounded-xl bg-white border border-[#ffe4ec] p-7 argon-card flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#FFD1DC] text-[#212529]">
                          {proj.categoryLabel}
                        </span>
                        <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#d4f5e9] text-[#064e3b]">
                          {proj.achievement}
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-[#32325d]">{proj.title}</h3>
                      <p className="text-sm font-semibold text-[#296a3f] mt-0.5">{proj.subtitle}</p>
                      <p className="text-sm text-[#525f7f] mt-3 leading-relaxed">
                        {proj.overview}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {proj.technologyStack.map((tech) => (
                          <span
                            key={tech}
                            className="px-2 py-0.5 rounded bg-[#f8f9fe] border border-[#e9ecef] text-[11px] font-medium text-[#525f7f]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#fff0f4] flex items-center justify-between gap-3">
                      <span className="text-xs text-[#525f7f] truncate">
                        {proj.implementationStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playTransition();
                          setSelectedProject(proj);
                          scrollToTop();
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#2dce89] text-white text-xs font-bold shadow-xs hover:bg-[#24b47e] transition-colors shrink-0 cursor-pointer"
                      >
                        <span>Case Study</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </ScrollFade>
              ))}
            </div>
          </div>
        </section>

        {/* 7. CERTIFICATIONS (12-CARD 3D CAROUSEL) */}
        <section id="certifications" className="py-16 bg-white border-t border-[#fff0f4]">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-white shadow-md border border-[#ffe4ec] flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5 text-[#f7a0a0]" />
                  </div>
                  <div>
                    <h2 className="text-3xl sm:text-4xl font-bold text-[#204522] tracking-tight">
                      Certifications
                    </h2>
                    <p className="text-sm text-[#525f7f]">
                      12 verified learning &amp; hackathon credentials
                    </p>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#525f7f]">
                  Drag or swipe horizontally · Click center card to enlarge
                </p>
              </div>
            </ScrollFade>

            <CertificateCarousel3D />
          </div>
        </section>

        {/* 8. ACHIEVEMENTS */}
        <section id="achievements" className="py-16 bg-white border-t border-[#fff0f4]">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="flex items-center gap-4 mb-10">
                <div className="w-12 h-12 rounded-full bg-white shadow-md border border-[#ffe4ec] flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-[#f7a0a0]" />
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold text-[#204522] tracking-tight">
                  Achievements
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {ACHIEVEMENTS.map((ach, idx) => (
                  <div
                    key={ach.id}
                    className="rounded-xl bg-white border border-[#ffe4ec] p-6 argon-card flex flex-col justify-between"
                  >
                    <div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold ${
                          idx % 2 === 0
                            ? 'bg-[#FFD1DC] text-[#212529]'
                            : 'bg-[#d4f5e9] text-[#064e3b]'
                        }`}
                      >
                        {ach.projectOrProgram} · {ach.outcome}
                      </span>
                      <h3 className="text-lg font-bold text-[#32325d] mt-3">{ach.title}</h3>
                      <p className="text-sm text-[#525f7f] mt-2 leading-relaxed">{ach.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollFade>
          </div>
        </section>

        {/* 9. RESEARCH & INNOVATION */}
        <section id="research" className="py-16 bg-white border-t border-[#fff0f4]">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="flex items-center gap-4 mb-10">
                <div className="w-12 h-12 rounded-full bg-white shadow-md border border-[#ffe4ec] flex items-center justify-center shrink-0">
                  <FlaskConical className="w-5 h-5 text-[#f7a0a0]" />
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold text-[#204522] tracking-tight">
                  Research &amp; Innovation
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-xl bg-white border border-[#ffe4ec] p-7 argon-card">
                  <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#FFD1DC] text-[#212529]">
                    Intellectual Property · NovaPass
                  </span>
                  <h3 className="text-xl font-bold text-[#32325d] mt-3">
                    NovaPass Academic Smart Band Architecture
                  </h3>
                  <p className="text-sm text-[#525f7f] mt-2 leading-relaxed">
                    Patents secured around the NovaPass wearable academic smart band system.
                    Detailed technical documentation and manuscript slots are reserved here for
                    published disclosures.
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-[#ffe4ec] p-7 argon-card">
                  <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#d4f5e9] text-[#064e3b]">
                    Quantum &amp; AI Exploration · WISER
                  </span>
                  <h3 className="text-xl font-bold text-[#32325d] mt-3">
                    Distributed Order Optimization &amp; Applied AI Notes
                  </h3>
                  <p className="text-sm text-[#525f7f] mt-2 leading-relaxed">
                    Ongoing exploratory work in quantum optimization for distributed order
                    management (WISER Phases 1 &amp; 2) alongside applied AI/IoT prototyping.
                    Formal preprints will be linked here once finalized.
                  </p>
                </div>
              </div>
            </ScrollFade>
          </div>
        </section>

        {/* 10. COMPETITIVE PROGRAMMING */}
        <section id="competitive" className="py-16 bg-white border-t border-[#fff0f4]">
          <div className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="flex items-center gap-4 mb-10">
                <div className="w-12 h-12 rounded-full bg-white shadow-md border border-[#ffe4ec] flex items-center justify-center shrink-0">
                  <Code2 className="w-5 h-5 text-[#f7a0a0]" />
                </div>
                <div>
                  <h2 className="text-3xl sm:text-4xl font-bold text-[#204522] tracking-tight">
                    Competitive Programming
                  </h2>
                  <p className="text-sm text-[#525f7f]">
                    Coding profiles, practice tracks, and public repositories
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {COMPETITIVE_LINKS.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => soundEngine.playClick()}
                    className="group rounded-xl bg-white border border-[#ffe4ec] p-6 argon-card flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#d77daa]">{link.handle}</p>
                      <h3 className="text-xl font-bold text-[#32325d] mt-1 group-hover:text-[#296a3f] transition-colors">
                        {link.label}
                      </h3>
                      <p className="text-sm text-[#525f7f] mt-2">{link.keyDescription}</p>
                    </div>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#296a3f] group-hover:text-[#d77daa] transition-colors">
                      <span>Open Profile</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </a>
                ))}
              </div>
            </ScrollFade>
          </div>
        </section>

        {/* 11. CONTACT & RESUME FOOTER (GithubProfileCard.tsx #FFD1DC recreation + Portrait) */}
        <section id="resume" className="bg-[#FFD1DC] pt-16 pb-16">
          <div id="contact" className="max-w-6xl mx-auto px-6">
            <ScrollFade direction="bottom">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-4 lg:order-2 flex justify-center">
                  {!portraitFailedAll ? (
                    <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-full overflow-hidden border-4 border-white shadow-[0_15px_35px_rgba(50,50,93,0.18)]">
                      <img
                        src={portraitSrc}
                        alt="Portrait of K. Geetha Reddy"
                        referrerPolicy="no-referrer"
                        onError={() => {
                          if (portraitSrc !== '/img/icons/common/im.jpeg') {
                            setPortraitSrc('/img/icons/common/im.jpeg');
                          } else {
                            setPortraitFailedAll(true);
                          }
                        }}
                        className="w-full h-full object-cover object-[42%_26%] scale-[1.12]"
                      />
                    </div>
                  ) : (
                    <div className="w-48 h-48 rounded-full bg-white border-4 border-white shadow-lg flex items-center justify-center text-[#064e3b] font-agustina text-2xl">
                      Geetha
                    </div>
                  )}
                </div>

                <div className="lg:col-span-8 lg:order-1">
                  <h2 className="text-3xl sm:text-4xl font-bold text-[#212529]">
                    Reach Out to me!
                  </h2>
                  <p className="text-sm sm:text-base font-bold tracking-wide text-[#064e3b] mt-3 uppercase">
                    DISCUSS A PROJECT OR JUST WANT TO SAY HI? MY INBOX IS OPEN FOR ALL
                  </p>
                  <p className="text-[15px] text-[#212529]/90 mt-3 max-w-2xl leading-relaxed">
                    K. Geetha Reddy · B.Tech Computer Science and Engineering · KKR &amp; KSR
                    Institute of Technology · Current CGPA: 8.2. Open for AI/ML, IoT, Quantum,
                    and Full-Stack internships and collaborations.
                  </p>

                  <div className="my-5 inline-flex items-center gap-2 bg-white shadow-md rounded-md px-4 py-2 text-xs sm:text-sm font-bold text-[#296a3f]">
                    <MapPin className="w-4 h-4 text-[#d77daa]" />
                    <span>Guntur, INDIA.</span>
                  </div>

                  <div className="mb-6">
                    <CircularSocialLinks
                      onResumeClick={handleResumeDownload}
                      onEmailClick={handleContactEmailClick}
                      includeCodingHandles
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="mailto:24jr1a0581@gmail.com"
                      onClick={handleContactEmailClick}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-[#064e3b] text-white text-xs sm:text-sm font-bold shadow-md hover:bg-[#296a3f] transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Email 24jr1a0581@gmail.com</span>
                    </a>

                    <a
                      href={RESUME_CONFIG.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => soundEngine.playClick()}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-white text-[#212529] text-xs sm:text-sm font-bold shadow-md hover:bg-[#fff5f8] transition-colors"
                    >
                      <FileText className="w-4 h-4 text-[#d77daa]" />
                      <span>View Resume (PDF)</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#525f7f]" />
                    </a>

                    <button
                      type="button"
                      onClick={handleResumeDownload}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-white/90 text-[#212529] border border-[#ffc0ca] text-xs sm:text-sm font-bold shadow-sm hover:bg-white transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#064e3b]" />
                      <span>Download PDF</span>
                    </button>
                  </div>

                  {contactEmailNote && (
                    <div
                      role="status"
                      data-testid="contact-email-feedback"
                      className="mt-4 inline-flex flex-wrap items-center gap-3 text-xs font-semibold text-[#064e3b] bg-white/95 border border-[#ffc0ca] rounded-md px-3.5 py-2 shadow-xs"
                    >
                      <span>{contactEmailNote}</span>
                      <a
                        href="https://mail.google.com/mail/?view=cm&fs=1&to=24jr1a0581@gmail.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline text-[#296a3f] hover:text-[#d77daa]"
                      >
                        <span>Open in Gmail</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  {resumeNote && (
                    <p
                      role="status"
                      className="mt-3 inline-block text-xs font-semibold text-[#064e3b] bg-white/95 border border-[#ffc0ca] rounded-md px-3.5 py-2 shadow-xs"
                    >
                      {resumeNote}
                    </p>
                  )}
                </div>
              </div>
            </ScrollFade>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#ffe4ec] bg-white py-6 px-6 text-center text-xs font-medium text-[#525f7f]">
        <span className="font-agustina text-base text-[#064e3b] mr-2">K. Geetha Reddy</span>
        <span>· Software Engineering | AI/ML | IoT | Quantum Computing · Student by day. Builder by night.</span>
      </footer>
    </div>
  );
};
