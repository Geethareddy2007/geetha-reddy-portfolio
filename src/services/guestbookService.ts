import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  db,
  GUESTBOOK_COLLECTION,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  generateGuestbookEntryId,
  sortEntriesNewestFirst,
  validateGuestbookSubmission,
  type GuestbookEntryRecord,
  type GuestbookStatus,
  type GuestbookSticker,
  type GuestbookSubmissionInput,
} from '../utils/guestbookLogic';

function toTimestampMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function mapDocToEntry(id: string, data: Record<string, unknown>): GuestbookEntryRecord {
  return {
    id,
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Guest',
    message: typeof data.message === 'string' ? data.message : '',
    doodleDataUrl: typeof data.doodleDataUrl === 'string' ? data.doodleDataUrl : '',
    sticker: (typeof data.sticker === 'string' ? data.sticker : 'none') as GuestbookSticker,
    status: (typeof data.status === 'string' ? data.status : 'approved') as GuestbookStatus,
    createdAtMs: toTimestampMs(data.createdAt),
    moderatedAtMs: data.moderatedAt ? toTimestampMs(data.moderatedAt) : null,
  };
}

/**
 * Loads all visible guestbook entries directly without requiring pre-approval.
 */
export async function fetchApprovedGuestbookEntries(): Promise<GuestbookEntryRecord[]> {
  if (!db) {
    throw new Error('Guestbook database is not configured yet.');
  }
  const path = GUESTBOOK_COLLECTION;
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['approved', 'pending']),
      limit(100)
    );
    const snap = await getDocs(q);
    const entries = snap.docs.map((d) => mapDocToEntry(d.id, d.data()));
    return sortEntriesNewestFirst(entries);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Submits a new guestbook entry directly as `approved` so it appears immediately.
 */
export async function submitGuestbookEntry(
  input: GuestbookSubmissionInput
): Promise<{ id: string; entry: GuestbookEntryRecord }> {
  if (!db) {
    throw new Error('Guestbook database is not configured yet.');
  }
  const check = validateGuestbookSubmission(input);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const nowMs = Date.now();
  const entryId = generateGuestbookEntryId(nowMs);
  const path = `${GUESTBOOK_COLLECTION}/${entryId}`;
  try {
    await setDoc(doc(db, GUESTBOOK_COLLECTION, entryId), {
      authorName: check.sanitized.authorName,
      message: check.sanitized.message,
      doodleDataUrl: check.sanitized.doodleDataUrl,
      sticker: check.sanitized.sticker,
      status: 'approved',
      createdAt: serverTimestamp(),
    });
    return {
      id: entryId,
      entry: {
        id: entryId,
        authorName: check.sanitized.authorName,
        message: check.sanitized.message,
        doodleDataUrl: check.sanitized.doodleDataUrl,
        sticker: check.sanitized.sticker,
        status: 'approved',
        createdAtMs: nowMs,
        moderatedAtMs: null,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Owner-only: loads all diary entries for management and deletion.
 */
export async function fetchAllEntriesForModeration(): Promise<GuestbookEntryRecord[]> {
  if (!db) {
    throw new Error('Guestbook database is not configured yet.');
  }
  const path = GUESTBOOK_COLLECTION;
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const entries = snap.docs.map((d) => mapDocToEntry(d.id, d.data()));
    return sortEntriesNewestFirst(entries);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Owner-only: permanently removes any guestbook entry.
 */
export async function deleteGuestbookEntry(entryId: string): Promise<void> {
  if (!db) {
    throw new Error('Guestbook database is not configured yet.');
  }
  const path = `${GUESTBOOK_COLLECTION}/${entryId}`;
  try {
    await deleteDoc(doc(db, GUESTBOOK_COLLECTION, entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
