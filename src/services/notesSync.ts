import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { NOTE_LIMITS, NoteItem } from '../types/note';
import { sanitizeNoteFile } from '../utils/media';

export function sanitizeNoteId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, NOTE_LIMITS.ID_MAX);
  return cleaned || `note_${Date.now()}`;
}

export function normalizeNoteForCloud(note: NoteItem, ownerId: string) {
  const id = sanitizeNoteId(note.id);
  const title = String(note.title || '').slice(0, NOTE_LIMITS.TITLE_MAX);
  const content = String(note.content || '').slice(0, NOTE_LIMITS.CONTENT_MAX);
  const image = String(note.image || '').slice(0, NOTE_LIMITS.IMAGE_MAX);
  const rawVideo = String(note.video || '').slice(0, NOTE_LIMITS.VIDEO_MAX);
  const video = NOTE_LIMITS.VIDEO_REGEX.test(rawVideo) ? rawVideo : '';
  const files = (note.files || [])
    .filter((f) => Boolean(f.data) || Boolean(f.url))
    .slice(0, NOTE_LIMITS.FILES_MAX_COUNT)
    .map((f) => {
      const sanitized = sanitizeNoteFile(f);
      if (sanitized.storagePath && !sanitized.storagePath.startsWith(`users/${ownerId}/notes/`)) {
        sanitized.storagePath = '';
      }
      return sanitized;
    });
  const order = typeof note.order === 'number' && Number.isFinite(note.order) ? note.order : 0;

  return {
    id,
    ownerId,
    title,
    content,
    image,
    video,
    files,
    order,
  };
}

export async function ensureUserProfile(user: User): Promise<boolean> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const profileFields = {
    email: String(user.email || '').slice(0, 320),
    displayName: String(user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120),
    photoURL: String(user.photoURL || '').slice(0, 1000),
  };

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        ...profileFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } else {
      await updateDoc(userRef, {
        ...profileFields,
        updatedAt: serverTimestamp(),
      });
      return false;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserNotes(
  uid: string,
  onData: (notes: NoteItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/notes`;
  const q = query(collection(db, 'users', uid, 'notes'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: NoteItem[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            title: String(d.title || ''),
            content: String(d.content || ''),
            image: String(d.image || ''),
            video: String(d.video || ''),
            files: Array.isArray(d.files)
              ? d.files.map((f) => ({
                  name: String(f?.name || 'file'),
                  type: String(f?.type || 'application/octet-stream'),
                  size: Number(f?.size) || 0,
                  data: String(f?.data || ''),
                  url: typeof f?.url === 'string' ? f.url : '',
                  storagePath: typeof f?.storagePath === 'string' ? f.storagePath : '',
                }))
              : [],
            order: typeof d.order === 'number' ? d.order : 0,
          };
        })
        .sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCloudNote(uid: string, note: NoteItem): Promise<void> {
  const normalized = normalizeNoteForCloud(note, uid);
  const path = `users/${uid}/notes/${normalized.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notes', normalized.id), {
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudNote(uid: string, note: NoteItem): Promise<void> {
  const normalized = normalizeNoteForCloud(note, uid);
  const path = `users/${uid}/notes/${normalized.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', normalized.id), {
      title: normalized.title,
      content: normalized.content,
      image: normalized.image,
      video: normalized.video,
      files: normalized.files,
      order: normalized.order,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudNote(uid: string, noteId: string): Promise<void> {
  const safeId = sanitizeNoteId(noteId);
  const path = `users/${uid}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchReorderCloudNotes(
  uid: string,
  orderedIds: { id: string; order: number }[]
): Promise<void> {
  if (orderedIds.length === 0) return;
  const path = `users/${uid}/notes`;
  try {
    const batch = writeBatch(db);
    for (const item of orderedIds) {
      const safeId = sanitizeNoteId(item.id);
      batch.update(doc(db, 'users', uid, 'notes', safeId), {
        order: item.order,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function batchCreateCloudNotes(uid: string, notes: NoteItem[]): Promise<void> {
  if (notes.length === 0) return;
  const path = `users/${uid}/notes`;
  try {
    const batch = writeBatch(db);
    notes.forEach((note, idx) => {
      const normalized = normalizeNoteForCloud(
        { ...note, order: typeof note.order === 'number' ? note.order : idx },
        uid
      );
      batch.set(doc(db, 'users', uid, 'notes', normalized.id), {
        ...normalized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
