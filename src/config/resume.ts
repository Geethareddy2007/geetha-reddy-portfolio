/**
 * Centralized configuration for Geetha's resume PDF asset and interactive Resume key.
 * To update the resume later, replace `public/resume/K_Geetha_Reddy_Resume.pdf`
 * (or update `url` / `fileName` here in one place).
 */
export const RESUME_CONFIG = {
  /** Stable local public asset path served in both dev and production builds. */
  url: '/resume/K_Geetha_Reddy_Resume.pdf',
  /** Filename suggested when visitors download the resume. */
  fileName: 'K_Geetha_Reddy_Resume.pdf',
  /** Physical keycap label on the interactive 3D keyboard. */
  keyLabel: 'RESUME',
  /** Accessible description for screen readers. */
  ariaLabel: "Open Geetha's Resume PDF in a new tab",
  /** Minimum cooldown (ms) so a single click or tap opens the PDF only once. */
  clickCooldownMs: 450,
} as const;

/** Checks that a resume path is a safe same-origin local PDF asset path. */
export function isLocalPdfAssetPath(url: string): boolean {
  const trimmed = url.trim();
  return /^\/[a-zA-Z0-9._/-]+\.pdf$/i.test(trimmed) && !trimmed.startsWith('//') && !trimmed.includes('..');
}

/** Ensures rapid pointer/tap events cannot open the resume PDF more than once per click. */
export function canActivateResumeKey(
  nowMs: number,
  lastActivatedMs: number,
  cooldownMs: number = RESUME_CONFIG.clickCooldownMs
): boolean {
  if (lastActivatedMs <= 0) return true;
  return nowMs - lastActivatedMs >= cooldownMs;
}
