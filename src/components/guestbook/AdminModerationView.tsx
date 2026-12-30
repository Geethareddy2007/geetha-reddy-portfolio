import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  auth,
  GUESTBOOK_ADMIN_EMAIL,
  isVerifiedAdminUser,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../../lib/firebase';
import {
  deleteGuestbookEntry,
  fetchAllEntriesForModeration,
} from '../../services/guestbookService';
import { formatDiaryDate, type GuestbookEntryRecord } from '../../utils/guestbookLogic';
import { StickerIcon } from './DiaryStickers';

interface AdminModerationViewProps {
  onBackToDiary: () => void;
  onBackToRoom: () => void;
}

export const AdminModerationView: React.FC<AdminModerationViewProps> = ({
  onBackToDiary,
  onBackToRoom,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [entries, setEntries] = useState<GuestbookEntryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isAdmin = isVerifiedAdminUser(user);

  const loadEntries = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchAllEntriesForModeration();
      setEntries(list);
    } catch {
      setErrorMsg('Could not load diary notes right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadEntries();
    } else {
      setEntries([]);
    }
  }, [authReady, isAdmin]);

  const handleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Sign-in was cancelled.'
          : 'Google sign-in failed. Please allow popups and try again.'
      );
    }
  };

  const handleDelete = async (entryId: string) => {
    setBusyId(entryId);
    setErrorMsg(null);
    try {
      await deleteGuestbookEntry(entryId);
      setEntries((prev) => prev.filter((item) => item.id !== entryId));
    } catch {
      setErrorMsg('Failed to delete entry. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main
      className="min-h-[100dvh] w-full bg-gradient-to-br from-[#F7EFE5] via-[#F3DDE0]/45 to-[#E8DED2] px-4 py-6 sm:px-8"
      data-testid="guestbook-admin-view"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToDiary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9] border border-[#E8DED2] text-xs font-semibold text-[#49372D] hover:border-[#B76E79] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Diary</span>
            </button>
            <button
              type="button"
              onClick={onBackToRoom}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9]/80 border border-[#E8DED2] text-xs font-medium text-[#795548] hover:text-[#49372D] transition-colors cursor-pointer"
            >
              <span>Back to Room</span>
            </button>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9] border border-[#E8DED2] text-xs font-semibold text-[#795548] hover:text-[#B76E79] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        <section className="rounded-3xl bg-[#FFFDF9] border border-[#E8BFC5] shadow-[0_24px_60px_-20px_rgba(73,55,45,0.22)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3DDE0] pb-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B76E79]">
                Private Diary Desk
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#49372D]">
                Manage Diary Notes
              </h1>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => void loadEntries()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F7EFE5] border border-[#E8DED2] text-xs font-semibold text-[#49372D] hover:bg-[#F3DDE0] transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
          </div>

          {!authReady ? (
            <div className="py-12 text-center text-sm text-[#795548]">
              Checking owner session...
            </div>
          ) : !user ? (
            <div className="py-10 max-w-md mx-auto text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#F3DDE0] text-[#B76E79] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-[#49372D]">Owner Sign-In Required</h2>
              <p className="text-sm text-[#795548]">
                All visitor notes appear directly in the diary. Sign in with Geetha&apos;s verified Google account ({GUESTBOOK_ADMIN_EMAIL}) to delete any note.
              </p>
              {errorMsg && (
                <p className="text-xs font-medium text-[#B76E79] bg-[#F3DDE0]/60 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}
              <button
                type="button"
                data-testid="guestbook-admin-signin"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#344E41] text-[#FFFDF9] text-sm font-semibold hover:bg-[#B76E79] transition-colors cursor-pointer"
              >
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : !isAdmin ? (
            <div
              className="py-10 max-w-md mx-auto text-center space-y-4"
              data-testid="guestbook-admin-unauthorized"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#F3DDE0] text-[#B76E79] flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-[#49372D]">Unauthorized Account</h2>
              <p className="text-sm text-[#795548]">
                Signed in as <span className="font-semibold">{user.email}</span>. Deleting diary notes is restricted to {GUESTBOOK_ADMIN_EMAIL}.
              </p>
              <button
                type="button"
                onClick={() => void signOutAdmin()}
                className="px-5 py-2.5 rounded-xl bg-[#B76E79] text-[#FFFDF9] text-sm font-semibold hover:bg-[#49372D] transition-colors cursor-pointer"
              >
                Switch Account
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#795548]">
                <span>All Diary Notes ({entries.length})</span>
                <span>Click Delete on any note to remove it permanently</span>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-[#F3DDE0] border border-[#B76E79]/40 px-4 py-3 text-xs font-medium text-[#49372D]">
                  {errorMsg}
                </div>
              )}

              {loading && entries.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#795548]">
                  Loading entries...
                </div>
              ) : entries.length === 0 ? (
                <div className="py-12 text-center rounded-2xl bg-[#F7EFE5]/60 border border-dashed border-[#E8DED2]">
                  <p className="text-sm font-medium text-[#795548]">
                    No diary notes yet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {entries.map((entry) => {
                    const isBusy = busyId === entry.id;
                    return (
                      <article
                        key={entry.id}
                        data-testid="guestbook-admin-card"
                        className="rounded-2xl border border-[#E8BFC5] bg-[#FFFDF9] p-4 flex flex-col justify-between gap-3 shadow-xs"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-handwriting text-2xl font-bold text-[#49372D] leading-tight">
                                {entry.authorName}
                              </h3>
                              <p className="text-[11px] text-[#A68A78]">
                                {formatDiaryDate(entry.createdAtMs)}
                              </p>
                            </div>
                            {entry.sticker !== 'none' && (
                              <StickerIcon sticker={entry.sticker} className="w-6 h-6 shrink-0" />
                            )}
                          </div>

                          <p className="text-sm text-[#49372D] whitespace-pre-wrap break-words bg-[#F7EFE5]/60 rounded-xl p-3 border border-[#E8DED2]/80">
                            {entry.message}
                          </p>

                          {entry.doodleDataUrl && (
                            <div className="rounded-xl border border-[#E8BFC5] bg-[#FFFDF9] p-1.5">
                              <img
                                src={entry.doodleDataUrl}
                                alt={`Doodle by ${entry.authorName}`}
                                className="w-full h-28 object-contain rounded-lg"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F3DDE0]">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(entry.id)}
                            aria-label={`Delete entry by ${entry.authorName}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DED2] text-[#795548] text-xs font-semibold hover:text-[#FFFDF9] hover:bg-[#B76E79] hover:border-[#B76E79] disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Deleting...' : 'Delete'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
