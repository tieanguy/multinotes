import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  auth,
  browserPopupRedirectResolver,
  googleProvider,
  testConnection,
} from '../firebase';
import { AuthErrorGuidance, buildAuthErrorGuidance } from '../i18n/authErrors';
import { formatMessage, useLanguage } from '../i18n/LanguageContext';
import { TRANSLATIONS } from '../i18n/translations';
import {
  batchCreateCloudNotes,
  batchReorderCloudNotes,
  createCloudNote,
  deleteCloudNote,
  ensureUserProfile,
  subscribeUserNotes,
  updateCloudNote,
} from '../services/notesSync';
import { buildDefaultNotes, NOTE_LIMITS, NoteItem, SyncState } from '../types/note';
import { estimateNotePayloadBytes } from '../utils/media';

const LOCAL_STORE_KEY = 'zen-notes-v6';
const CLOUD_CACHE_PREFIX = 'zen-notes-cache-';

function loadLocalNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((n, index) => ({
      id: String(n.id || `local_${index}`),
      title: String(n.title || ''),
      content: String(n.content || ''),
      image: String(n.image || ''),
      video: String(n.video || ''),
      files: Array.isArray(n.files) ? n.files : [],
      order: typeof n.order === 'number' ? n.order : index,
      isDefault: Boolean(n.isDefault),
    }));
  } catch {
    return [];
  }
}

function saveLocalNotes(notes: NoteItem[]) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(notes));
  } catch {
    // Browser storage quota exceeded in local-only mode
  }
}

function loadCloudCache(uid: string): NoteItem[] {
  try {
    const raw = localStorage.getItem(`${CLOUD_CACHE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCloudCache(uid: string, notes: NoteItem[]) {
  try {
    localStorage.setItem(`${CLOUD_CACHE_PREFIX}${uid}`, JSON.stringify(notes));
  } catch {
    // Ignore storage cache overflow
  }
}

function isUntouchedDefaultNote(note: NoteItem): boolean {
  const defaultIds = ['default-welcome', 'default-tips', 'default-workspace'];
  const idx = defaultIds.indexOf(note.id);
  if (idx === -1) return false;
  if (Boolean(note.image) || Boolean(note.video) || (note.files && note.files.length > 0)) {
    return false;
  }
  return Object.values(TRANSLATIONS).some(
    (dict) =>
      dict.defaultNotes[idx].title === note.title &&
      dict.defaultNotes[idx].content === note.content
  );
}

function isCustomLocalNote(note: NoteItem): boolean {
  if (!note.isDefault && !note.id.startsWith('default-') && !['d1', 'd2', 'd3'].includes(note.id)) {
    return true;
  }
  return !isUntouchedDefaultNote(note);
}

export function useNotesWorkspace() {
  const { lang, t } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;
  const tRef = useRef(t);
  tRef.current = t;

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorGuidance | null>(null);
  const [notesLoading, setNotesLoading] = useState(true);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toastMessage, setToastMessage] = useState<{ text: string; tone: 'info' | 'error' } | null>(
    null
  );
  const [pendingLocalImport, setPendingLocalImport] = useState<NoteItem[]>([]);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const debounceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const dirtyIdsRef = useRef<Set<string>>(new Set());
  const notesRef = useRef<NoteItem[]>(notes);
  notesRef.current = notes;

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToastMessage({ text, tone });
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    testConnection();
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          setAuthError(null);
          showToast(tRef.current.toastSignedIn);
        }
      })
      .catch((err: unknown) => {
        const code =
          typeof err === 'object' && err && 'code' in err
            ? String((err as { code: string }).code)
            : '';
        const msg = err instanceof Error ? err.message : String(err);
        console.error('Google redirect sign-in error:', code, msg, err);
        setAuthError(
          buildAuthErrorGuidance(langRef.current, code, msg, tRef.current.toastSignInError)
        );
      });

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setAuthError(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [showToast]);

  // Refresh untouched default notes when language switches in local mode
  useEffect(() => {
    if (user || notesLoading) return;
    setNotes((prev) => {
      let changed = false;
      const localizedDefaults = buildDefaultNotes(t);
      const next = prev.map((n) => {
        if (n.isDefault && isUntouchedDefaultNote(n)) {
          const match = localizedDefaults.find((d) => d.id === n.id);
          if (match && (match.title !== n.title || match.content !== n.content)) {
            changed = true;
            return { ...n, title: match.title, content: match.content };
          }
        }
        return n;
      });
      if (changed) {
        saveLocalNotes(next);
        return next;
      }
      return prev;
    });
  }, [t, user, notesLoading]);

  useEffect(() => {
    if (!authReady) return;

    debounceTimersRef.current.forEach((timer) => clearTimeout(timer));
    debounceTimersRef.current.clear();
    dirtyIdsRef.current.clear();

    if (!user) {
      const local = loadLocalNotes();
      if (local.length > 0) {
        setNotes(local);
      } else {
        const defaults = buildDefaultNotes(tRef.current);
        setNotes(defaults);
        saveLocalNotes(defaults);
      }
      setPendingLocalImport([]);
      setSyncState(isOnline ? 'local' : 'offline');
      setNotesLoading(false);
      return;
    }

    setNotesLoading(true);
    setSyncState(isOnline ? 'syncing' : 'offline');

    const cached = loadCloudCache(user.uid);
    if (cached.length > 0) {
      setNotes(cached);
    }

    let active = true;
    let unsubNotes: (() => void) | undefined;
    let initialSnapshotHandled = false;

    const initCloud = async () => {
      try {
        await ensureUserProfile(user);
        if (!active) return;

        unsubNotes = subscribeUserNotes(
          user.uid,
          async (cloudNotes) => {
            if (!active) return;

            if (!initialSnapshotHandled) {
              initialSnapshotHandled = true;
              const localNotes = loadLocalNotes();
              const customLocal = localNotes.filter(isCustomLocalNote);

              if (cloudNotes.length === 0) {
                const seedSource =
                  customLocal.length > 0 ? customLocal : buildDefaultNotes(tRef.current);
                const seeded = seedSource.map((n, idx) => ({
                  ...n,
                  id: n.id.startsWith('default-') ? n.id : `note_${Date.now()}_${idx}`,
                  order: idx,
                }));
                await batchCreateCloudNotes(user.uid, seeded);
                setNotes(seeded);
                saveCloudCache(user.uid, seeded);
                setNotesLoading(false);
                setSyncState(navigator.onLine ? 'synced' : 'offline');
                return;
              } else if (customLocal.length > 0) {
                setPendingLocalImport(customLocal);
              }
            }

            setNotes((prev) => {
              const dirty = dirtyIdsRef.current;
              if (dirty.size === 0) {
                saveCloudCache(user.uid, cloudNotes);
                return cloudNotes;
              }
              const prevMap = new Map(prev.map((n) => [n.id, n]));
              const merged = cloudNotes.map((cn) =>
                dirty.has(cn.id) && prevMap.has(cn.id) ? prevMap.get(cn.id)! : cn
              );
              saveCloudCache(user.uid, merged);
              return merged;
            });

            setNotesLoading(false);
            setSyncState(navigator.onLine ? 'synced' : 'offline');
          },
          (err) => {
            if (!active) return;
            setSyncState('error');
            setNotesLoading(false);
            setFatalError(err);
          }
        );
      } catch (err) {
        if (!active) return;
        setSyncState('error');
        setNotesLoading(false);
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    };

    initCloud();

    return () => {
      active = false;
      if (unsubNotes) unsubNotes();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!isOnline) {
      setSyncState('offline');
    } else if (user) {
      setSyncState((prev) => (prev === 'offline' ? 'synced' : prev));
    } else {
      setSyncState('local');
    }
  }, [isOnline, user]);

  const signInWithGoogle = useCallback(async () => {
    // Initiate popup synchronously on click before React state updates so browsers preserve user gesture
    const popupPromise = signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    setAuthError(null);
    setAuthLoading(true);
    try {
      await popupPromise;
      showToast(tRef.current.toastSignedIn);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
      const rawMessage = err instanceof Error ? err.message : String(err);
      console.error('Google sign-in error:', code, rawMessage, err);

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast(tRef.current.toastSignInCancelled, 'info');
      } else {
        const guidance = buildAuthErrorGuidance(
          langRef.current,
          code,
          rawMessage,
          tRef.current.toastSignInError
        );
        setAuthError(guidance);
        showToast(guidance.message, 'error');
      }
    } finally {
      setAuthLoading(false);
    }
  }, [showToast]);

  const signInWithRedirectFallback = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
      const rawMessage = err instanceof Error ? err.message : String(err);
      console.error('Google redirect fallback error:', code, rawMessage, err);
      const guidance = buildAuthErrorGuidance(
        langRef.current,
        code,
        rawMessage,
        tRef.current.toastSignInError
      );
      setAuthError(guidance);
      showToast(guidance.message, 'error');
      setAuthLoading(false);
    }
  }, [showToast]);

  const dismissAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOut(auth);
      showToast(tRef.current.toastSignedOut);
    } catch {
      showToast(tRef.current.toastSignOutError, 'error');
    } finally {
      setAuthLoading(false);
    }
  }, [showToast]);

  const createNote = useCallback(async (): Promise<string> => {
    const current = notesRef.current;
    const minOrder = current.reduce((min, n) => Math.min(min, n.order ?? 0), 0);
    const newId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newNote: NoteItem = {
      id: newId,
      title: '',
      content: '',
      image: '',
      video: '',
      files: [],
      order: minOrder - 1,
    };

    const next = [newNote, ...current];
    setNotes(next);

    if (!user) {
      saveLocalNotes(next);
      return newId;
    }

    setSyncState('syncing');
    try {
      await createCloudNote(user.uid, newNote);
      setSyncState(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      setSyncState('error');
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
    return newId;
  }, [user]);

  const flushNoteUpdate = useCallback(
    async (note: NoteItem) => {
      if (!user) return;
      if (estimateNotePayloadBytes(note) > NOTE_LIMITS.NOTE_CLOUD_PAYLOAD_MAX) {
        showToast(tRef.current.toastPayloadLimit, 'error');
        dirtyIdsRef.current.delete(note.id);
        return;
      }

      setSyncState('syncing');
      try {
        await updateCloudNote(user.uid, note);
        dirtyIdsRef.current.delete(note.id);
        setSyncState(navigator.onLine ? 'synced' : 'offline');
      } catch (err) {
        dirtyIdsRef.current.delete(note.id);
        setSyncState('error');
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [showToast, user]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<NoteItem>, immediate = false) => {
      let updatedNote: NoteItem | null = null;
      const next = notesRef.current.map((n) => {
        if (n.id !== id) return n;
        const editedTitleOrBody = patch.title !== undefined || patch.content !== undefined;
        updatedNote = {
          ...n,
          ...patch,
          isDefault: editedTitleOrBody ? false : n.isDefault,
          title: (patch.title !== undefined ? patch.title : n.title).slice(0, NOTE_LIMITS.TITLE_MAX),
          content: (patch.content !== undefined ? patch.content : n.content).slice(
            0,
            NOTE_LIMITS.CONTENT_MAX
          ),
        };
        return updatedNote;
      });

      if (!updatedNote) return;

      if (user && estimateNotePayloadBytes(updatedNote) > NOTE_LIMITS.NOTE_CLOUD_PAYLOAD_MAX) {
        showToast(tRef.current.toastAttachmentLimit, 'error');
        return;
      }

      setNotes(next);

      if (!user) {
        saveLocalNotes(next);
        return;
      }

      saveCloudCache(user.uid, next);
      dirtyIdsRef.current.add(id);

      const existingTimer = debounceTimersRef.current.get(id);
      if (existingTimer) clearTimeout(existingTimer);

      if (immediate) {
        debounceTimersRef.current.delete(id);
        flushNoteUpdate(updatedNote);
      } else {
        setSyncState('syncing');
        const target = updatedNote;
        const timer = setTimeout(() => {
          debounceTimersRef.current.delete(id);
          flushNoteUpdate(target);
        }, 480);
        debounceTimersRef.current.set(id, timer);
      }
    },
    [flushNoteUpdate, showToast, user]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const existingTimer = debounceTimersRef.current.get(id);
      if (existingTimer) {
        clearTimeout(existingTimer);
        debounceTimersRef.current.delete(id);
      }
      dirtyIdsRef.current.delete(id);

      const next = notesRef.current.filter((n) => n.id !== id);
      setNotes(next);

      if (!user) {
        saveLocalNotes(next);
        return;
      }

      saveCloudCache(user.uid, next);
      setSyncState('syncing');
      try {
        await deleteCloudNote(user.uid, id);
        setSyncState(navigator.onLine ? 'synced' : 'offline');
      } catch (err) {
        setSyncState('error');
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [user]
  );

  const reorderNotes = useCallback(
    async (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      const current = [...notesRef.current];
      const srcIdx = current.findIndex((n) => n.id === sourceId);
      const tgtIdx = current.findIndex((n) => n.id === targetId);
      if (srcIdx === -1 || tgtIdx === -1) return;

      const [moved] = current.splice(srcIdx, 1);
      current.splice(tgtIdx, 0, moved);

      const reindexed = current.map((n, index) => ({ ...n, order: index }));
      setNotes(reindexed);

      if (!user) {
        saveLocalNotes(reindexed);
        return;
      }

      saveCloudCache(user.uid, reindexed);
      setSyncState('syncing');
      try {
        await batchReorderCloudNotes(
          user.uid,
          reindexed.map((n) => ({ id: n.id, order: n.order }))
        );
        setSyncState(navigator.onLine ? 'synced' : 'offline');
      } catch (err) {
        setSyncState('error');
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [user]
  );

  const importLocalNotesToCloud = useCallback(async () => {
    if (!user || pendingLocalImport.length === 0) return;
    setSyncState('syncing');
    try {
      const baseOrder = notesRef.current.reduce((max, n) => Math.max(max, n.order ?? 0), 0) + 1;
      const toCreate = pendingLocalImport
        .filter((n) => estimateNotePayloadBytes(n) <= NOTE_LIMITS.NOTE_CLOUD_PAYLOAD_MAX)
        .map((n, idx) => ({
          ...n,
          id: `imported_${Date.now()}_${idx}`,
          order: baseOrder + idx,
        }));

      await batchCreateCloudNotes(user.uid, toCreate);
      localStorage.removeItem(LOCAL_STORE_KEY);
      setPendingLocalImport([]);
      setSyncState(navigator.onLine ? 'synced' : 'offline');
      showToast(formatMessage(tRef.current.toastImportedCount, { count: toCreate.length }));
    } catch (err) {
      setSyncState('error');
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  }, [pendingLocalImport, showToast, user]);

  const dismissLocalImport = useCallback(() => {
    localStorage.removeItem(LOCAL_STORE_KEY);
    setPendingLocalImport([]);
  }, []);

  return {
    user,
    authReady,
    authLoading,
    authError,
    notesLoading,
    notes,
    syncState,
    isOnline,
    toastMessage,
    pendingLocalImport,
    fatalError,
    showToast,
    signInWithGoogle,
    signInWithRedirectFallback,
    dismissAuthError,
    signOutUser,
    createNote,
    updateNote,
    deleteNote,
    reorderNotes,
    importLocalNotesToCloud,
    dismissLocalImport,
  };
}
