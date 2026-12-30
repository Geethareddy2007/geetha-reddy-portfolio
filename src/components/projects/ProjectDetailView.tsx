import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, Layers, Image as ImageIcon, Maximize2, X } from 'lucide-react';
import type { ProjectItem } from '../../data/projects';
import { soundEngine } from '../../utils/soundEngine';

interface ProjectDetailViewProps {
  project: ProjectItem;
  onBack: () => void;
  onSelectProject: (project: ProjectItem) => void;
  allProjects: ProjectItem[];
  onScrollTop?: () => void;
}

const GitHubLogo: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

export const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  project,
  onBack,
  onSelectProject,
  allProjects,
  onScrollTop,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [screenshotError, setScreenshotError] = useState(false);
  const [diagramError, setDiagramError] = useState(false);
  const [diagramExpanded, setDiagramExpanded] = useState(false);

  useEffect(() => {
    setScreenshotError(false);
    setDiagramError(false);
    setDiagramExpanded(false);
  }, [project.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playClick();
        if (diagramExpanded) {
          setDiagramExpanded(false);
        } else {
          onBack();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack, diagramExpanded]);

  const currentIdx = allProjects.findIndex((p) => p.id === project.id);
  const prevProject = allProjects[(currentIdx - 1 + allProjects.length) % allProjects.length];
  const nextProject = allProjects[(currentIdx + 1) % allProjects.length];

  const handleSelectProject = (target: ProjectItem) => {
    soundEngine.playClick();
    setScreenshotError(false);
    onSelectProject(target);
    if (onScrollTop) {
      onScrollTop();
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <motion.article
      key={project.id}
      initial={prefersReducedMotion ? undefined : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      aria-label={`Project detail: ${project.title}`}
      className="min-h-screen bg-white text-[#32325d] font-open-sans pb-24"
    >
      {/* Top Return Bar */}
      <header className="sticky top-0 z-30 bg-[#FFD1DC]/95 backdrop-blur-md border-b border-[#ffc0ca] px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBack();
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#064e3b] hover:text-[#296a3f] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portfolio</span>
          </button>

          <span className="text-xs font-semibold text-[#064e3b]">
            {project.categoryLabel} · {project.achievement}
          </span>
        </div>
      </header>

      <div className="bg-[#FFD1DC] border-b border-[#ffc0ca]">
        <div className="max-w-5xl mx-auto px-6 py-12">
          <p className="text-sm font-semibold text-[#064e3b] mb-2">
            {project.categoryLabel} · {project.implementationStatus}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#212529] text-balance">
            {project.title}
          </h1>
          <p className="text-lg text-[#32325d] mt-3 max-w-2xl font-medium">{project.subtitle}</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 pt-10">
        {/* Overview & Screenshot Placeholder */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 py-8 border-b border-[#ffe4ec]">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-[#296a3f] mb-2">Overview</h2>
              <p className="text-[15px] leading-relaxed text-[#525f7f]">{project.overview}</p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#296a3f] mb-2">Problem Statement</h2>
              <p className="text-[15px] leading-relaxed text-[#525f7f]">
                {project.problemStatement}
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#296a3f] mb-2">Proposed Solution</h2>
              <p className="text-[15px] leading-relaxed text-[#525f7f]">
                {project.proposedSolution}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#ffdce5] bg-white argon-card">
              {!screenshotError ? (
                <img
                  src={project.screenshotPlaceholderPath}
                  alt={`${project.title} screenshot`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() => setScreenshotError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#fff5f8] via-[#FFD1DC]/55 to-[#d4f5e9]/60 flex flex-col items-center justify-center p-6 text-center">
                  <ImageIcon className="w-8 h-8 text-[#d77daa] mb-2" />
                  <p className="text-sm font-semibold text-[#32325d]">
                    Project Screenshot Placeholder
                  </p>
                  <p className="text-xs text-[#525f7f] mt-1">
                    Upload to {project.screenshotPlaceholderPath}
                  </p>
                </div>
              )}
            </div>

            {/* Links & Status */}
            <div className="rounded-xl bg-white border border-[#ffdce5] p-5 space-y-3 argon-card">
              <div>
                <p className="text-xs font-medium text-[#525f7f]">Achievement</p>
                <p className="text-sm font-semibold text-[#296a3f] mt-0.5">
                  {project.achievement}
                </p>
              </div>
              <div className="border-t border-[#ffe4ec] pt-3">
                <p className="text-xs font-medium text-[#525f7f]">Implementation Status</p>
                <p className="text-sm font-semibold text-[#32325d] mt-0.5">
                  {project.implementationStatus}
                </p>
              </div>
              {project.githubUrl && (
                <div className="border-t border-[#ffe4ec] pt-3.5 flex flex-wrap items-center gap-3">
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => soundEngine.playClick()}
                    aria-label={`View ${project.title} on GitHub (opens in a new tab)`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#24292f] text-white text-xs font-semibold shadow-sm hover:bg-[#32325d] hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#296a3f] focus-visible:ring-offset-2"
                  >
                    <GitHubLogo className="w-4 h-4 shrink-0" />
                    <span>View on GitHub</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-80 shrink-0" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tech Stack, Features, Contribution & Architecture */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 py-10 border-b border-[#ffe4ec]">
          <div>
            <h2 className="text-lg font-bold text-[#296a3f] mb-3">Technology Stack</h2>
            <div className="flex flex-wrap gap-2">
              {project.technologyStack.map((tech) => (
                <span
                  key={tech}
                  className="px-3 py-1 rounded-md bg-[#fff5f8] border border-[#FFD1DC] text-xs font-semibold text-[#32325d]"
                >
                  {tech}
                </span>
              ))}
            </div>

            <h2 className="text-lg font-bold text-[#296a3f] mt-8 mb-3">Key Features</h2>
            <ul className="space-y-2 text-[15px] text-[#525f7f] list-disc pl-5">
              {project.features.map((feat) => (
                <li key={feat}>{feat}</li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#296a3f] mb-3">My Contribution</h2>
            <p className="text-[15px] leading-relaxed text-[#525f7f]">
              {project.myContribution}
            </p>
          </div>
        </div>

        {/* Full-Width 16:9 Technical Architecture Diagram */}
        <section
          aria-labelledby="architecture-heading"
          className="py-10 border-b border-[#ffe4ec]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-[#296a3f]" />
              <h2 id="architecture-heading" className="text-lg font-bold text-[#296a3f]">
                System Architecture Diagram
              </h2>
            </div>
            {!diagramError && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDiagramExpanded(true);
                }}
                aria-label={`Enlarge architecture diagram for ${project.title}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#fff5f8] border border-[#ffdce5] text-xs font-semibold text-[#32325d] hover:border-[#296a3f] hover:bg-[#FFD1DC]/45 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#296a3f]" />
                <span>Enlarge Diagram</span>
              </button>
            )}
          </div>

          <figure className="rounded-2xl overflow-hidden border border-[#ffdce5] bg-[#FFFDF9] argon-card">
            {!diagramError ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDiagramExpanded(true);
                }}
                aria-label={`Open full-size architecture diagram for ${project.title}`}
                className="block w-full aspect-[16/9] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#296a3f]"
              >
                <img
                  src={project.architectureDiagramPath}
                  alt={project.architectureDiagramAlt}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  onError={() => setDiagramError(true)}
                  className="w-full h-full object-contain bg-[#FFFDF9]"
                />
              </button>
            ) : (
              <div className="aspect-[16/9] w-full flex flex-col items-center justify-center p-6 text-center bg-[#fff8fa]">
                <Layers className="w-7 h-7 text-[#d77daa] mb-2" />
                <p className="text-sm font-semibold text-[#32325d]">
                  Architecture diagram unavailable
                </p>
                <p className="text-xs text-[#525f7f] mt-1">{project.architectureDiagramPath}</p>
              </div>
            )}
            <figcaption className="px-5 py-3.5 bg-white border-t border-[#ffe4ec] text-xs sm:text-sm text-[#525f7f] leading-relaxed">
              {project.architectureDiagramCaption}
            </figcaption>
          </figure>
        </section>

        {/* Full-Size Architecture Diagram Modal */}
        {diagramExpanded && !diagramError && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${project.title} full-size architecture diagram`}
            className="fixed inset-0 z-50 bg-[#32325d]/80 flex items-center justify-center p-3 sm:p-6"
            onClick={() => setDiagramExpanded(false)}
          >
            <div
              className="relative w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-2xl border border-[#ffdce5]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <p className="text-xs font-semibold text-[#d77daa]">{project.categoryLabel}</p>
                  <h3 className="text-lg sm:text-xl font-bold text-[#32325d]">
                    {project.title} — Architecture Diagram
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setDiagramExpanded(false);
                  }}
                  aria-label="Close architecture diagram preview"
                  className="shrink-0 w-9 h-9 rounded-lg bg-[#FFD1DC] text-[#212529] hover:bg-[#ffc0ca] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="w-full rounded-xl border border-[#ffe4ec] bg-[#FFFDF9] overflow-hidden">
                <img
                  src={project.architectureDiagramPath}
                  alt={project.architectureDiagramAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-h-[72vh] object-contain mx-auto"
                />
              </div>
              <p className="mt-3 text-xs sm:text-sm text-[#525f7f]">
                {project.architectureDiagramCaption}
              </p>
            </div>
          </div>
        )}

        {/* Previous / All / Next Project Navigation */}
        <div className="pt-10 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleSelectProject(prevProject)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-white border border-[#ffdce5] text-[#32325d] text-xs sm:text-sm font-semibold hover:border-[#296a3f] hover:bg-[#fff5f8] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#d77daa]" />
            <span>Prev: {prevProject.title}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBack();
            }}
            className="text-xs sm:text-sm font-semibold text-[#525f7f] hover:text-[#064e3b] transition-colors cursor-pointer"
          >
            View All {allProjects.length} Projects
          </button>

          <button
            type="button"
            onClick={() => handleSelectProject(nextProject)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#2dce89] text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-[#24b47e] transition-colors cursor-pointer"
          >
            <span>Next: {nextProject.title}</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.article>
  );
};
