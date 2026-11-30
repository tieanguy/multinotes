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
import { getSyncStatusLabels } from '../i18n/syncStatus';
import { TRANSLATIONS } from '../i18n/translations';
import { deleteNoteFileFromStorage } from '../services/fileStorage';
import { deleteLocalBlob } from '../services/localFileStore';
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
const AUTO_SYNC_INTERVAL_MS = 60_000;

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

  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyIdsRef = useRef<Set<string>>(new Set());
  const localRevisionRef = useRef<Map<string, number>>(new Map());
  const notesRef = useRef<NoteItem[]>(notes);
  notesRef.current = notes;
  const userRef = useRef<User | null>(user);
  userRef.current = user;

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToastMessage({ text, tone });
  }, []);

  const clearAutoSyncTimer = useCallback(() => {
    if (autoSyncTimerRef.current !== null) {
      clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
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

  const flushPendingNotes = useCallback(
    async (showSyncedToast = false) => {
      const currentUser = userRef.current;
      if (!currentUser || dirtyIdsRef.current.size === 0) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncState('offline');
        return;
      }

      clearAutoSyncTimer();

      const dirtyIds = Array.from(dirtyIdsRef.current);
      const notesById = new Map(notesRef.current.map((n) => [n.id, n]));
      const tasks: Array<{ note: NoteItem; revision: number }> = [];

      for (const id of dirtyIds) {
        const target = notesById.get(id);
        if (!target) {
          dirtyIdsRef.current.delete(id);
          continue;
        }
        if (estimateNotePayloadBytes(target) > NOTE_LIMITS.NOTE_CLOUD_PAYLOAD_MAX) {
          showToast(tRef.current.toastPayloadLimit, 'error');
          dirtyIdsRef.current.delete(id);
          continue;
        }
        tasks.push({
          note: target,
          revision: localRevisionRef.current.get(id) ?? 0,
        });
      }

      if (tasks.length === 0) {
        setSyncState(navigator.onLine ? 'synced' : 'offline');
        return;
      }

      setSyncState('syncing');
      try {
        for (const { note, revision } of tasks) {
          await updateCloudNote(currentUser.uid, note);
          if ((localRevisionRef.current.get(note.id) ?? 0) === revision) {
            dirtyIdsRef.current.delete(note.id);
          }
        }

        if (!navigator.onLine) {
          setSyncState('offline');
        } else if (dirtyIdsRef.current.size > 0) {
          // More typing happened while syncing; schedule the next 1-minute cycle
          setSyncState('pending');
          if (autoSyncTimerRef.current === null) {
            autoSyncTimerRef.current = setTimeout(() => {
              autoSyncTimerRef.current = null;
              void flushPendingNotes();
            }, AUTO_SYNC_INTERVAL_MS);
          }
        } else {
          setSyncState('synced');
          if (showSyncedToast) {
            showToast(getSyncStatusLabels(langRef.current).toastSyncedNow);
          }
        }
      } catch (err) {
        setSyncState('error');
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [clearAutoSyncTimer, showToast]
  );

  const scheduleAutoSync = useCallback(() => {
    if (autoSyncTimerRef.current !== null) return;
    autoSyncTimerRef.current = setTimeout(() => {
      autoSyncTimerRef.current = null;
      void flushPendingNotes();
    }, AUTO_SYNC_INTERVAL_MS);
  }, [flushPendingNotes]);

  const syncNow = useCallback(() => {
    void flushPendingNotes(true);
  }, [flushPendingNotes]);

  useEffect(() => {
    if (!authReady) return;

    clearAutoSyncTimer();
    dirtyIdsRef.current.clear();
    localRevisionRef.current.clear();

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
              const prevMap = new Map(prev.map((n) => [n.id, n]));
              const merged = cloudNotes.map((cn) => {
                const prevNote = prevMap.get(cn.id);
                if (dirty.has(cn.id) && prevNote) {
                  return prevNote;
                }
                const localOnlyFiles = (prevNote?.files || []).filter(
                  (f) => Boolean(f.localBlobId) && !f.data && !f.url
                );
                if (localOnlyFiles.length > 0) {
                  return {
                    ...cn,
                    files: [...cn.files, ...localOnlyFiles].slice(0, NOTE_LIMITS.FILES_MAX_COUNT),
                  };
                }
                return cn;
              });
              saveCloudCache(user.uid, merged);
              return merged;
            });

            setNotesLoading(false);
            if (!navigator.onLine) {
              setSyncState('offline');
            } else if (dirtyIdsRef.current.size > 0) {
              setSyncState('pending');
            } else {
              setSyncState('synced');
            }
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
      clearAutoSyncTimer();
      if (unsubNotes) unsubNotes();
    };
  }, [authReady, clearAutoSyncTimer, user]);

  // Flush pending edits when tab is hidden so recent typing isn't lost before the 1-minute tick
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && userRef.current && dirtyIdsRef.current.size > 0) {
        void flushPendingNotes();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [flushPendingNotes]);

  useEffect(() => {
    if (!isOnline) {
      setSyncState('offline');
    } else if (user) {
      if (dirtyIdsRef.current.size > 0) {
        void flushPendingNotes();
      } else {
        setSyncState((prev) => (prev === 'offline' ? 'synced' : prev));
      }
    } else {
      setSyncState('local');
    }
  }, [flushPendingNotes, isOnline, user]);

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
      if (userRef.current && dirtyIdsRef.current.size > 0 && navigator.onLine) {
        await flushPendingNotes();
      }
      clearAutoSyncTimer();
      await signOut(auth);
      showToast(tRef.current.toastSignedOut);
    } catch {
      showToast(tRef.current.toastSignOutError, 'error');
    } finally {
      setAuthLoading(false);
    }
  }, [clearAutoSyncTimer, flushPendingNotes, showToast]);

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
    notesRef.current = next;
    setNotes(next);

    if (!user) {
      saveLocalNotes(next);
      return newId;
    }

    saveCloudCache(user.uid, next);
    setSyncState('syncing');
    try {
      await createCloudNote(user.uid, newNote);
      setSyncState(
        !navigator.onLine ? 'offline' : dirtyIdsRef.current.size > 0 ? 'pending' : 'synced'
      );
    } catch (err) {
      setSyncState('error');
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
    return newId;
  }, [user]);

  const flushSingleNoteUpdate = useCallback(
    async (note: NoteItem, targetRevision: number) => {
      const currentUser = userRef.current;
      if (!currentUser) return;
      if (estimateNotePayloadBytes(note) > NOTE_LIMITS.NOTE_CLOUD_PAYLOAD_MAX) {
        showToast(tRef.current.toastPayloadLimit, 'error');
        dirtyIdsRef.current.delete(note.id);
        return;
      }

      setSyncState('syncing');
      try {
        await updateCloudNote(currentUser.uid, note);
        if ((localRevisionRef.current.get(note.id) ?? 0) === targetRevision) {
          dirtyIdsRef.current.delete(note.id);
        }
        if (!navigator.onLine) {
          setSyncState('offline');
        } else if (dirtyIdsRef.current.size > 0) {
          setSyncState('pending');
          scheduleAutoSync();
        } else {
          clearAutoSyncTimer();
          setSyncState('synced');
        }
      } catch (err) {
        setSyncState('error');
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [clearAutoSyncTimer, scheduleAutoSync, showToast]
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

      notesRef.current = next;
      setNotes(next);

      if (!user) {
        saveLocalNotes(next);
        return;
      }

      saveCloudCache(user.uid, next);
      const nextRevision = (localRevisionRef.current.get(id) ?? 0) + 1;
      localRevisionRef.current.set(id, nextRevision);
      dirtyIdsRef.current.add(id);

      if (immediate) {
        void flushSingleNoteUpdate(updatedNote, nextRevision);
      } else {
        setSyncState(navigator.onLine ? 'pending' : 'offline');
        scheduleAutoSync();
      }
    },
    [flushSingleNoteUpdate, scheduleAutoSync, showToast, user]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const targetNote = notesRef.current.find((n) => n.id === id);
      if (targetNote?.files?.length) {
        for (const f of targetNote.files) {
          if (f.localBlobId) void deleteLocalBlob(f.localBlobId);
          if (f.storagePath) void deleteNoteFileFromStorage(f.storagePath);
        }
      }

      dirtyIdsRef.current.delete(id);
      localRevisionRef.current.delete(id);
      if (dirtyIdsRef.current.size === 0) {
        clearAutoSyncTimer();
      }

      const next = notesRef.current.filter((n) => n.id !== id);
      notesRef.current = next;
      setNotes(next);

      if (!user) {
        saveLocalNotes(next);
        return;
      }

      saveCloudCache(user.uid, next);
      setSyncState('syncing');
      try {
        await deleteCloudNote(user.uid, id);
        setSyncState(
          !navigator.onLine ? 'offline' : dirtyIdsRef.current.size > 0 ? 'pending' : 'synced'
        );
      } catch (err) {
        setSyncState('error');
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [clearAutoSyncTimer, user]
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
      notesRef.current = reindexed;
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
        setSyncState(
          !navigator.onLine ? 'offline' : dirtyIdsRef.current.size > 0 ? 'pending' : 'synced'
        );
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
      setSyncState(
        !navigator.onLine ? 'offline' : dirtyIdsRef.current.size > 0 ? 'pending' : 'synced'
      );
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
    syncNow,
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
