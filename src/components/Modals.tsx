import { useEffect, useState } from 'react';
import { formatMessage, useLanguage } from '../i18n/LanguageContext';
import { parseYouTubeEmbedUrl } from '../utils/media';

interface YouTubeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (embedUrl: string) => void;
}

export function YouTubeModal({ isOpen, onClose, onSubmit }: YouTubeModalProps) {
  const { t } = useLanguage();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setUrl('');
      setError('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const embed = parseYouTubeEmbedUrl(url);
    if (!embed) {
      setError(t.youtubeInvalidUrl);
      return;
    }
    onSubmit(embed);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="yt-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#121212] border border-white/12 rounded-t-[28px] rounded-b-none sm:rounded-[24px] p-6 pb-[max(24px,env(safe-area-inset-bottom))] shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden" aria-hidden="true" />
        <h2 id="yt-modal-title" className="font-display text-lg font-semibold text-white mb-1.5">
          {t.youtubeModalTitle}
        </h2>
        <p className="text-xs text-[#a1a1a6] mb-4">{t.youtubeModalDesc}</p>
        <input
          type="text"
          autoFocus
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            if (error) setError('');
          }}
          placeholder="https://www.youtube.com/watch?v=..."
          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-base sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/30"
          dir="ltr"
        />
        {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
        <div className="flex items-center justify-end gap-2.5 mt-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[36px] px-4 py-2 rounded-full text-sm sm:text-xs font-medium text-[#a1a1a6] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            className="min-h-[44px] sm:min-h-[36px] px-5 py-2 rounded-full bg-white text-black text-sm sm:text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            {t.embedVideoBtn}
          </button>
        </div>
      </form>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  noteTitle: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  isOpen,
  noteTitle,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="del-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-[#121212] border border-white/12 rounded-t-[28px] rounded-b-none sm:rounded-[24px] p-6 pb-[max(24px,env(safe-area-inset-bottom))] shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden" aria-hidden="true" />
        <h2 id="del-modal-title" className="font-display text-lg font-semibold text-white mb-1.5">
          {t.deleteModalTitle}
        </h2>
        <p className="text-sm text-[#a1a1a6] leading-relaxed mb-6">
          {noteTitle.trim()
            ? formatMessage(t.deleteModalDescNamed, { title: noteTitle.trim() })
            : t.deleteModalDescUntitled}
        </p>
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[36px] px-4 py-2 rounded-full text-sm sm:text-xs font-medium text-[#a1a1a6] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="min-h-[44px] sm:min-h-[36px] px-5 py-2 rounded-full bg-red-500 text-white text-sm sm:text-xs font-semibold hover:bg-red-600 transition-colors cursor-pointer"
          >
            {t.deleteConfirmBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
