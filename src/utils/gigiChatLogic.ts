export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  isError?: boolean;
}

export interface ApiChatTurn {
  role: ChatRole;
  content: string;
}

export const GIGI_AI_TITLE = 'Gigi AI';

export const GIGI_WELCOME_MESSAGE =
  "Hey! I'm Gigi, Geetha's AI assistant. 💗 Ask me anything about her projects, skills, education, experience, or achievements!";

export const GIGI_INPUT_PLACEHOLDER = 'Ask me anything about Geetha...';

export const MAX_CHAT_MESSAGE_LENGTH = 1000;
export const MAX_CHAT_HISTORY_TURNS = 10;

export interface ChatValidationResult {
  ok: boolean;
  error?: string;
  messages?: ApiChatTurn[];
}

/**
 * Validates and normalizes incoming /api/chat conversation payloads.
 */
export function validateChatMessages(body: unknown): ChatValidationResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const rawMessages = (body as { messages?: unknown }).messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return { ok: false, error: 'Please enter a message before sending.' };
  }

  const normalized: ApiChatTurn[] = [];
  for (const item of rawMessages) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Invalid message format.' };
    }
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (role !== 'user' && role !== 'assistant') {
      return { ok: false, error: 'Invalid message role.' };
    }
    if (typeof content !== 'string') {
      return { ok: false, error: 'Message content must be text.' };
    }
    const trimmed = content.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
      return {
        ok: false,
        error: `Please keep each message under ${MAX_CHAT_MESSAGE_LENGTH} characters.`,
      };
    }
    normalized.push({ role, content: trimmed });
  }

  if (normalized.length === 0) {
    return { ok: false, error: 'Please type a question first.' };
  }

  const latest = normalized[normalized.length - 1];
  if (latest.role !== 'user') {
    return { ok: false, error: 'The latest message must come from the visitor.' };
  }

  // Keep conversation bounded while preserving latest turn
  const sliced = normalized.slice(-MAX_CHAT_HISTORY_TURNS);
  return { ok: true, messages: sliced };
}

/**
 * Creates a deterministic in-memory sliding-window rate limiter keyed by client identifier.
 */
export function createSlidingWindowLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return {
    check(key: string, nowMs: number = Date.now()): { allowed: boolean; retryAfterSec: number } {
      const cutoff = nowMs - windowMs;
      const existing = hits.get(key) ?? [];
      const recent = existing.filter((ts) => ts > cutoff);

      if (recent.length >= maxRequests) {
        hits.set(key, recent);
        const oldest = recent[0] ?? nowMs;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
        return { allowed: false, retryAfterSec };
      }

      recent.push(nowMs);
      hits.set(key, recent);

      // Periodic prune of stale keys to prevent unbounded growth
      if (hits.size > 500) {
        for (const [entryKey, timestamps] of hits.entries()) {
          if (timestamps.every((ts) => ts <= cutoff)) {
            hits.delete(entryKey);
          }
        }
      }

      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

export type MessageSegment =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'link'; label: string; href: string; bold?: boolean };

const SAFE_URL_PATTERN = /^(https?:\/\/[^\s)]+|mailto:[^\s)]+)$/i;

export function isSafeLinkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!SAFE_URL_PATTERN.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

/**
 * Splits chat reply text into safe plain-text, bold, and validated clickable link segments.
 * Supports **[Label](url)**, [Label](url), **bold**, and bare https:// / mailto: URLs.
 */
export function parseSafeMessageSegments(text: string): MessageSegment[] {
  const segments: MessageSegment[] = [];
  const tokenRegex =
    /\*\*\[([^\]]+)\]\(([^)\s]+)\)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|(https?:\/\/[^\s<>"')\]]+|mailto:[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }

    if (match[1] && match[2]) {
      const label = match[1];
      const href = match[2];
      if (isSafeLinkUrl(href)) {
        segments.push({ type: 'link', label, href, bold: true });
      } else {
        segments.push({ type: 'bold', value: label });
      }
    } else if (match[3] && match[4]) {
      const label = match[3];
      const href = match[4];
      if (isSafeLinkUrl(href)) {
        segments.push({ type: 'link', label, href });
      } else {
        segments.push({ type: 'text', value: label });
      }
    } else if (match[5]) {
      segments.push({ type: 'bold', value: match[5] });
    } else if (match[6]) {
      let rawUrl = match[6];
      let trailing = '';
      while (/[.,!?;:]$/.test(rawUrl)) {
        trailing = rawUrl.slice(-1) + trailing;
        rawUrl = rawUrl.slice(0, -1);
      }
      if (isSafeLinkUrl(rawUrl)) {
        segments.push({ type: 'link', label: rawUrl, href: rawUrl });
      } else {
        segments.push({ type: 'text', value: rawUrl });
      }
      if (trailing) {
        segments.push({ type: 'text', value: trailing });
      }
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', value: text }];
}

export const PRIMARY_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_GEMINI_MODEL = 'gemini-4-hydrogen';

export function isQuotaOrRateLimitError(status: number, message: string): boolean {
  return status === 429 || /RESOURCE_EXHAUSTED|quota exceeded|rate[- ]?limit/i.test(message);
}

export function isTransientUpstreamError(status: number, message: string): boolean {
  return (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /UNAVAILABLE|DEADLINE_EXCEEDED|ECONNRESET|ETIMEDOUT/i.test(message)
  );
}

export function getChatModelPlan(primaryCooldownUntil: number, nowMs: number = Date.now()): string[] {
  if (primaryCooldownUntil > nowMs) {
    return [FALLBACK_GEMINI_MODEL];
  }
  return [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
}

/**
 * Normalizes a single-turn visitor message for short-TTL cache lookup.
 */
export function normalizeChatCacheKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[?!.]+$/g, '')
    .trim();
}

/**
 * Bounded LRU + TTL cache for verified Gemini single-turn replies.
 */
export function createTtlResponseCache(maxEntries: number, ttlMs: number) {
  const store = new Map<string, { value: string; expiresAt: number }>();

  return {
    get(key: string, nowMs: number = Date.now()): string | null {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= nowMs) {
        store.delete(key);
        return null;
      }
      // Refresh LRU insertion order
      store.delete(key);
      store.set(key, entry);
      return entry.value;
    },
    set(key: string, value: string, nowMs: number = Date.now()): void {
      if (!key || !value) return;
      if (store.has(key)) {
        store.delete(key);
      } else if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) {
          store.delete(oldestKey);
        }
      }
      store.set(key, { value, expiresAt: nowMs + ttlMs });
    },
    get size(): number {
      return store.size;
    },
  };
}
