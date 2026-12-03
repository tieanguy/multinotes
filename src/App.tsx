import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AlertCircle, ExternalLink, Plus, X } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusOverlay } from './components/FocusOverlay';
import { Header } from './components/Header';
import { ConfirmDeleteModal, YouTubeModal } from './components/Modals';
import { NoteCard } from './components/NoteCard';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { useNotesWorkspace } from './hooks/useNotesWorkspace';
import { formatMessage, LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { NoteFilter, NoteItem } from './types/note';

function MultiNotesWorkspace() {
  const { t } = useLanguage();
  const {
    user,
    authReady,
    authLoading,
    authError,
    notesLoading,
    notes,
    syncState,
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
  } = useNotesWorkspace();

  if (fatalError) {
    throw fatalError;
  }

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<NoteFilter>('all');
  const [newlyCreatedId, setNewlyCreatedId] = useState<string | null>(null);
  const [youtubeTargetId, setYoutubeTargetId] = useState<string | null>(null);
  const [focusNoteId, setFocusNoteId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NoteItem | null>(null);

  const [dragSourceId, setDragSourceId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      all: notes.length,
      media: notes.filter((n) => Boolean(n.image || n.video)).length,
      files: notes.filter((n) => n.files && n.files.length > 0).length,
    };
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (filter === 'media' && !note.image && !note.video) return false;
      if (filter === 'files' && (!note.files || note.files.length === 0)) return false;
      if (!q) return true;
      const inTitle = note.title.toLowerCase().includes(q);
      const inBody = note.content.toLowerCase().includes(q);
      const inFiles = (note.files || []).some((f) => f.name.toLowerCase().includes(q));
      return inTitle || inBody || inFiles;
    });
  }, [notes, searchQuery, filter]);

  const focusNote = useMemo(
    () => notes.find((n) => n.id === focusNoteId) || null,
    [notes, focusNoteId]
  );

  const canReorderLinear = !searchQuery.trim() && filter === 'all';

  const handleCreateNote = useCallback(async () => {
    setFilter('all');
    setSearchQuery('');
    const newId = await createNote();
    setNewlyCreatedId(newId);
  }, [createNote]);

  const handleSaveAndCloseFocus = useCallback(
    (id: string, title: string, content: string) => {
      updateNote(id, { title, content });
      setFocusNoteId(null);
    },
    [updateNote]
  );

  const handleClearFocusTitle = useCallback(() => {
    setNewlyCreatedId(null);
  }, []);

  return (
    <div
      id="top"
      className="min-h-[100dvh] flex flex-col items-center px-3.5 sm:px-6 pt-[max(20px,env(safe-area-inset-top))] pb-28 sm:py-14"
    >
      <Header
        user={user}
        authReady={authReady}
        authLoading={authLoading}
        onSignIn={signInWithGoogle}
        onSignOut={signOutUser}
        onCreateNote={handleCreateNote}
      />

      {authError && !user && (
        <div
          role="alert"
          className="w-full max-w-[1120px] mb-5 sm:mb-6 px-4 sm:px-5 py-3.5 rounded-2xl bg-red-950/50 border border-red-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-red-100 leading-relaxed">
              <p>{authError.message}</p>
              <p className="font-mono text-[11px] text-red-300/80 mt-0.5">{authError.code}</p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 shrink-0">
            {authError.canTryRedirect && (
              <button
                type="button"
                onClick={signInWithRedirectFallback}
                className="min-h-[40px] px-4 py-1.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                {authError.redirectLabel}
              </button>
            )}
            {authError.canOpenNewTab && (
              <a
                href={typeof window !== 'undefined' ? window.location.href : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors whitespace-nowrap"
              >
                <span>{authError.openNewTabLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={dismissAuthError}
              aria-label={t.dismiss}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-red-200/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {pendingLocalImport.length > 0 && user && (
        <div className="w-full max-w-[1120px] mb-5 sm:mb-6 px-4 sm:px-5 py-3.5 rounded-2xl bg-white/[0.05] border border-white/[0.12] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-neutral-200">
            {formatMessage(t.localImportFound, { count: pendingLocalImport.length })}
          </p>
          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={dismissLocalImport}
              className="min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-medium text-[#a1a1a6] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              {t.dismiss}
            </button>
            <button
              type="button"
              onClick={importLocalNotesToCloud}
              className="min-h-[40px] px-4 py-1.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              {t.importToGoogle}
            </button>
          </div>
        </div>
      )}

      <WorkspaceToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filter={filter}
        onFilterChange={setFilter}
        counts={counts}
        syncState={syncState}
        isSignedIn={Boolean(user)}
        onSyncNow={syncNow}
      />

      <main className="w-full max-w-[1120px] flex-1" aria-label="Notes workspace">
        {notesLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-[260px] sm:h-[340px] rounded-[22px] sm:rounded-[28px] bg-[#121212]/60 border border-white/[0.06] animate-pulse p-5 sm:p-6"
              >
                <div className="h-6 w-2/3 rounded-lg bg-white/[0.06] mb-5" />
                <div className="h-3.5 w-full rounded bg-white/[0.04] mb-2.5" />
                <div className="h-3.5 w-5/6 rounded bg-white/[0.04] mb-2.5" />
                <div className="h-3.5 w-3/4 rounded bg-white/[0.04]" />
              </div>
            ))}
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="w-full py-16 sm:py-20 px-5 sm:px-6 rounded-[22px] sm:rounded-[28px] bg-[#121212]/50 border border-white/[0.07] text-center">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white mb-2">
              {notes.length === 0 ? t.emptyNotesTitle : t.emptySearchTitle}
            </h2>
            <p className="text-sm text-[#a1a1a6] mb-6 max-w-md mx-auto">
              {notes.length === 0 ? t.emptyNotesDesc : t.emptySearchDesc}
            </p>
            {notes.length === 0 ? (
              <button
                type="button"
                onClick={handleCreateNote}
                className="min-h-[44px] px-6 py-2.5 rounded-full bg-white text-black text-sm font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                {t.createFirstNote}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilter('all');
                }}
                className="min-h-[44px] px-5 py-2 rounded-full bg-white/[0.08] text-white text-sm font-medium hover:bg-white/[0.14] transition-colors cursor-pointer"
              >
                {t.resetFilters}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7">
            {filteredNotes.map((note, idx) => (
              <NoteCard
                key={note.id}
                note={note}
                isSignedIn={Boolean(user)}
                userId={user?.uid || null}
                shouldFocusTitle={newlyCreatedId === note.id}
                onFocusedTitle={handleClearFocusTitle}
                onChange={updateNote}
                onOpenYouTube={(id) => setYoutubeTargetId(id)}
                onOpenFocus={(id) => setFocusNoteId(id)}
                onRequestDelete={(target) => setDeleteTarget(target)}
                onShowToast={showToast}
                onDragStartNote={(id) => setDragSourceId(id)}
                onDragEndNote={() => {
                  setDragSourceId(null);
                  setDragOverId(null);
                }}
                onDragEnterNote={(id) => {
                  if (dragSourceId && id !== dragSourceId) setDragOverId(id);
                }}
                onDropOnNote={(targetId) => {
                  if (dragSourceId && dragSourceId !== targetId) {
                    reorderNotes(dragSourceId, targetId);
                  }
                  setDragSourceId(null);
                  setDragOverId(null);
                }}
                isDragging={dragSourceId === note.id}
                isDragOver={dragOverId === note.id}
                canMoveUp={canReorderLinear && idx > 0}
                canMoveDown={canReorderLinear && idx < filteredNotes.length - 1}
                onMoveUp={() => {
                  if (idx > 0) reorderNotes(note.id, filteredNotes[idx - 1].id);
                }}
                onMoveDown={() => {
                  if (idx < filteredNotes.length - 1) reorderNotes(note.id, filteredNotes[idx + 1].id);
                }}
              />
            ))}
          </div>
        )}
      </main>

      {/* Mobile thumb-zone primary CTA */}
      <button
        type="button"
        onClick={handleCreateNote}
        className="sm:hidden fixed bottom-[max(16px,env(safe-area-inset-bottom))] end-4 z-40 inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full bg-white text-black text-sm font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.75)] active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
        <span>{t.newNote}</span>
      </button>

      <YouTubeModal
        isOpen={Boolean(youtubeTargetId)}
        onClose={() => setYoutubeTargetId(null)}
        onSubmit={(embedUrl) => {
          if (youtubeTargetId) {
            updateNote(youtubeTargetId, { video: embedUrl }, true);
          }
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        noteTitle={deleteTarget?.title || ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteNote(deleteTarget.id);
          }
        }}
      />

      <FocusOverlay note={focusNote} onSaveAndClose={handleSaveAndCloseFocus} />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 sm:px-5 py-2.5 rounded-2xl border backdrop-blur-xl text-xs font-medium shadow-2xl max-w-[92vw] text-center whitespace-normal leading-snug ${
            toastMessage.tone === 'error'
              ? 'bg-red-950/90 border-red-500/30 text-red-200'
              : 'bg-[#161618]/95 border-white/15 text-neutral-100'
          }`}
        >
          {toastMessage.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <ErrorBoundary>
        <MultiNotesWorkspace />
      </ErrorBoundary>
      <Analytics />
      <SpeedInsights />
    </LanguageProvider>
  );
}
