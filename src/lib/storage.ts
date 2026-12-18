import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_EMAIL,
  DEFAULT_CHAPTERS,
  sanitizeDestinationUrl,
  type AnalyticsEvent,
  type AnalyticsEventType,
  type Chapter,
  type DialPair,
  type UserProgress,
} from '../types/puzzle';

const LOCAL_PROGRESS_KEY = 'isfahan_seljuk_progress_v1';

export function isUserAdmin(user: User | null): boolean {
  if (!user || !user.emailVerified) return false;
  return user.email === ADMIN_EMAIL;
}

export async function checkAdminStatus(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function loadLocalProgress(): Record<string, UserProgress> {
  try {
    const raw = window.localStorage.getItem(LOCAL_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, UserProgress>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalProgress(map: Record<string, UserProgress>) {
  try {
    window.localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function clampInt(n: number, min: number, max: number): number {
  const num = Number.isFinite(n) ? Math.round(n) : min;
  return Math.max(min, Math.min(max, num));
}

function sanitizeCombo(combo: DialPair[]): [DialPair, DialPair, DialPair, DialPair] {
  const out: DialPair[] = [];
  for (let i = 0; i < 4; i++) {
    const pair = combo[i] || { outer: 0, inner: 0 };
    out.push({
      outer: clampInt(pair.outer, 0, 15),
      inner: clampInt(pair.inner, 0, 15),
    });
  }
  return out as [DialPair, DialPair, DialPair, DialPair];
}

export async function syncUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/profile/info`;
  const ref = doc(db, 'users', user.uid, 'profile', 'info');
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await setDoc(
        ref,
        {
          uid: user.uid,
          displayName: (user.displayName || 'Visitor').slice(0, 120),
          email: (user.email || '').slice(0, 200),
          photoURL: (user.photoURL || '').slice(0, 500),
          lastActiveAt: serverTimestamp(),
          createdAt: existingSnap.data().createdAt,
        },
        { merge: true },
      );
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Visitor').slice(0, 120),
        email: (user.email || '').slice(0, 200),
        photoURL: (user.photoURL || '').slice(0, 500),
        lastActiveAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchChapters(includeDrafts: boolean): Promise<Chapter[]> {
  const colPath = 'chapters';
  try {
    const colRef = collection(db, colPath);
    const q = includeDrafts
      ? query(colRef, orderBy('order', 'asc'), limit(100))
      : query(colRef, where('published', '==', true), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Chapter), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function seedStarterChapters(user: User): Promise<Chapter[]> {
  const colPath = 'chapters';
  try {
    const batch = writeBatch(db);
    for (const ch of DEFAULT_CHAPTERS) {
      const ref = doc(db, colPath, ch.id);
      batch.set(ref, {
        id: ch.id,
        order: ch.order,
        title: ch.title,
        subtitle: ch.subtitle,
        historicalNote: ch.historicalNote,
        hint: ch.hint,
        difficulty: ch.difficulty,
        metalFinish: ch.metalFinish,
        published: ch.published,
        destinationType: ch.destinationType,
        destinationUrl: ch.destinationUrl,
        destinationTitle: ch.destinationTitle,
        destinationCaption: ch.destinationCaption,
        targetCombo: sanitizeCombo(ch.targetCombo),
        initialCombo: sanitizeCombo(ch.initialCombo),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return DEFAULT_CHAPTERS;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

export async function saveChapter(chapter: Chapter, user: User, isNew: boolean): Promise<void> {
  const cleanId = chapter.id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64);
  if (!cleanId) throw new Error('Invalid chapter ID.');
  const path = `chapters/${cleanId}`;
  const ref = doc(db, 'chapters', cleanId);

  const safeUrl = sanitizeDestinationUrl(chapter.destinationUrl);
  const basePayload = {
    order: clampInt(chapter.order, 1, 100),
    title: chapter.title.trim().slice(0, 120) || 'Untitled Chapter',
    subtitle: chapter.subtitle.trim().slice(0, 220),
    historicalNote: chapter.historicalNote.trim().slice(0, 800),
    hint: chapter.hint.trim().slice(0, 300),
    difficulty: chapter.difficulty,
    metalFinish: chapter.metalFinish,
    published: Boolean(chapter.published),
    destinationType: chapter.destinationType,
    destinationUrl: safeUrl,
    destinationTitle: chapter.destinationTitle.trim().slice(0, 160),
    destinationCaption: chapter.destinationCaption.trim().slice(0, 600),
    targetCombo: sanitizeCombo(chapter.targetCombo),
    initialCombo: sanitizeCombo(chapter.initialCombo),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(ref, {
        id: cleanId,
        ...basePayload,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          id: cleanId,
          ...basePayload,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        const data = existing.data();
        await setDoc(ref, {
          id: cleanId,
          ...basePayload,
          createdBy: data.createdBy,
          createdAt: data.createdAt,
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeChapter(chapterId: string): Promise<void> {
  const path = `chapters/${chapterId}`;
  try {
    await deleteDoc(doc(db, 'chapters', chapterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserProgress(userId: string): Promise<Record<string, UserProgress>> {
  const path = `users/${userId}/progress`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    const result: Record<string, UserProgress> = {};
    snap.docs.forEach((d) => {
      result[d.id] = d.data() as UserProgress;
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordChapterProgress(
  user: User,
  chapterId: string,
  payload: {
    completed: boolean;
    moves: number;
    durationSec: number;
    hintsUsed: number;
    autoSolved: boolean;
  },
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/progress/${chapterId}`;
  const ref = doc(db, 'users', user.uid, 'progress', chapterId);
  try {
    const snap = await getDoc(ref);
    const moves = clampInt(payload.moves, 0, 1000000);
    const duration = Math.max(0, Math.min(864000, Number(payload.durationSec.toFixed(1))));
    const hints = clampInt(payload.hintsUsed, 0, 10000);

    if (!snap.exists()) {
      await setDoc(ref, {
        userId: user.uid,
        chapterId,
        status: payload.completed ? 'completed' : 'started',
        attempts: 1,
        bestMoves: payload.completed ? moves : 0,
        bestTimeSec: payload.completed ? duration : 0,
        hintsUsed: hints,
        autoSolved: payload.autoSolved,
        completedAt: payload.completed ? serverTimestamp() : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = snap.data() as UserProgress;
      const wasCompleted = prev.status === 'completed';
      const nowCompleted = wasCompleted || payload.completed;
      const bestMoves =
        payload.completed && (prev.bestMoves === 0 || moves < prev.bestMoves)
          ? moves
          : prev.bestMoves;
      const bestTimeSec =
        payload.completed && (prev.bestTimeSec === 0 || duration < prev.bestTimeSec)
          ? duration
          : prev.bestTimeSec;

      await setDoc(ref, {
        userId: prev.userId,
        chapterId: prev.chapterId,
        status: nowCompleted ? 'completed' : 'started',
        attempts: clampInt((prev.attempts || 1) + (payload.completed ? 0 : 1), 1, 100000),
        bestMoves,
        bestTimeSec,
        hintsUsed: clampInt(Math.max(prev.hintsUsed || 0, hints), 0, 10000),
        autoSolved: Boolean(prev.autoSolved || payload.autoSolved),
        completedAt: prev.completedAt ?? (payload.completed ? serverTimestamp() : null),
        createdAt: prev.createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordAnalyticsEvent(
  user: User,
  chapterId: string,
  eventType: AnalyticsEventType,
  stats: { moves: number; durationSec: number; hintsUsed: number; autoSolved: boolean },
): Promise<void> {
  if (!user.emailVerified) return;
  const eventId = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const path = `analytics_events/${eventId}`;
  try {
    await setDoc(doc(db, 'analytics_events', eventId), {
      userId: user.uid,
      chapterId,
      eventType,
      moves: clampInt(stats.moves, 0, 1000000),
      durationSec: Math.max(0, Math.min(864000, Number(stats.durationSec.toFixed(1)))),
      hintsUsed: clampInt(stats.hintsUsed, 0, 10000),
      autoSolved: Boolean(stats.autoSolved),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Only surface permission error cleanly
    console.warn('Analytics event skipped:', path, error);
  }
}

export async function fetchAnalyticsEvents(isAdminUser: boolean, uid?: string): Promise<AnalyticsEvent[]> {
  const path = 'analytics_events';
  try {
    const colRef = collection(db, path);
    const q = isAdminUser
      ? query(colRef, orderBy('createdAt', 'desc'), limit(250))
      : uid
        ? query(colRef, where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(100))
        : null;
    if (!q) return [];
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as AnalyticsEvent),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function timestampToDate(ts: unknown): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    try {
      return (ts as Timestamp).toDate();
    } catch {
      return null;
    }
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}
