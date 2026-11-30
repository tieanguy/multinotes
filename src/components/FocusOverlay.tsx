import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { NOTE_LIMITS, NoteItem } from '../types/note';

interface FocusOverlayProps {
  note: NoteItem | null;
  onSaveAndClose: (id: string, title: string, content: string) => void;
}

export function FocusOverlay({ note, onSaveAndClose }: FocusOverlayProps) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const noteId = note?.id ?? null;

  useEffect(() => {
    if (note) {
      setTitle(note.title);
      setContent(note.content);
      document.body.style.overflow = 'hidden';
      const timer = setTimeout(() => bodyRef.current?.focus(), 60);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = '';
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId]);

  useEffect(() => {
    if (!note) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSaveAndClose(note.id, title, content);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [note, title, content, onSaveAndClose]);

  if (!note) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black min-h-[100dvh] overflow-y-auto flex flex-col items-center"
      role="dialog"
      aria-modal="true"
      aria-label={t.focusMode}
    >
      <div className="sticky top-0 w-full flex items-center justify-end px-4 sm:px-10 pt-[max(16px,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black via-black/90 to-transparent z-10">
        <button
          type="button"
          onClick={() => onSaveAndClose(note.id, title, content)}
          className="min-h-[44px] px-5 sm:px-6 py-2.5 rounded-full bg-white text-black text-sm font-semibold hover:bg-neutral-200 active:scale-95 transition-all cursor-pointer"
        >
          {t.saveAndExit}
        </button>
      </div>

      <div className="w-full max-w-[850px] px-4 sm:px-6 pt-2 pb-[max(40px,env(safe-area-inset-bottom))] flex flex-col items-center flex-1">
        <input
          type="text"
          value={title}
          maxLength={NOTE_LIMITS.TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.focusTitlePlaceholder}
          aria-label={t.focusTitlePlaceholder}
          className="font-display w-full text-start sm:text-center text-2xl sm:text-5xl font-semibold tracking-[-0.04em] text-white placeholder:text-white/15 bg-transparent border-none outline-none mb-6 sm:mb-10"
        />

        {(note.image || note.video) && (
          <div className="w-full flex flex-col gap-4 mb-6 sm:mb-10">
            {note.image && (
              <img
                src={note.image}
                alt={title || 'Note attachment'}
                referrerPolicy="no-referrer"
                className="w-full aspect-video object-contain rounded-2xl sm:rounded-3xl bg-[#0a0a0a]"
              />
            )}
            {note.video && (
              <iframe
                src={note.video}
                title={title || 'Embedded YouTube video'}
                allowFullScreen
                className="w-full aspect-video rounded-2xl sm:rounded-3xl border-none bg-[#0a0a0a]"
              />
            )}
          </div>
        )}

        <textarea
          ref={bodyRef}
          value={content}
          maxLength={NOTE_LIMITS.CONTENT_MAX}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t.focusBodyPlaceholder}
          aria-label={t.focusBodyPlaceholder}
          className="w-full flex-1 min-h-[55dvh] bg-transparent border-none outline-none resize-none text-base sm:text-xl leading-[1.75] sm:leading-[1.8] text-[#a1a1a6] placeholder:text-[#a1a1a6]/30"
        />
      </div>
    </div>
  );
}
