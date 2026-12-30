import React, { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Send, X } from 'lucide-react';
import { soundEngine } from '../../utils/soundEngine';
import {
  GIGI_AI_TITLE,
  GIGI_INPUT_PLACEHOLDER,
  GIGI_WELCOME_MESSAGE,
  MAX_CHAT_MESSAGE_LENGTH,
  parseSafeMessageSegments,
  type ChatMessage,
} from '../../utils/gigiChatLogic';

interface GigiBlobSvgProps {
  className?: string;
  eyeOffset?: { x: number; y: number };
  isBlinking?: boolean;
}

/**
 * Pure all-pink Gigi blob mascot character:
 * Main body #E8BFC5, shadows #B76E79, highlights #F3DDE0,
 * with soft pink and white glossy reflections. Never brown or green.
 */
const GigiBlobSvg: React.FC<GigiBlobSvgProps> = ({
  className = 'w-[70px] h-[70px]',
  eyeOffset = { x: 0, y: 0 },
  isBlinking = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `gigiBodyGrad-${uid}`;
  const limbGradId = `gigiLimbGrad-${uid}`;

  return (
    <svg viewBox="0 0 110 110" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={bodyGradId} cx="42%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#F3DDE0" />
          <stop offset="52%" stopColor="#E8BFC5" />
          <stop offset="86%" stopColor="#D3939E" />
          <stop offset="100%" stopColor="#B76E79" />
        </radialGradient>
        <radialGradient id={limbGradId} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#F3DDE0" />
          <stop offset="60%" stopColor="#E8BFC5" />
          <stop offset="100%" stopColor="#B76E79" />
        </radialGradient>
      </defs>

      {/* Soft pink shadow */}
      <ellipse cx="55" cy="99" rx="26" ry="4.5" fill="#E8BFC5" opacity="0.58" />

      {/* Feet */}
      <path
        d="M35 83 C32 91, 35 96, 43 96 C48 96, 51 92, 50 85 Z"
        fill={`url(#${limbGradId})`}
      />
      <path
        d="M75 83 C78 91, 75 96, 67 96 C62 96, 59 92, 60 85 Z"
        fill={`url(#${limbGradId})`}
      />

      {/* Left arm */}
      <path
        d="M27 56 C18 60, 14 68, 19 72 C24 75, 30 70, 32 63 Z"
        fill={`url(#${limbGradId})`}
      />

      {/* Right waving arm */}
      <path
        d="M81 55 C88 46, 95 40, 99 44 C103 48, 97 58, 86 64 Z"
        fill={`url(#${limbGradId})`}
      />

      {/* Main chubby all-pink bean silhouette */}
      <path
        d="M55 15 C74 15, 85 28, 86 52 C87 74, 77 88, 55 88 C33 88, 23 74, 24 52 C25 28, 36 15, 55 15 Z"
        fill={`url(#${bodyGradId})`}
      />

      {/* Soft pink & white glossy reflections */}
      <path
        d="M36 25 C43 19, 53 18, 60 20 C52 23, 44 27, 39 33 C36 36, 33 29, 36 25 Z"
        fill="#F3DDE0"
        opacity="0.72"
      />
      <ellipse
        cx="69"
        cy="27"
        rx="4.2"
        ry="7.5"
        transform="rotate(-28 69 27)"
        fill="#FFFFFF"
        opacity="0.58"
      />
      <ellipse
        cx="65"
        cy="67"
        rx="3.4"
        ry="7.2"
        transform="rotate(24 65 67)"
        fill="#FFFFFF"
        opacity="0.32"
      />
      <ellipse cx="95" cy="46" rx="2.2" ry="1.3" fill="#FFFFFF" opacity="0.52" />

      {/* Soft pink cheek blushes */}
      <ellipse cx="36" cy="52" rx="5.5" ry="3.2" fill="#B76E79" opacity="0.42" />
      <ellipse cx="74" cy="52" rx="5.5" ry="3.2" fill="#B76E79" opacity="0.42" />

      {/* Crisp dark eyes */}
      {isBlinking ? (
        <>
          <path
            d="M39 45 Q43 48 47 45"
            fill="none"
            stroke="#49372D"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M63 45 Q67 48 71 45"
            fill="none"
            stroke="#49372D"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle
            cx={43 + eyeOffset.x * 0.45}
            cy={45 + eyeOffset.y * 0.45}
            r="4.5"
            fill="#49372D"
          />
          <circle
            cx={67 + eyeOffset.x * 0.45}
            cy={45 + eyeOffset.y * 0.45}
            r="4.5"
            fill="#49372D"
          />
          <circle
            cx={41.6 + eyeOffset.x * 0.45}
            cy={43.4 + eyeOffset.y * 0.45}
            r="1.3"
            fill="#FFFFFF"
            opacity="0.88"
          />
          <circle
            cx={65.6 + eyeOffset.x * 0.45}
            cy={43.4 + eyeOffset.y * 0.45}
            r="1.3"
            fill="#FFFFFF"
            opacity="0.88"
          />
        </>
      )}

      {/* Smile */}
      <path
        d="M50 51 Q55 57 60 51"
        fill="none"
        stroke="#49372D"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
};

const MessageText: React.FC<{ content: string; isUser: boolean }> = memo(({ content, isUser }) => {
  const segments = useMemo(() => parseSafeMessageSegments(content), [content]);

  return (
    <span className="whitespace-pre-wrap break-words">
      {segments.map((seg, idx) => {
        if (seg.type === 'link') {
          const isExternal = seg.href.startsWith('http');
          return (
            <a
              key={`${seg.href}-${idx}`}
              href={seg.href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className={
                isUser
                  ? 'underline font-semibold text-[#FFFDF9] hover:text-[#F3DDE0]'
                  : `underline ${seg.bold ? 'font-bold' : 'font-semibold'} text-[#344E41] hover:text-[#B76E79]`
              }
            >
              {seg.label}
            </a>
          );
        }
        if (seg.type === 'bold') {
          return (
            <strong key={idx} className="font-semibold">
              {seg.value}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
      })}
    </span>
  );
});
MessageText.displayName = 'MessageText';

export const GigiMascot: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [isNoticing, setIsNoticing] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idCounterRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const nextId = (prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}-${idCounterRef.current}`;
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeAbortRef.current?.abort();
    };
  }, []);

  // Gentle cursor tracking for Gigi's eyes (visual expression only — never triggers text)
  useEffect(() => {
    if (prefersReducedMotion) return;
    let lastMove = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMove < 55) return;
      lastMove = now;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      setEyeOffset({
        x: Math.max(-2.6, Math.min(2.6, nx * 2.6)),
        y: Math.max(-2.0, Math.min(2.0, ny * 2.0)),
      });
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [prefersReducedMotion]);

  // Subtle periodic blink animation
  useEffect(() => {
    if (prefersReducedMotion) return;
    let blinkTimeout: number | undefined;
    const blinkInterval = window.setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = window.setTimeout(() => setIsBlinking(false), 140);
    }, 4200);
    return () => {
      window.clearInterval(blinkInterval);
      if (blinkTimeout !== undefined) window.clearTimeout(blinkTimeout);
    };
  }, [prefersReducedMotion]);

  // Subtle one-time welcome noticing beat when entering the room (purely visual — never speaks or opens chat)
  useEffect(() => {
    if (prefersReducedMotion) return;
    const timers: number[] = [];
    timers.push(
      window.setTimeout(() => {
        if (!isMountedRef.current) return;
        setIsNoticing(true);
        setEyeOffset({ x: -0.6, y: -0.5 });
        setIsBlinking(true);
      }, 650)
    );
    timers.push(window.setTimeout(() => isMountedRef.current && setIsBlinking(false), 810));
    timers.push(window.setTimeout(() => isMountedRef.current && setIsBlinking(true), 1350));
    timers.push(window.setTimeout(() => isMountedRef.current && setIsBlinking(false), 1490));
    timers.push(
      window.setTimeout(() => {
        if (!isMountedRef.current) return;
        setEyeOffset({ x: 0, y: 0 });
        setIsNoticing(false);
      }, 2800)
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [prefersReducedMotion]);

  // Auto-scroll conversation area on new messages or typing indicator
  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion || isStreaming ? 'auto' : 'smooth',
    });
  }, [messages, isLoading, isStreaming, isOpen, prefersReducedMotion]);

  // Focus input smoothly when opened and close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playClick();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleToggleChat = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        soundEngine.playGigiChirp();
        setMessages((existing) =>
          existing.length === 0
            ? [{ id: 'gigi-welcome', role: 'assistant', content: GIGI_WELCOME_MESSAGE }]
            : existing
        );
      } else {
        soundEngine.playClick();
      }
      return next;
    });
  };

  const handleCloseChat = () => {
    soundEngine.playClick();
    setIsOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading || isStreaming) return;

    const userMsg: ChatMessage = {
      id: nextId('user'),
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);
    soundEngine.playClick();

    const apiPayload = nextMessages
      .filter((m) => m.id !== 'gigi-welcome' && !m.isError)
      .map((m) => ({ role: m.role, content: m.content }));

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 22_000);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        },
        body: JSON.stringify({ messages: apiPayload }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';

      if (res.ok && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const streamMsgId = nextId('assistant');
        let buffer = '';
        let accumulated = '';
        let started = false;
        let streamErrMsg: string | null = null;

        const processRawEvent = (rawEvent: string) => {
          for (const line of rawEvent.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const jsonPart = line.slice(5).trim();
            if (!jsonPart) continue;
            let payload: {
              delta?: string;
              done?: boolean;
              reply?: string;
              error?: string;
            };
            try {
              payload = JSON.parse(jsonPart);
            } catch {
              continue;
            }

            if (payload.error) {
              streamErrMsg = payload.error;
            } else if (payload.delta) {
              accumulated += payload.delta;
              if (!started) {
                started = true;
                setIsLoading(false);
                setIsStreaming(true);
                soundEngine.playGigiChirp();
                setMessages((prev) => [
                  ...prev,
                  { id: streamMsgId, role: 'assistant', content: accumulated },
                ]);
              } else {
                setMessages((prev) =>
                  prev.map((m) => (m.id === streamMsgId ? { ...m, content: accumulated } : m))
                );
              }
            } else if (payload.done && payload.reply && !accumulated) {
              started = true;
              accumulated = payload.reply;
              setIsLoading(false);
              setIsStreaming(true);
              soundEngine.playGigiChirp();
              setMessages((prev) => [
                ...prev,
                { id: streamMsgId, role: 'assistant', content: accumulated },
              ]);
            }
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) {
            buffer += decoder.decode();
            break;
          }
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

          let splitIdx: number;
          while ((splitIdx = buffer.indexOf('\n\n')) !== -1) {
            const rawEvent = buffer.slice(0, splitIdx);
            buffer = buffer.slice(splitIdx + 2);
            processRawEvent(rawEvent);
          }
        }

        if (buffer.trim()) {
          processRawEvent(buffer);
        }

        if (!isMountedRef.current) return;

        if (streamErrMsg && !accumulated) {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId('err'),
              role: 'assistant',
              content: streamErrMsg!,
              isError: true,
            },
          ]);
        } else if (!accumulated) {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId('err'),
              role: 'assistant',
              content: "I'm having trouble connecting right now. Please try again in a moment!",
              isError: true,
            },
          ]);
        }
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!isMountedRef.current) return;

      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('err'),
            role: 'assistant',
            content:
              data.error ||
              "I'm having trouble connecting right now. Please try again in a moment!",
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextId('assistant'),
          role: 'assistant',
          content: data.reply!,
        },
      ]);
      soundEngine.playGigiChirp();
    } catch (err) {
      if (!isMountedRef.current) return;
      const abortedByCaller =
        !timedOut && err instanceof DOMException && err.name === 'AbortError';
      if (abortedByCaller) return;

      setMessages((prev) => [
        ...prev,
        {
          id: nextId('err'),
          role: 'assistant',
          content: timedOut
            ? 'Gigi AI took a little too long to respond right now. Please try sending your message again!'
            : "I couldn't reach the AI service right now. Please check your connection and try again!",
          isError: true,
        },
      ]);
    } finally {
      window.clearTimeout(timeoutId);
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
      if (isMountedRef.current) {
        setIsLoading(false);
        setIsStreaming(false);
      }
    }
  };

  return (
    <aside
      aria-label="Gigi AI assistant"
      className="fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none select-none"
    >
      {/* AI Chat Popup (ONLY renders when visitor explicitly clicks Gigi) */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={GIGI_AI_TITLE}
          data-testid="gigi-chat-popup"
          className="pointer-events-auto select-text w-[calc(100vw-1.5rem)] sm:w-[375px] h-[min(68dvh,470px)] rounded-2xl bg-[#FFFDF9] border border-[#E8DED2] shadow-[0_20px_50px_-14px_rgba(73,55,45,0.28)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#F3DDE0] via-[#F7EFE5] to-[#D4E8D0]/65 border-b border-[#E8DED2] shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#FFFDF9] border border-[#E8BFC5] flex items-center justify-center shrink-0">
                <GigiBlobSvg className="w-7 h-7" isBlinking={isBlinking} />
              </div>
              <span className="text-sm font-bold tracking-tight text-[#49372D]">
                {GIGI_AI_TITLE}
              </span>
            </div>

            <button
              type="button"
              data-testid="gigi-chat-close"
              onClick={handleCloseChat}
              aria-label="Close Gigi AI chat"
              className="w-7 h-7 rounded-lg text-[#795548] hover:text-[#49372D] hover:bg-[#F3DDE0] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Conversation Area */}
          <div
            data-testid="gigi-chat-messages"
            className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 bg-[#F7EFE5]/70"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  data-role={msg.role}
                  data-error={msg.isError ? 'true' : undefined}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      isUser
                        ? 'bg-[#B76E79] text-[#FFFDF9] rounded-br-sm shadow-xs'
                        : msg.isError
                          ? 'bg-[#F3DDE0] border border-[#B76E79]/45 text-[#49372D] rounded-bl-sm'
                          : 'bg-[#FFFDF9] border border-[#E8DED2] text-[#49372D] rounded-bl-sm'
                    }`}
                  >
                    <MessageText content={msg.content} isUser={isUser} />
                  </div>
                </div>
              );
            })}

            {/* Typing Indicator */}
            {isLoading && (
              <div
                data-testid="gigi-typing-indicator"
                aria-label="Gigi AI is typing"
                className="flex justify-start"
              >
                <div className="rounded-2xl rounded-bl-sm bg-[#FFFDF9] border border-[#E8DED2] px-4 py-3 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A3B18A] animate-bounce [animation-delay:-0.24s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A3B18A] animate-bounce [animation-delay:-0.12s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A3B18A] animate-bounce" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#E8DED2] bg-[#FFFDF9] p-2.5 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              data-testid="gigi-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={GIGI_INPUT_PLACEHOLDER}
              maxLength={MAX_CHAT_MESSAGE_LENGTH}
              aria-label={GIGI_INPUT_PLACEHOLDER}
              className="flex-1 min-w-0 rounded-xl bg-[#F7EFE5] border border-[#E8DED2] px-3.5 py-2 text-[13px] text-[#49372D] placeholder:text-[#795548] focus:outline-none focus:border-[#344E41] focus:bg-[#FFFDF9] transition-colors"
            />
            <button
              type="submit"
              data-testid="gigi-chat-send"
              disabled={!input.trim() || isLoading || isStreaming}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-[#344E41] text-[#F7EFE5] flex items-center justify-center hover:bg-[#B76E79] disabled:opacity-45 disabled:hover:bg-[#344E41] disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Silent Floating Gigi Mascot Button (PURELY PINK) */}
      <button
        type="button"
        onClick={handleToggleChat}
        aria-label={isOpen ? 'Close Gigi AI chat' : 'Open Gigi AI chat'}
        aria-expanded={isOpen}
        data-testid="gigi-mascot-button"
        data-gigi-noticing={isNoticing ? 'true' : 'false'}
        className="pointer-events-auto relative w-[70px] h-[70px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79] rounded-2xl"
      >
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : isNoticing
                ? {
                    y: [0, -6.5, -1, -3.5, 0],
                    rotate: [0, -7, 4, -2, 0],
                    scale: [1, 1.055, 1.01, 1.02, 1],
                  }
                : {
                    y: [0, -3.5, 0],
                    scaleY: [1, 1.025, 0.985, 1],
                  }
          }
          transition={
            isNoticing
              ? { duration: 1.9, ease: 'easeInOut' }
              : {
                  duration: 3.1,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
          whileTap={{ scale: 0.91 }}
          className="w-[70px] h-[70px] flex items-center justify-center"
        >
          <GigiBlobSvg
            className="w-[70px] h-[70px] drop-shadow-[0_6px_12px_rgba(183,110,121,0.34)]"
            eyeOffset={eyeOffset}
            isBlinking={isBlinking}
          />
        </motion.div>
      </button>
    </aside>
  );
};
