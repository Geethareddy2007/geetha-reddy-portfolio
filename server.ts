import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { buildGigiSystemInstruction } from './src/data/gigiPortfolioContext.ts';
import {
  createSlidingWindowLimiter,
  createTtlResponseCache,
  FALLBACK_GEMINI_MODEL,
  getChatModelPlan,
  isQuotaOrRateLimitError,
  isTransientUpstreamError,
  normalizeChatCacheKey,
  PRIMARY_GEMINI_MODEL,
  validateChatMessages,
  type ApiChatTurn,
} from './src/utils/gigiChatLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SYSTEM_INSTRUCTION = buildGigiSystemInstruction();
const PRIMARY_QUOTA_COOLDOWN_MS = 15 * 60_000;
const PRIMARY_HEDGE_DELAY_MS = 3_500;
const PRIMARY_TIMEOUT_MS = 14_000;
const FALLBACK_TIMEOUT_MS = 12_000;
const MAX_CHAT_OUTPUT_TOKENS = 700;
let primaryQuotaCooldownUntil = 0;

let sharedAiKey = '';
let sharedAiClient: GoogleGenAI | null = null;

function getSharedAiClient(apiKey: string): GoogleGenAI {
  if (!sharedAiClient || sharedAiKey !== apiKey) {
    sharedAiKey = apiKey;
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAiClient;
}

// Rate limit: max 20 chat requests per minute per IP
const chatLimiter = createSlidingWindowLimiter(20, 60_000);
// Bounded 10-minute cache for verified single-turn Gemini responses
const singleTurnCache = createTtlResponseCache(100, 10 * 60_000);

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorDetails(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;
  return { status, message: raw };
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string };
  return (
    e.name === 'AbortError' ||
    e.name === 'RequestAbortedError' ||
    /abort(ed)?/i.test(e.message ?? '')
  );
}

function formatChatInput(turns: ApiChatTurn[]) {
  if (turns.length === 1) {
    return turns[0].content;
  }
  return turns.map((turn) =>
    turn.role === 'assistant'
      ? {
          type: 'model_output' as const,
          content: [{ type: 'text' as const, text: turn.content }],
        }
      : {
          type: 'user_input' as const,
          content: [{ type: 'text' as const, text: turn.content }],
        }
  );
}

async function runSingleModelAttempt(
  ai: GoogleGenAI,
  model: string,
  input: ReturnType<typeof formatChatInput>,
  parentSignal: AbortSignal,
  canClaimOutput: () => boolean,
  onDelta: (chunk: string) => void
): Promise<string> {
  const useStream = model === PRIMARY_GEMINI_MODEL;
  const timeoutMs = useStream ? PRIMARY_TIMEOUT_MS : FALLBACK_TIMEOUT_MS;

  // Bind an explicit JS timeout timer because passing RequestOptions.signal disables SDK timeout_ms
  const attemptCtrl = new AbortController();
  const onParentAbort = () => attemptCtrl.abort();
  if (parentSignal.aborted) {
    attemptCtrl.abort();
  } else {
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timeoutTimer = setTimeout(() => attemptCtrl.abort(), timeoutMs);

  try {
    if (!useStream) {
      const interaction = await ai.interactions.create(
        {
          model,
          input,
          system_instruction: SYSTEM_INSTRUCTION,
          generation_config: {
            thinking_level: 'low',
            max_output_tokens: MAX_CHAT_OUTPUT_TOKENS,
          },
          stream: false,
          store: false,
        },
        {
          signal: attemptCtrl.signal,
          retries: { strategy: 'none' },
        }
      );

      const reply = (interaction.output_text ?? '').trim();
      if (!reply) {
        throw new Error('Empty response received from model.');
      }
      if (canClaimOutput()) {
        onDelta(reply);
      }
      return reply;
    }

    const stream = await ai.interactions.create(
      {
        model,
        input,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'minimal',
          max_output_tokens: MAX_CHAT_OUTPUT_TOKENS,
        },
        stream: true,
        store: false,
      },
      {
        signal: attemptCtrl.signal,
        retries: { strategy: 'none' },
      }
    );

    let emittedText = '';
    let claimed = false;

    for await (const event of stream) {
      if (attemptCtrl.signal.aborted) break;
      if (
        event.event_type === 'step.delta' &&
        event.delta?.type === 'text' &&
        event.delta.text
      ) {
        if (!claimed) {
          if (!canClaimOutput()) {
            return '';
          }
          claimed = true;
        }
        emittedText += event.delta.text;
        onDelta(event.delta.text);
      }
    }

    const reply = emittedText.trim();
    if (!reply) {
      throw new Error('Empty response received from model.');
    }
    return reply;
  } finally {
    clearTimeout(timeoutTimer);
    parentSignal.removeEventListener('abort', onParentAbort);
  }
}

async function streamInteractionWithFallback(
  ai: GoogleGenAI,
  turns: ApiChatTurn[],
  clientSignal: AbortSignal,
  onDelta: (chunk: string) => void
): Promise<string> {
  const models = getChatModelPlan(primaryQuotaCooldownUntil);
  const input = formatChatInput(turns);

  if (models[0] === PRIMARY_GEMINI_MODEL) {
    const primaryCtrl = new AbortController();
    const hedgeCtrl = new AbortController();
    const onClientAbort = () => {
      primaryCtrl.abort();
      hedgeCtrl.abort();
    };
    clientSignal.addEventListener('abort', onClientAbort, { once: true });

    let winner: 'primary' | 'hedge' | null = null;
    let hedgeStarted = false;
    let hedgeTimer: NodeJS.Timeout | null = null;
    let hedgePromise: Promise<string> | null = null;

    const claim = (branch: 'primary' | 'hedge'): boolean => {
      if (clientSignal.aborted) return false;
      if (winner === null) {
        winner = branch;
        if (hedgeTimer) {
          clearTimeout(hedgeTimer);
          hedgeTimer = null;
        }
        if (branch === 'primary') {
          hedgeCtrl.abort();
        } else {
          primaryCtrl.abort();
        }
        return true;
      }
      return winner === branch;
    };

    try {
      const primaryPromise = runSingleModelAttempt(
        ai,
        PRIMARY_GEMINI_MODEL,
        input,
        primaryCtrl.signal,
        () => claim('primary'),
        onDelta
      );

      // Hedge with a fresh primary stream on slow tail latency, or fall back to gemini-4-hydrogen on quota/404/error
      const startHedge = (hedgeModel: string): Promise<string> => {
        if (hedgePromise) return hedgePromise;
        hedgeStarted = true;
        hedgePromise = runSingleModelAttempt(
          ai,
          hedgeModel,
          input,
          hedgeCtrl.signal,
          () => claim('hedge'),
          onDelta
        );
        return hedgePromise;
      };

      const raceResult = await new Promise<string>((resolve, reject) => {
        let settled = false;
        let primaryErr: unknown = null;
        let hedgeErr: unknown = null;
        let primaryDone = false;
        let hedgeDone = false;

        const maybeReject = () => {
          if (settled || !primaryDone) return;
          if (!hedgeStarted) {
            settled = true;
            reject(primaryErr);
          } else if (hedgeDone) {
            settled = true;
            reject(hedgeErr ?? primaryErr);
          }
        };

        const attachHedge = (p: Promise<string>) => {
          p.then(
            (reply) => {
              hedgeDone = true;
              if (!settled && winner === 'hedge' && reply) {
                settled = true;
                resolve(reply);
              } else if (!settled && winner === null && reply) {
                if (claim('hedge')) {
                  settled = true;
                  resolve(reply);
                }
              }
            },
            (err) => {
              hedgeDone = true;
              hedgeErr = err;
              maybeReject();
            }
          );
        };

        hedgeTimer = setTimeout(() => {
          if (settled || winner !== null || clientSignal.aborted) return;
          attachHedge(startHedge(PRIMARY_GEMINI_MODEL));
        }, PRIMARY_HEDGE_DELAY_MS);

        primaryPromise.then(
          (reply) => {
            primaryDone = true;
            if (hedgeTimer) {
              clearTimeout(hedgeTimer);
              hedgeTimer = null;
            }
            if (!settled && (winner === 'primary' || winner === null) && reply) {
              winner = 'primary';
              hedgeCtrl.abort();
              settled = true;
              resolve(reply);
            }
          },
          (err) => {
            primaryDone = true;
            primaryErr = err;
            if (hedgeTimer) {
              clearTimeout(hedgeTimer);
              hedgeTimer = null;
            }
            if (settled || clientSignal.aborted) {
              maybeReject();
              return;
            }
            const { status, message } = extractErrorDetails(err);
            const isQuota = isQuotaOrRateLimitError(status, message);
            if (isQuota) {
              primaryQuotaCooldownUntil = Date.now() + PRIMARY_QUOTA_COOLDOWN_MS;
            }
            if (
              winner === null &&
              (isQuota || isTransientUpstreamError(status, message) || status === 404 || isAbortError(err))
            ) {
              if (!hedgeStarted) {
                attachHedge(startHedge(models.includes(FALLBACK_GEMINI_MODEL) ? FALLBACK_GEMINI_MODEL : PRIMARY_GEMINI_MODEL));
              } else {
                maybeReject();
              }
            } else {
              maybeReject();
            }
          }
        );
      });

      return raceResult;
    } finally {
      if (hedgeTimer) clearTimeout(hedgeTimer);
      clientSignal.removeEventListener('abort', onClientAbort);
    }
  }

  // Fallback-only path (primary is currently in quota cooldown)
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (clientSignal.aborted) {
      throw new Error('Request aborted by client.');
    }
    try {
      return await runSingleModelAttempt(
        ai,
        models[0],
        input,
        clientSignal,
        () => !clientSignal.aborted,
        onDelta
      );
    } catch (err) {
      lastErr = err;
      const { status, message } = extractErrorDetails(err);
      if ((isTransientUpstreamError(status, message) || isAbortError(err)) && attempt === 0 && !clientSignal.aborted) {
        await sleep(200);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function sendMappedError(
  res: express.Response,
  err: unknown,
  headersSent: boolean
): void {
  if (res.writableEnded) return;
  const { status, message } = extractErrorDetails(err);
  console.error('[Gigi AI /api/chat error]', status, message);

  let httpStatus = 502;
  let code = 'UPSTREAM_ERROR';
  let errorMsg =
    'Gigi AI ran into a temporary hiccup reaching the AI service. Please try again shortly!';

  if (isQuotaOrRateLimitError(status, message)) {
    httpStatus = 429;
    code = 'QUOTA_EXCEEDED';
    errorMsg =
      'Daily free-tier AI quota was reached right now. Please try again later or select a billing-enabled API key in Settings > Secrets to increase quota.';
  } else if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
    httpStatus = 502;
    code = 'PROVIDER_AUTH_ERROR';
    errorMsg =
      'Gigi AI could not authenticate with the AI service. Please verify the GEMINI_API_KEY secret in Settings > Secrets.';
  } else if (status === 404 || /NOT_FOUND/i.test(message)) {
    httpStatus = 502;
    code = 'MODEL_NOT_FOUND';
    errorMsg = `Gigi AI model configuration returned not found (${status}).`;
  } else if (status === 503 || /UNAVAILABLE/i.test(message) || isAbortError(err)) {
    httpStatus = 503;
    code = 'SERVICE_UNAVAILABLE';
    errorMsg =
      'Gigi AI is experiencing temporary high demand right now. Please try again in a few seconds!';
  }

  if (headersSent) {
    res.write(`data: ${JSON.stringify({ error: errorMsg, code })}\n\n`);
    res.end();
    return;
  }

  res.status(httpStatus).json({ error: errorMsg, code });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(getConfiguredApiKey()),
    });
  });

  app.post('/api/chat', async (req, res) => {
    const clientIp = getClientIp(req);
    const rate = chatLimiter.check(clientIp);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Whoa, lots of questions! Please wait ${rate.retryAfterSec}s before asking again.`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    const validation = validateChatMessages(req.body);
    if (!validation.ok || !validation.messages) {
      res.status(400).json({
        error: validation.error || 'Invalid chat request.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Gigi AI is temporarily unavailable because the server GEMINI_API_KEY secret has not been configured yet.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const wantsStream = Boolean(req.headers.accept?.includes('text/event-stream'));
    let sseStarted = false;

    const startSseIfNeeded = () => {
      if (sseStarted || res.writableEnded) return;
      sseStarted = true;
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
    };

    // Fast path for verified single-turn repeat questions cached in memory
    const turns = validation.messages;
    const singleCacheKey =
      turns.length === 1 ? normalizeChatCacheKey(turns[0].content) : '';
    if (singleCacheKey.length >= 2 && singleCacheKey.length <= 140) {
      const cachedReply = singleTurnCache.get(singleCacheKey);
      if (cachedReply) {
        if (wantsStream) {
          startSseIfNeeded();
          res.write(`data: ${JSON.stringify({ delta: cachedReply })}\n\n`);
          res.write(`data: ${JSON.stringify({ done: true, reply: cachedReply })}\n\n`);
          res.end();
        } else {
          res.json({ reply: cachedReply });
        }
        return;
      }
    }

    const clientAbortCtrl = new AbortController();
    const handleReqClose = () => {
      if (!res.writableEnded) {
        clientAbortCtrl.abort();
      }
    };
    res.on('close', handleReqClose);

    try {
      const ai = getSharedAiClient(apiKey);
      const reply = await streamInteractionWithFallback(
        ai,
        turns,
        clientAbortCtrl.signal,
        (delta) => {
          if (!wantsStream || res.writableEnded) return;
          startSseIfNeeded();
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        }
      );

      if (singleCacheKey.length >= 2 && singleCacheKey.length <= 140 && reply) {
        singleTurnCache.set(singleCacheKey, reply);
      }

      if (res.writableEnded) return;

      if (wantsStream) {
        startSseIfNeeded();
        res.write(`data: ${JSON.stringify({ done: true, reply })}\n\n`);
        res.end();
      } else {
        res.json({ reply });
      }
    } catch (err) {
      if (clientAbortCtrl.signal.aborted && res.writableEnded) {
        return;
      }
      sendMappedError(res, err, sseStarted);
    } finally {
      res.off('close', handleReqClose);
    }
  });

  // Catch any unknown /api/* route cleanly as JSON
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start portfolio server:', err);
  process.exit(1);
});
