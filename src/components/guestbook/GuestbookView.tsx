import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  Feather,
  Heart,
  KeyRound,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEngine';
import { auth, isVerifiedAdminUser } from '../../lib/firebase';
import {
  deleteGuestbookEntry,
  fetchApprovedGuestbookEntries,
  submitGuestbookEntry,
} from '../../services/guestbookService';
import {
  ALLOWED_STICKERS,
  AUTHOR_NAME_MAX,
  checkSubmissionCooldown,
  ENTRIES_PER_PAGE,
  formatDiaryDate,
  getPointerTurnDirection,
  isEdgeHoldZone,
  MESSAGE_MAX,
  paginateGuestbookSpreads,
  resolveSwipeTurnDirection,
  sortEntriesNewestFirst,
  validateGuestbookSubmission,
  type BookPage,
  type GuestbookEntryRecord,
  type GuestbookSticker,
} from '../../utils/guestbookLogic';
import { DoodleCanvas } from './DoodleCanvas';
import { STICKER_META, StickerIcon } from './DiaryStickers';

interface GuestbookViewProps {
  onBackToRoom: () => void;
  onOpenModeration: () => void;
}

/** Pastel index tabs matching the 6-ring pink binder reference */
const BINDER_DIVIDER_TABS = [
  '#F5E2E6',
  '#F6D1DC',
  '#F498B3',
  '#F7AA9D',
  '#EED7E0',
  '#E6C1C9',
  '#F3D2CC',
  '#F5A499',
  '#EDD6DF',
  '#F4B5C7',
  '#F4DCE2',
];

/** Six-ring spacing percentages (3 upper cluster, 3 lower cluster) matching the reference binder */
const RING_Y_PERCENTS = [13.5, 24.5, 35.5, 64.5, 75.5, 86.5];

const BinderChromeRings: React.FC<{ singlePageMobile?: boolean }> = ({
  singlePageMobile = false,
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 bottom-0 z-30 flex items-center justify-center ${
        singlePageMobile ? 'left-0 w-7' : 'left-1/2 -translate-x-1/2 w-12'
      }`}
    >
      {/* Brushed silver vertical spine rail */}
      <div
        className={`relative h-[calc(100%+6px)] -my-[3px] rounded-[4px] border border-[#6E6769]/75 shadow-[0_2px_6px_rgba(35,24,28,0.35)] ${
          singlePageMobile ? 'w-3.5' : 'w-4 sm:w-[18px]'
        }`}
        style={{
          background:
            'linear-gradient(90deg, #8F898B 0%, #F8F6F7 24%, #4A4345 48%, #DED9DA 74%, #6D6668 100%)',
        }}
      >
        {/* Chrome rivets between rings 1-2 and rings 5-6 */}
        {[19, 81].map((topPct) => (
          <span
            key={topPct}
            style={{ top: `${topPct}%` }}
            className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-3.5 rounded-full border border-[#5B5456] shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_1px_2px_rgba(0,0,0,0.45)] bg-gradient-to-br from-[#FBF9FA] via-[#A9A3A5] to-[#575052]"
          />
        ))}
      </div>

      {/* 6 Metallic arched binder rings */}
      {RING_Y_PERCENTS.map((topPct) => (
        <div
          key={topPct}
          style={{ top: `${topPct}%` }}
          className={`absolute -translate-y-1/2 ${
            singlePageMobile ? '-left-0.5 w-8 h-3.5' : 'left-1/2 -translate-x-1/2 w-11 sm:w-12 h-3.5'
          }`}
        >
          {/* Ring underside shadow */}
          <div className="absolute inset-x-0.5 top-[5px] h-[7px] rounded-full bg-[#3A272B]/28 blur-[1.5px]" />
          {/* Curved metallic ring loop */}
          <div
            className="relative w-full h-[9px] rounded-full border border-[#5A5355]/85 shadow-[0_1.5px_2px_rgba(0,0,0,0.3)]"
            style={{
              background:
                'linear-gradient(180deg, #FBFBFB 0%, #D9D5D6 28%, #5D5658 58%, #EAE6E7 82%, #7D7678 100%)',
            }}
          />
        </div>
      ))}
    </div>
  );
};

const BinderPageHoles: React.FC<{ side: 'left' | 'right'; singlePageMobile?: boolean }> = ({
  side,
  singlePageMobile = false,
}) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none absolute top-0 bottom-0 z-20 ${
      singlePageMobile
        ? 'left-6'
        : side === 'left'
          ? 'right-1.5 sm:right-2'
          : 'left-1.5 sm:left-2'
    }`}
  >
    {RING_Y_PERCENTS.map((topPct) => (
      <span
        key={topPct}
        style={{ top: `${topPct}%` }}
        className="absolute -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#523F43]/75 ring-1 ring-[#3D2C30]/40 shadow-[inset_0_1.5px_2px_rgba(0,0,0,0.55)]"
      />
    ))}
  </div>
);

const DiaryPageEntry: React.FC<{
  entry: GuestbookEntryRecord;
  indexOnPage: number;
  canDelete?: boolean;
  isDeleting?: boolean;
  onDelete?: () => void;
}> = ({ entry, indexOnPage, canDelete = false, isDeleting = false, onDelete }) => {
  const tapeRotation = indexOnPage % 2 === 0 ? '-rotate-2' : 'rotate-2';

  return (
    <article
      data-testid="guestbook-entry-card"
      className="relative flex-1 flex flex-col justify-between py-2 sm:py-3"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/* Subtle washi accent strip above signature */}
            <span
              aria-hidden="true"
              className={`inline-block w-12 h-2.5 rounded-xs bg-[#FAD7DF]/85 border border-[#EAB2BF]/60 mb-1.5 ${tapeRotation}`}
            />
            <h3 className="font-handwriting text-3xl sm:text-[34px] font-bold text-[#49372D] leading-tight truncate">
              {entry.authorName}
            </h3>
            <p className="text-xs font-medium text-[#9D8377] mt-0.5">
              {formatDiaryDate(entry.createdAtMs)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 pt-2">
            {entry.sticker !== 'none' && (
              <StickerIcon sticker={entry.sticker} className="w-7 h-7" />
            )}
            {canDelete && onDelete && (
              <button
                type="button"
                data-testid="guestbook-entry-delete"
                disabled={isDeleting}
                onClick={onDelete}
                aria-label={`Delete entry by ${entry.authorName}`}
                title="Delete note"
                className="p-2 rounded-lg border border-[#E8DED2] bg-white text-[#795548] hover:text-[#B76E79] hover:border-[#B76E79] hover:bg-[#F3DDE0]/40 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <p className="font-open-sans text-[15px] sm:text-base leading-relaxed text-[#49372D] whitespace-pre-wrap break-words">
          {entry.message}
        </p>

        {entry.doodleDataUrl && (
          <div className="pt-2">
            <div className="rounded-xl bg-[#FFFCFA] border border-[#EFE2E5] p-2.5">
              <img
                src={entry.doodleDataUrl}
                alt={`Doodle drawn by ${entry.authorName}`}
                loading="lazy"
                className="w-full max-h-40 object-contain rounded-lg"
              />
            </div>
          </div>
        )}
      </div>
    </article>
  );
};

export const GuestbookView: React.FC<GuestbookViewProps> = ({
  onBackToRoom,
  onOpenModeration,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [mode, setMode] = useState<'read' | 'write'>('read');
  const [isTwoPageSpread, setIsTwoPageSpread] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 920 : true
  );
  const [isWriteTwoCol, setIsWriteTwoCol] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const [entries, setEntries] = useState<GuestbookEntryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [spreadIndex, setSpreadIndex] = useState(0);
  const [flipDirection, setFlipDirection] = useState<1 | -1>(1);
  const [flipKey, setFlipKey] = useState(0);
  const [isRapidFlipping, setIsRapidFlipping] = useState(false);
  const [dragTiltDeg, setDragTiltDeg] = useState(0);

  // Writing state
  const [authorName, setAuthorName] = useState('');
  const [message, setMessage] = useState('');
  const [sticker, setSticker] = useState<GuestbookSticker>('heart');
  const [doodleDataUrl, setDoodleDataUrl] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [stampedSuccess, setStampedSuccess] = useState(false);
  const lastSubmitAtRef = useRef<number | null>(null);

  // Refs for fresh state during rapid desktop edge-hold flipping & touch swipes
  const spreadIndexRef = useRef(0);
  const totalSpreadsRef = useRef(1);
  const lastSwooshAtRef = useRef(0);
  const holdTimerRef = useRef<number | null>(null);
  const rapidIntervalRef = useRef<number | null>(null);
  const pointerSessionRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    relX: number;
    dir: -1 | 1;
    isEdge: boolean;
    didRapidFlip: boolean;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onResize = () => {
      setIsTwoPageSpread(window.innerWidth >= 920);
      setIsWriteTwoCol(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setIsOwner(isVerifiedAdminUser(nextUser));
    });
  }, []);

  const loadApprovedEntries = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchApprovedGuestbookEntries();
      setEntries(list);
    } catch {
      setLoadError("We couldn't open the diary pages right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApprovedEntries();
  }, []);

  const spreads = paginateGuestbookSpreads(entries, isTwoPageSpread, ENTRIES_PER_PAGE);

  useEffect(() => {
    if (spreadIndex >= spreads.length) {
      setSpreadIndex(Math.max(0, spreads.length - 1));
    }
  }, [spreads.length, spreadIndex]);

  useEffect(() => {
    spreadIndexRef.current = spreadIndex;
  }, [spreadIndex]);

  useEffect(() => {
    totalSpreadsRef.current = spreads.length;
  }, [spreads.length]);

  const currentSpread = spreads[spreadIndex] ?? {
    spreadIndex: 0,
    leftPage: { pageNumber: 1, entries: [] },
    rightPage: isTwoPageSpread ? { pageNumber: 2, entries: [] } : null,
  };

  const totalPhysicalPages = spreads.reduce(
    (sum, s) => sum + 1 + (s.rightPage ? 1 : 0),
    0
  );

  const canGoPrev = mode === 'read' && spreadIndex > 0;
  const canGoNext = mode === 'read' && spreadIndex < spreads.length - 1;

  const turnPage = useCallback((dir: 1 | -1, rapid: boolean = false) => {
    const curr = spreadIndexRef.current;
    const maxIdx = Math.max(0, totalSpreadsRef.current - 1);
    const next = Math.max(0, Math.min(maxIdx, curr + dir));
    if (next === curr) return false;

    const now = performance.now();
    if (!rapid || now - lastSwooshAtRef.current > 160) {
      soundEngine.playSwoosh();
      lastSwooshAtRef.current = now;
    }

    spreadIndexRef.current = next;
    setFlipDirection(dir);
    setFlipKey((k) => k + 1);
    setSpreadIndex(next);
    return true;
  }, []);

  const clearHoldAndRapidFlip = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (rapidIntervalRef.current !== null) {
      window.clearInterval(rapidIntervalRef.current);
      rapidIntervalRef.current = null;
    }
    setIsRapidFlipping(false);
    setDragTiltDeg(0);
  }, []);

  useEffect(() => {
    return () => {
      clearHoldAndRapidFlip();
    };
  }, [clearHoldAndRapidFlip]);

  // Keyboard arrow navigation when browsing diary
  useEffect(() => {
    if (mode !== 'read') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        turnPage(-1, false);
      } else if (e.key === 'ArrowRight') {
        turnPage(1, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, turnPage]);

  const handleToggleMode = (nextMode: 'read' | 'write') => {
    if (nextMode === mode) return;
    clearHoldAndRapidFlip();
    soundEngine.playClick();
    setFlipDirection(nextMode === 'write' ? 1 : -1);
    setFlipKey((k) => k + 1);
    setSubmitError(null);
    setStampedSuccess(false);
    setMode(nextMode);
  };

  const handleBookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'read') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, a, input, textarea, label')) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const dir = getPointerTurnDirection(relX);
    const isEdge = isEdgeHoldZone(relX);

    clearHoldAndRapidFlip();

    pointerSessionRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      relX,
      dir,
      isEdge,
      didRapidFlip: false,
      moved: false,
    };

    // Long-press at left/right binder edges flips pages rapidly until released
    if (isEdge) {
      holdTimerRef.current = window.setTimeout(() => {
        const session = pointerSessionRef.current;
        if (!session || !session.active || session.moved) return;
        session.didRapidFlip = true;
        setIsRapidFlipping(true);
        turnPage(session.dir, true);
        rapidIntervalRef.current = window.setInterval(() => {
          const activeSession = pointerSessionRef.current;
          if (!activeSession || !activeSession.active) return;
          const flipped = turnPage(activeSession.dir, true);
          if (!flipped) {
            clearHoldAndRapidFlip();
          }
        }, 145);
      }, 250);
    }
  };

  const handleBookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = pointerSessionRef.current;
    if (!session || !session.active) return;

    session.currentX = e.clientX;
    session.currentY = e.clientY;
    const dx = e.clientX - session.startX;
    const dy = e.clientY - session.startY;

    if (Math.hypot(dx, dy) > 12) {
      session.moved = true;
      if (!session.didRapidFlip && holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (!session.didRapidFlip && Math.abs(dx) > Math.abs(dy)) {
        const clamped = Math.max(-150, Math.min(150, dx));
        setDragTiltDeg((clamped / 150) * 14);
      }
    }
  };

  const finishBookPointerInteraction = () => {
    const session = pointerSessionRef.current;
    if (!session || !session.active) return;

    session.active = false;
    const dx = session.currentX - session.startX;
    const dy = session.currentY - session.startY;
    const { didRapidFlip, moved, dir } = session;

    clearHoldAndRapidFlip();
    pointerSessionRef.current = null;

    if (didRapidFlip) return;

    if (moved) {
      const swipeDir = resolveSwipeTurnDirection(dx, dy, 40);
      if (swipeDir !== 0) {
        turnPage(swipeDir, false);
      }
      return;
    }

    // Single click or touch tap: left side turns back, right side turns forward
    turnPage(dir, false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    const cooldown = checkSubmissionCooldown(lastSubmitAtRef.current);
    if (!cooldown.allowed) {
      setSubmitError(
        `Take a tiny breather—you can leave another mark in ${cooldown.waitSeconds}s.`
      );
      return;
    }

    const validation = validateGuestbookSubmission({
      authorName,
      message,
      doodleDataUrl,
      sticker,
    });
    if (!validation.ok) {
      setSubmitError(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      const { entry } = await submitGuestbookEntry(validation.sanitized);
      lastSubmitAtRef.current = Date.now();
      setEntries((prev) => sortEntriesNewestFirst([entry, ...prev]));
      spreadIndexRef.current = 0;
      setSpreadIndex(0);
      setStampedSuccess(true);
      setAuthorName('');
      setMessage('');
      setDoodleDataUrl('');
      setSticker('heart');
      soundEngine.playGigiChirp();
    } catch {
      setSubmitError(
        "Couldn't save your mark to the diary right now. Please try again in a moment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!isOwner || deletingId) return;
    setDeletingId(entryId);
    try {
      await deleteGuestbookEntry(entryId);
      setEntries((prev) => prev.filter((item) => item.id !== entryId));
    } catch {
      setLoadError('Could not delete that diary note right now. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  const renderPageContent = (page: BookPage, side: 'left' | 'right') => {
    const isEmptyBook = !loading && !loadError && entries.length === 0;
    const isDesktopLeft = isTwoPageSpread && side === 'left';
    const isDesktopRight = isTwoPageSpread && side === 'right';

    return (
      <div
        className={`relative flex flex-col justify-between min-h-[430px] sm:min-h-[520px] bg-white select-none ${
          isDesktopLeft
            ? 'pl-6 pr-8 sm:pl-9 sm:pr-11 py-6 sm:py-8 shadow-[inset_-14px_0_24px_-16px_rgba(92,62,68,0.22)]'
            : isDesktopRight
              ? 'pl-8 pr-6 sm:pl-11 sm:pr-9 py-6 sm:py-8 shadow-[inset_14px_0_24px_-16px_rgba(92,62,68,0.22)]'
              : 'pl-10 pr-6 py-6 shadow-[inset_14px_0_24px_-16px_rgba(92,62,68,0.2)]'
        }`}
      >
        {/* Punched binder ring holes on the inner spine edge */}
        <BinderPageHoles
          side={isDesktopLeft ? 'left' : 'right'}
          singlePageMobile={!isTwoPageSpread}
        />

        {/* Subtle interactive page-edge corner shadow on hover for desktop */}
        {isDesktopLeft && canGoPrev && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 w-10 bg-gradient-to-r from-[#E8BFC5]/18 to-transparent opacity-0 group-hover/book:opacity-100 transition-opacity"
          />
        )}
        {((isDesktopRight && canGoNext) || (!isTwoPageSpread && canGoNext)) && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 right-0 w-10 bg-gradient-to-l from-[#E8BFC5]/18 to-transparent opacity-0 group-hover/book:opacity-100 transition-opacity"
          />
        )}

        <div className="relative z-10 flex-1 flex flex-col">
          {/* Subtle top page header */}
          <div className="flex items-center justify-between border-b border-[#F3E6E9] pb-2.5 mb-4">
            <span className="font-handwriting text-lg text-[#B76E79] font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {side === 'left' ? "Geetha's Studio Diary" : 'Warm Notes & Doodles'}
            </span>
            <span className="text-[11px] font-medium text-[#B39A90] tabular-nums">
              Page {page.pageNumber}
            </span>
          </div>

          {loading ? (
            <div className="space-y-4 py-6">
              <div className="h-7 w-40 rounded bg-[#F7ECEF] animate-pulse" />
              <div className="h-4 w-full rounded bg-[#FAF4F5] animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-[#FAF4F5] animate-pulse" />
              <div className="h-4 w-3/4 rounded bg-[#FAF4F5] animate-pulse" />
            </div>
          ) : loadError && side === 'left' ? (
            <div className="my-auto text-center space-y-3 py-8">
              <p className="text-sm font-medium text-[#795548]">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadApprovedEntries()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B76E79] text-[#FFFDF9] text-xs font-semibold hover:bg-[#49372D] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : isEmptyBook && page.pageNumber === 1 ? (
            <div className="my-auto text-center space-y-3 py-8 px-3">
              <div className="w-11 h-11 rounded-2xl bg-[#F3DDE0] text-[#B76E79] flex items-center justify-center mx-auto">
                <Feather className="w-5 h-5" />
              </div>
              <h2 className="font-handwriting text-3xl font-bold text-[#49372D]">
                Fresh Diary Pages
              </h2>
              <p className="text-sm text-[#795548] max-w-xs mx-auto">
                No notes have been pinned yet—be the very first visitor to leave your mark in Geetha&apos;s diary!
              </p>
              <button
                type="button"
                onClick={() => handleToggleMode('write')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B76E79] text-[#FFFDF9] text-xs font-semibold hover:bg-[#344E41] transition-colors cursor-pointer"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>Write the First Note</span>
              </button>
            </div>
          ) : page.entries.length === 0 ? (
            <div className="my-auto text-center space-y-3 py-8 px-4">
              <p className="font-handwriting text-2xl text-[#B76E79]">
                A blank crisp page waiting for your note...
              </p>
              <button
                type="button"
                onClick={() => handleToggleMode('write')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F6E6EA] border border-[#E2B5BE] text-[#49372D] text-xs font-semibold hover:bg-[#E8BFC5] transition-colors cursor-pointer"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>Leave Your Mark</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              {page.entries.map((entry, idx) => (
                <DiaryPageEntry
                  key={entry.id}
                  entry={entry}
                  indexOnPage={idx}
                  canDelete={isOwner}
                  isDeleting={deletingId === entry.id}
                  onDelete={() => void handleDeleteEntry(entry.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer page stamp */}
        <div className="relative z-10 pt-3 mt-4 border-t border-[#F3E6E9] flex items-center justify-between text-[11px] text-[#B39A90] tabular-nums">
          <span>K. Geetha Reddy</span>
          <span>
            {page.pageNumber} / {Math.max(1, totalPhysicalPages)}
          </span>
        </div>
      </div>
    );
  };

  const flipDuration = isRapidFlipping ? 0.13 : 0.36;

  return (
    <main
      data-testid="guestbook-view"
      className="min-h-[100dvh] w-full bg-gradient-to-br from-[#F7EFE5] via-[#F3DDE0]/60 to-[#E8DED2] px-3 py-4 sm:px-6 sm:py-6 flex flex-col justify-between overflow-x-hidden"
    >
      {/* Top Studio Desk Navigation */}
      <header className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          type="button"
          data-testid="guestbook-back-room"
          onClick={() => {
            soundEngine.playClick();
            onBackToRoom();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9] border border-[#E8DED2] text-xs font-semibold text-[#49372D] hover:border-[#B76E79] transition-colors shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Room</span>
        </button>

        <div className="text-center order-last sm:order-none w-full sm:w-auto">
          <h1 className="font-agustina text-2xl sm:text-3xl text-[#B76E79] leading-[1.45] pb-1">
            Guestbook
          </h1>
          <p className="text-xs text-[#795548] mt-0.5">
            Scrapbook notes &amp; doodles left on Geetha&apos;s desk
          </p>
        </div>

        <button
          type="button"
          data-testid="guestbook-toggle-write"
          onClick={() => handleToggleMode(mode === 'read' ? 'write' : 'read')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors shadow-xs cursor-pointer ${
            mode === 'write'
              ? 'bg-[#344E41] text-[#FFFDF9] hover:bg-[#49372D]'
              : 'bg-[#B76E79] text-[#FFFDF9] hover:bg-[#344E41]'
          }`}
        >
          {mode === 'read' ? (
            <>
              <Feather className="w-3.5 h-3.5" />
              <span>Leave Your Mark</span>
            </>
          ) : (
            <>
              <BookOpen className="w-3.5 h-3.5" />
              <span>Browse Diary</span>
            </>
          )}
        </button>
      </header>

      {/* Pastel Pink Stitched 6-Ring Leather Binder */}
      <section className="max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center">
        <div
          data-testid="guestbook-binder"
          className={`group/book relative rounded-[20px] bg-gradient-to-br from-[#ECC1C6] via-[#E4B3BA] to-[#DB9FA8] p-[8px] sm:p-[12px] shadow-[0_26px_65px_-16px_rgba(92,55,62,0.34)] border border-[#CE949D]/70 ${
            mode === 'read' ? 'cursor-pointer touch-pan-y' : ''
          }`}
          style={{ perspective: '2000px' }}
          onPointerDown={handleBookPointerDown}
          onPointerMove={handleBookPointerMove}
          onPointerUp={finishBookPointerInteraction}
          onPointerCancel={clearHoldAndRapidFlip}
          onPointerLeave={() => {
            if (pointerSessionRef.current?.active) {
              clearHoldAndRapidFlip();
              pointerSessionRef.current = null;
            }
          }}
        >
          {/* Fine perimeter stitched thread inset inside the leather border */}
          <div className="relative rounded-[14px] border border-dashed border-[#B77C85]/80 p-1.5 sm:p-2 pr-4 sm:pr-5 bg-transparent">
            {/* Pastel tabbed dividers peeking along the right edge of the binder */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 bottom-3 right-[5px] sm:right-[7px] w-3.5 sm:w-4 flex flex-col justify-between gap-[2px] z-0"
            >
              {BINDER_DIVIDER_TABS.map((color, idx) => (
                <span
                  key={idx}
                  style={{ backgroundColor: color }}
                  className="flex-1 rounded-r-[3px] border-y border-r border-[#C99EA6]/45 shadow-[1px_1px_2px_rgba(80,45,52,0.14)]"
                />
              ))}
            </div>

            {/* White Crisp Binder Paper Stack + Center Chrome 6-Ring Mechanism */}
            <div className="relative z-10 rounded-[3px] bg-white shadow-[0_3px_12px_rgba(68,38,44,0.18),3px_0_0_#F2EAEC,5px_0_0_#E6DCDE,-3px_0_0_#F2EAEC]">
              <BinderChromeRings
                singlePageMobile={
                  mode === 'read' ? !isTwoPageSpread : !isWriteTwoCol
                }
              />

              {mode === 'read' ? (
                <div
                  className="relative overflow-hidden rounded-[3px]"
                  style={{
                    transform:
                      dragTiltDeg !== 0 && !prefersReducedMotion
                        ? `rotateY(${dragTiltDeg}deg)`
                        : undefined,
                    transition: dragTiltDeg === 0 ? 'transform 180ms ease-out' : undefined,
                  }}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.div
                      key={`read-spread-${spreadIndex}-${isTwoPageSpread ? '2p' : '1p'}`}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : {
                              opacity: 0.25,
                              rotateY: flipDirection > 0 ? 18 : -18,
                              transformOrigin: isTwoPageSpread
                                ? 'center center'
                                : 'left center',
                            }
                      }
                      animate={{ opacity: 1, rotateY: 0 }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : {
                              opacity: 0,
                              rotateY: flipDirection > 0 ? -16 : 16,
                              transformOrigin: isTwoPageSpread
                                ? 'center center'
                                : 'left center',
                            }
                      }
                      transition={{
                        duration: flipDuration,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className={`grid ${
                        isTwoPageSpread ? 'grid-cols-2' : 'grid-cols-1'
                      } relative bg-white rounded-[3px]`}
                    >
                      {renderPageContent(currentSpread.leftPage, 'left')}
                      {isTwoPageSpread &&
                        currentSpread.rightPage &&
                        renderPageContent(currentSpread.rightPage, 'right')}
                    </motion.div>
                  </AnimatePresence>

                  {/* Hinged paper sheet sweeping across the rings during a page flip */}
                  <AnimatePresence>
                    {!prefersReducedMotion && flipKey > 0 && isTwoPageSpread && (
                      <motion.div
                        key={`turn-leaf-${flipKey}`}
                        aria-hidden="true"
                        initial={{
                          rotateY: 0,
                          opacity: 0.92,
                        }}
                        animate={{
                          rotateY: flipDirection > 0 ? -172 : 172,
                          opacity: 0,
                        }}
                        exit={{ opacity: 0 }}
                        transition={{
                          duration: flipDuration,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{
                          transformOrigin:
                            flipDirection > 0 ? 'left center' : 'right center',
                          backfaceVisibility: 'hidden',
                        }}
                        className={`pointer-events-none absolute top-0 bottom-0 w-1/2 z-20 bg-gradient-to-r from-[#FAF6F7] via-white to-[#F3E9EC] shadow-[0_8px_24px_rgba(70,40,46,0.22)] ${
                          flipDirection > 0 ? 'left-1/2' : 'left-0'
                        }`}
                      />
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <motion.div
                  key="write-spread"
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0.4, rotateY: 10 }}
                  animate={{ opacity: 1, rotateY: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0.35, rotateY: -10 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-1 lg:grid-cols-2 relative bg-white rounded-[3px] overflow-hidden"
                >
                  {/* LEFT PAGE: Writing Form + Sticker + Doodle Canvas */}
                  <form
                    onSubmit={handleSubmit}
                    className="relative pl-10 pr-5 lg:pl-9 lg:pr-11 py-5 sm:py-6 bg-white border-b lg:border-b-0 lg:border-r border-[#EFE2E5] space-y-3 shadow-[inset_-12px_0_22px_-16px_rgba(92,62,68,0.18)]"
                  >
                    <div className="flex items-center justify-between border-b border-[#F3E6E9] pb-2">
                      <h2 className="font-handwriting text-2xl font-bold text-[#B76E79] flex items-center gap-1.5">
                        <Feather className="w-4 h-4" />
                        <span>Write in Geetha&apos;s Diary</span>
                      </h2>
                      <span className="text-[11px] font-medium text-[#B39A90]">
                        Blank Spread
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="guestbook-author"
                          className="text-xs font-semibold text-[#49372D]"
                        >
                          Your Name or Nickname
                        </label>
                        <span className="text-[11px] text-[#A68A78]">
                          {authorName.length}/{AUTHOR_NAME_MAX}
                        </span>
                      </div>
                      <input
                        id="guestbook-author"
                        data-testid="guestbook-author-input"
                        type="text"
                        value={authorName}
                        onChange={(e) => {
                          setAuthorName(e.target.value);
                          setStampedSuccess(false);
                        }}
                        maxLength={AUTHOR_NAME_MAX}
                        placeholder="e.g. Ananya, fellow builder..."
                        className="w-full rounded-xl bg-[#FFFCFA] border border-[#E8BFC5] px-3.5 py-1.5 text-sm text-[#49372D] placeholder:text-[#A68A78] focus:outline-none focus:border-[#B76E79]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="guestbook-message"
                          className="text-xs font-semibold text-[#49372D]"
                        >
                          Your Note for Geetha
                        </label>
                        <span className="text-[11px] text-[#A68A78]">
                          {message.length}/{MESSAGE_MAX}
                        </span>
                      </div>
                      <textarea
                        id="guestbook-message"
                        data-testid="guestbook-message-input"
                        rows={2}
                        value={message}
                        onChange={(e) => {
                          setMessage(e.target.value);
                          setStampedSuccess(false);
                        }}
                        maxLength={MESSAGE_MAX}
                        placeholder="Say hello, share a thought on a project, or leave a kind note..."
                        className="w-full rounded-xl bg-[#FFFCFA] border border-[#E8BFC5] px-3.5 py-1.5 text-sm text-[#49372D] placeholder:text-[#A68A78] focus:outline-none focus:border-[#B76E79] resize-y"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-[#49372D] mb-1.5">
                        Add a Scrapbook Sticker
                      </span>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Diary stickers">
                        {ALLOWED_STICKERS.map((s) => {
                          const active = sticker === s;
                          return (
                            <button
                              key={s}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSticker(s)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#F3DDE0] border-[#B76E79] text-[#49372D]'
                                  : 'bg-[#FFFCFA] border-[#E8DED2] text-[#795548] hover:border-[#E8BFC5]'
                              }`}
                            >
                              {s !== 'none' && <StickerIcon sticker={s} className="w-4 h-4" />}
                              <span>{STICKER_META[s].label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-[#49372D] mb-1.5">
                        Optional Doodle Sketch
                      </span>
                      <DoodleCanvas value={doodleDataUrl} onChange={setDoodleDataUrl} />
                    </div>

                    {submitError && (
                      <div
                        role="alert"
                        data-testid="guestbook-submit-error"
                        className="rounded-xl bg-[#F3DDE0] border border-[#B76E79]/50 px-3.5 py-2.5 text-xs font-medium text-[#49372D]"
                      >
                        {submitError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-[11px] text-[#795548]">
                        Notes &amp; doodles appear right away in the diary.
                      </p>
                      <button
                        type="submit"
                        data-testid="guestbook-submit-btn"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#344E41] text-[#FFFDF9] text-xs font-semibold hover:bg-[#B76E79] disabled:opacity-55 transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{submitting ? 'Stamping...' : 'Stamp & Save to Diary'}</span>
                      </button>
                    </div>
                  </form>

                  {/* RIGHT PAGE: Live Scrapbook Preview + Confirmation Stamp */}
                  <div className="relative pl-10 pr-5 lg:pl-11 lg:pr-9 py-5 sm:py-7 bg-white flex flex-col justify-between shadow-[inset_12px_0_22px_-16px_rgba(92,62,68,0.18)]">
                    <div className="space-y-4 flex-1 flex flex-col">
                      <div className="flex items-center justify-between border-b border-[#F3E6E9] pb-2">
                        <span className="font-handwriting text-2xl font-bold text-[#B76E79]">
                          Live Diary Preview
                        </span>
                        <span className="text-[11px] font-medium text-[#B39A90]">
                          How your page looks
                        </span>
                      </div>

                      <div className="pt-2 flex-1 flex flex-col">
                        <DiaryPageEntry
                          indexOnPage={0}
                          entry={{
                            id: 'preview',
                            authorName: authorName.trim() || 'Your Name Here',
                            message:
                              message.trim() ||
                              'Your handwritten note will appear right here inside the pink binder...',
                            doodleDataUrl,
                            sticker,
                            status: 'approved',
                            createdAtMs: Date.now(),
                            moderatedAtMs: null,
                          }}
                        />
                      </div>

                      <AnimatePresence>
                        {stampedSuccess && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.88, rotate: -3 }}
                            animate={{ opacity: 1, scale: 1, rotate: -1 }}
                            exit={{ opacity: 0 }}
                            data-testid="guestbook-stamp-confirmation"
                            className="rounded-2xl bg-[#D4E8D0]/65 border-2 border-[#344E41]/45 p-4 text-center space-y-2 shadow-sm"
                          >
                            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#B76E79] text-[#FFFDF9]">
                              <Heart className="w-5 h-5 fill-current" />
                            </div>
                            <p className="font-handwriting text-2xl font-bold text-[#344E41]">
                              Your little mark has been added to Geetha&apos;s diary!
                            </p>
                            <p className="text-xs text-[#49372D]">
                              Your note is now live in the diary—thank you for visiting!
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="pt-4 mt-6 border-t border-[#F3E6E9] flex items-center justify-between text-[11px] text-[#B39A90]">
                      <span>Swipe or click page sides anytime</span>
                      <button
                        type="button"
                        onClick={() => handleToggleMode('read')}
                        className="font-semibold text-[#B76E79] hover:text-[#344E41] cursor-pointer"
                      >
                        Read Diary Pages →
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>

        {/* Clean Book Footer (Touch/Click Page-Turn Hint & Owner Key) */}
        <div className="mt-4 flex items-center justify-between gap-3 px-1">
          <button
            type="button"
            onClick={onOpenModeration}
            aria-label="Manage Diary Notes"
            title={isOwner ? 'Owner: Manage & Delete Notes' : 'Owner Sign-In to Delete Notes'}
            data-testid="guestbook-owner-key"
            className={`inline-flex items-center gap-1.5 h-8 px-2 rounded-lg transition-colors cursor-pointer ${
              isOwner
                ? 'text-[#344E41] bg-[#D4E8D0]/60 hover:bg-[#D4E8D0]'
                : 'text-[#A68A78]/70 hover:text-[#B76E79] hover:bg-[#FFFDF9]/80'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            {isOwner && <span className="text-[11px] font-semibold">Manage</span>}
          </button>

          {mode === 'read' ? (
            <div className="flex flex-col items-center text-center">
              <span
                data-testid="guestbook-page-indicator"
                className="text-xs font-semibold text-[#795548] tabular-nums"
              >
                {currentSpread.rightPage
                  ? `Pages ${currentSpread.leftPage.pageNumber}–${currentSpread.rightPage.pageNumber} of ${totalPhysicalPages}`
                  : `Page ${currentSpread.leftPage.pageNumber} of ${totalPhysicalPages}`}
              </span>
              <span className="text-[11px] text-[#A68A78] mt-0.5">
                Tap left or right page, swipe, or hold edges to flip fast
              </span>
            </div>
          ) : (
            <div className="text-xs font-medium text-[#795548]">
              Drafting on blank diary spread
            </div>
          )}

          <div className="w-8" aria-hidden="true" />
        </div>
      </section>
    </main>
  );
};
