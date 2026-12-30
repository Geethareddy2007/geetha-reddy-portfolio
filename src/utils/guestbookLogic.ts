export const AUTHOR_NAME_MIN = 1;
export const AUTHOR_NAME_MAX = 50;
export const MESSAGE_MIN = 3;
export const MESSAGE_MAX = 500;
export const DOODLE_MAX_LENGTH = 85000;
export const DOODLE_PATTERN = /^(|data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+)$/;

export const ALLOWED_STICKERS = [
  'none',
  'heart',
  'star',
  'sparkle',
  'flower',
  'ribbon',
] as const;

export type GuestbookSticker = (typeof ALLOWED_STICKERS)[number];

export const ALLOWED_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type GuestbookStatus = (typeof ALLOWED_STATUSES)[number];

export const GUESTBOOK_SUBMIT_COOLDOWN_MS = 25_000;
export const ENTRIES_PER_PAGE = 1;

export interface GuestbookEntryRecord {
  id: string;
  authorName: string;
  message: string;
  doodleDataUrl: string;
  sticker: GuestbookSticker;
  status: GuestbookStatus;
  createdAtMs: number;
  moderatedAtMs: number | null;
}

export interface GuestbookSubmissionInput {
  authorName: string;
  message: string;
  doodleDataUrl?: string;
  sticker?: GuestbookSticker;
}

export interface SanitizedGuestbookSubmission {
  authorName: string;
  message: string;
  doodleDataUrl: string;
  sticker: GuestbookSticker;
}

export type ValidationResult =
  | { ok: true; sanitized: SanitizedGuestbookSubmission }
  | { ok: false; error: string };

const BLOCKED_TERMS_RE =
  /\b(fuck|shit|bitch|asshole|cunt|whore|slut|nigger|faggot|retard|kill\s+yourself|kys|viagra|casino|crypto\s*giveaway|porn)\b/i;

const REPEATED_CHAR_SPAM_RE = /(.)\1{14,}/;
const HTML_TAG_OR_SCRIPT_RE = /<\s*\/?\s*(script|iframe|object|embed|style|svg|img)\b/i;
const URL_COUNT_RE = /https?:\/\/[^\s]+/gi;

export function sanitizeTextField(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function validateGuestbookSubmission(
  input: GuestbookSubmissionInput
): ValidationResult {
  const authorName = sanitizeTextField(input.authorName ?? '').replace(/\n+/g, ' ');
  const message = sanitizeTextField(input.message ?? '');
  const doodleDataUrl = (input.doodleDataUrl ?? '').trim();
  const sticker: GuestbookSticker = input.sticker ?? 'none';

  if (authorName.length < AUTHOR_NAME_MIN) {
    return { ok: false, error: 'Please add your name or nickname before saving.' };
  }
  if (authorName.length > AUTHOR_NAME_MAX) {
    return {
      ok: false,
      error: `Name must be ${AUTHOR_NAME_MAX} characters or fewer.`,
    };
  }
  if (message.length < MESSAGE_MIN) {
    return {
      ok: false,
      error: `Please write at least ${MESSAGE_MIN} characters in your note.`,
    };
  }
  if (message.length > MESSAGE_MAX) {
    return {
      ok: false,
      error: `Message must be ${MESSAGE_MAX} characters or fewer.`,
    };
  }

  const combined = `${authorName}\n${message}`;
  if (HTML_TAG_OR_SCRIPT_RE.test(combined)) {
    return { ok: false, error: 'HTML or script tags are not allowed in diary notes.' };
  }
  if (BLOCKED_TERMS_RE.test(combined)) {
    return {
      ok: false,
      error: 'Please keep the diary friendly and respectful.',
    };
  }
  if (REPEATED_CHAR_SPAM_RE.test(combined)) {
    return { ok: false, error: 'Please avoid long repeated character spam.' };
  }
  const urls = combined.match(URL_COUNT_RE) ?? [];
  if (urls.length > 1) {
    return {
      ok: false,
      error: 'Please avoid posting multiple external links in a diary note.',
    };
  }

  if (!ALLOWED_STICKERS.includes(sticker)) {
    return { ok: false, error: 'Please select a valid diary sticker.' };
  }

  if (doodleDataUrl.length > DOODLE_MAX_LENGTH) {
    return {
      ok: false,
      error: 'Your doodle is too detailed for a diary page—please simplify or clear it.',
    };
  }
  if (!DOODLE_PATTERN.test(doodleDataUrl)) {
    return { ok: false, error: 'Doodle format must be a valid PNG, WebP, or JPEG drawing.' };
  }

  return {
    ok: true,
    sanitized: {
      authorName,
      message,
      doodleDataUrl,
      sticker,
    },
  };
}

export function checkSubmissionCooldown(
  lastSubmitAtMs: number | null,
  nowMs: number = Date.now(),
  cooldownMs: number = GUESTBOOK_SUBMIT_COOLDOWN_MS
): { allowed: boolean; waitSeconds: number } {
  if (lastSubmitAtMs === null) {
    return { allowed: true, waitSeconds: 0 };
  }
  const elapsed = nowMs - lastSubmitAtMs;
  if (elapsed >= cooldownMs) {
    return { allowed: true, waitSeconds: 0 };
  }
  return {
    allowed: false,
    waitSeconds: Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000)),
  };
}

/**
 * Reverse-chronological Firestore document ID matching `^[a-zA-Z0-9_-]+$`
 * so natural __name__ order yields newest entries first without composite indexes.
 */
export function generateGuestbookEntryId(
  nowMs: number = Date.now(),
  randomSuffix?: string
): string {
  const MAX_TS = 9_999_999_999_999;
  const clamped = Math.max(0, Math.min(MAX_TS, Math.floor(nowMs)));
  const reverseTs = String(MAX_TS - clamped).padStart(13, '0');
  const suffix = (randomSuffix ?? Math.random().toString(36).slice(2, 10)).replace(
    /[^a-zA-Z0-9_-]/g,
    'x'
  );
  return `entry_${reverseTs}_${suffix || 'note'}`;
}

export function sortEntriesNewestFirst(
  entries: GuestbookEntryRecord[]
): GuestbookEntryRecord[] {
  return [...entries].sort((a, b) => {
    if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
    return a.id.localeCompare(b.id);
  });
}

export function getPublicApprovedEntries(
  entries: GuestbookEntryRecord[]
): GuestbookEntryRecord[] {
  return sortEntriesNewestFirst(entries.filter((e) => e.status !== 'rejected'));
}

export interface BookPage {
  pageNumber: number;
  entries: GuestbookEntryRecord[];
}

export interface BookSpread {
  spreadIndex: number;
  leftPage: BookPage;
  rightPage: BookPage | null;
}

/**
 * Splits visible diary entries into physical diary pages (2 entries per page)
 * and pairs them into two-page spreads (desktop) or single-page spreads (mobile).
 */
export function paginateGuestbookSpreads(
  entries: GuestbookEntryRecord[],
  isTwoPageSpread: boolean,
  entriesPerPage: number = ENTRIES_PER_PAGE
): BookSpread[] {
  const approved = getPublicApprovedEntries(entries);
  const perPage = Math.max(1, entriesPerPage);

  const pages: BookPage[] = [];
  if (approved.length === 0) {
    pages.push({ pageNumber: 1, entries: [] });
    if (isTwoPageSpread) {
      pages.push({ pageNumber: 2, entries: [] });
    }
  } else {
    for (let i = 0; i < approved.length; i += perPage) {
      pages.push({
        pageNumber: pages.length + 1,
        entries: approved.slice(i, i + perPage),
      });
    }
    if (isTwoPageSpread && pages.length % 2 === 1) {
      pages.push({
        pageNumber: pages.length + 1,
        entries: [],
      });
    }
  }

  const spreads: BookSpread[] = [];
  if (!isTwoPageSpread) {
    for (let i = 0; i < pages.length; i++) {
      spreads.push({
        spreadIndex: i,
        leftPage: pages[i],
        rightPage: null,
      });
    }
    return spreads;
  }

  for (let i = 0; i < pages.length; i += 2) {
    spreads.push({
      spreadIndex: spreads.length,
      leftPage: pages[i],
      rightPage: pages[i + 1] ?? null,
    });
  }
  return spreads;
}

export function formatDiaryDate(timestampMs: number): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return 'Just now';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(timestampMs));
  } catch {
    return 'Recent';
  }
}

export type BookPointerZone = 'left-edge' | 'left-inner' | 'right-inner' | 'right-edge';

/**
 * Classifies horizontal pointer position [0..1] across the open binder spread.
 * Outer 22% edges support rapid page flipping on desktop long-press.
 */
export function classifyBookPointerZone(relativeX: number): BookPointerZone {
  const clamped = Math.max(0, Math.min(1, relativeX));
  if (clamped <= 0.22) return 'left-edge';
  if (clamped < 0.5) return 'left-inner';
  if (clamped < 0.78) return 'right-inner';
  return 'right-edge';
}

export function getPointerTurnDirection(relativeX: number): -1 | 1 {
  return relativeX < 0.5 ? -1 : 1;
}

export function isEdgeHoldZone(relativeX: number): boolean {
  const zone = classifyBookPointerZone(relativeX);
  return zone === 'left-edge' || zone === 'right-edge';
}

/**
 * Resolves touch/pointer swipe direction for turning pages naturally:
 * swiping left advances forward (+1), swiping right turns back (-1).
 */
export function resolveSwipeTurnDirection(
  dx: number,
  dy: number,
  thresholdPx: number = 42
): -1 | 1 | 0 {
  if (Math.abs(dx) < thresholdPx) return 0;
  if (Math.abs(dx) <= Math.abs(dy) * 1.15) return 0;
  return dx < 0 ? 1 : -1;
}
