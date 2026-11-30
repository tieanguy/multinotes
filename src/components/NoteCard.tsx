import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Image as ImageIcon,
  Paperclip,
  Pencil,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getFileUploadLabels } from '../i18n/fileUpload';
import { formatMessage, useLanguage } from '../i18n/LanguageContext';
import { deleteNoteFileFromStorage, startCloudFileUpload } from '../services/fileStorage';
import { deleteLocalBlob, getLocalBlob, saveLocalBlob } from '../services/localFileStore';
import { NOTE_LIMITS, NoteFile, NoteItem } from '../types/note';
import {
  compressImageToDataUrl,
  estimateNotePayloadBytes,
  formatBytes,
  readFileAsDataUrl,
  sanitizeNoteFile,
} from '../utils/media';

interface NoteCardProps {
  note: NoteItem;
  isSignedIn: boolean;
  userId?: string | null;
  shouldFocusTitle?: boolean;
  onFocusedTitle?: () => void;
  onChange: (id: string, patch: Partial<NoteItem>, immediate?: boolean) => void;
  onOpenYouTube: (id: string) => void;
  onOpenFocus: (id: string) => void;
  onRequestDelete: (note: NoteItem) => void;
  onShowToast: (text: string, tone?: 'info' | 'error') => void;
  onDragStartNote: (id: string) => void;
  onDragEndNote: () => void;
  onDropOnNote: (targetId: string) => void;
  isDragging: boolean;
  isDragOver: boolean;
  onDragEnterNote: (id: string) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export function NoteCard({
  note,
  isSignedIn,
  userId,
  shouldFocusTitle,
  onFocusedTitle,
  onChange,
  onOpenYouTube,
  onOpenFocus,
  onRequestDelete,
  onShowToast,
  onDragStartNote,
  onDragEndNote,
  onDropOnNote,
  isDragging,
  isDragOver,
  onDragEnterNote,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: NoteCardProps) {
  const { lang, t } = useLanguage();
  const uploadLabels = getFileUploadLabels(lang);
  const [draggableEnabled, setDraggableEnabled] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ name: string; percent: number } | null>(
    null
  );
  const activeUploadCancelRef = useRef<(() => void) | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setImgBroken(false);
  }, [note.image]);

  useEffect(() => {
    if (shouldFocusTitle && titleRef.current) {
      titleRef.current.focus();
      onFocusedTitle?.();
    }
  }, [shouldFocusTitle, onFocusedTitle]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const compressed = await compressImageToDataUrl(file);
      if (compressed.length > NOTE_LIMITS.IMAGE_MAX) {
        onShowToast(t.toastImageTooLarge, 'error');
        return;
      }
      onChange(note.id, { image: compressed }, true);
    } catch {
      onShowToast(t.toastImageReadError, 'error');
    }
  };

  const handleFilesSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    let currentFiles = [...(note.files || [])];
    if (currentFiles.length + selected.length > NOTE_LIMITS.FILES_MAX_COUNT) {
      onShowToast(formatMessage(t.toastMaxFiles, { max: NOTE_LIMITS.FILES_MAX_COUNT }), 'error');
      return;
    }

    for (const file of selected) {
      if (file.size > NOTE_LIMITS.FILE_SIZE_MAX) {
        onShowToast(formatMessage(uploadLabels.fileOver999MB, { name: file.name }), 'error');
        continue;
      }

      const safeName = file.name.slice(0, NOTE_LIMITS.FILE_NAME_MAX);
      const safeType = (file.type || 'application/octet-stream').slice(0, NOTE_LIMITS.FILE_TYPE_MAX);

      // Local-only mode: save binary File directly into IndexedDB (supports up to 999 MB without Base64 RAM bloat)
      if (!isSignedIn || !userId) {
        try {
          const blobId = `blob_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          await saveLocalBlob(blobId, file);
          currentFiles = [
            ...currentFiles,
            {
              name: safeName,
              type: safeType,
              size: file.size,
              data: '',
              url: '',
              storagePath: '',
              localBlobId: blobId,
            },
          ];
          onChange(note.id, { files: currentFiles }, true);
        } catch {
          onShowToast(formatMessage(t.toastFileReadError, { name: file.name }), 'error');
        }
        continue;
      }

      // Signed-in mode: small files <= 400 KB can be stored inline in Firestore if payload budget allows
      const estimatedInlineBytes = Math.ceil(file.size * 1.4) + 128;
      const canStoreInline =
        file.size <= NOTE_LIMITS.INLINE_FILE_SIZE_MAX &&
        estimateNotePayloadBytes({ ...note, files: currentFiles }) + estimatedInlineBytes <=
          NOTE_LIMITS.NOTE_CLOUD_PAYLOAD_MAX;

      if (canStoreInline) {
        try {
          const data = await readFileAsDataUrl(file);
          if (data.length <= NOTE_LIMITS.FILE_DATA_MAX) {
            const nextFile = sanitizeNoteFile({
              name: safeName,
              type: safeType,
              size: file.size,
              data,
              url: '',
              storagePath: '',
            });
            currentFiles = [...currentFiles, nextFile];
            onChange(note.id, { files: currentFiles }, true);
            continue;
          }
        } catch {
          onShowToast(formatMessage(t.toastFileReadError, { name: file.name }), 'error');
          continue;
        }
      }

      // Large files (> 400 KB up to 999 MB): stream via Firebase Storage with progress bar
      setUploadProgress({ name: file.name, percent: 0 });
      const upload = startCloudFileUpload(userId, note.id, file, (percent) => {
        setUploadProgress({ name: file.name, percent });
      });
      activeUploadCancelRef.current = upload.cancel;

      try {
        const { url, storagePath } = await upload.promise;
        const nextFile = sanitizeNoteFile({
          name: safeName,
          type: safeType,
          size: file.size,
          data: '',
          url,
          storagePath,
        });
        currentFiles = [...currentFiles, nextFile];
        onChange(note.id, { files: currentFiles }, true);
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
        if (code === 'storage/canceled') {
          onShowToast(uploadLabels.uploadCancelled, 'info');
        } else {
          // Fallback to IndexedDB on this device so the 999 MB attachment still works locally
          try {
            const blobId = `blob_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            await saveLocalBlob(blobId, file);
            currentFiles = [
              ...currentFiles,
              {
                name: safeName,
                type: safeType,
                size: file.size,
                data: '',
                url: '',
                storagePath: '',
                localBlobId: blobId,
              },
            ];
            onChange(note.id, { files: currentFiles }, true);
            onShowToast(
              formatMessage(uploadLabels.cloudStorageFallback, { name: file.name }),
              'info'
            );
          } catch {
            onShowToast(formatMessage(t.toastFileReadError, { name: file.name }), 'error');
          }
        }
      } finally {
        activeUploadCancelRef.current = null;
        setUploadProgress(null);
      }
    }
  };

  const handleRemoveFile = (index: number) => {
    const existing = note.files || [];
    const removed = existing[index];
    if (removed?.localBlobId) {
      void deleteLocalBlob(removed.localBlobId);
    }
    if (removed?.storagePath) {
      void deleteNoteFileFromStorage(removed.storagePath);
    }
    const nextFiles = existing.filter((_, i) => i !== index);
    onChange(note.id, { files: nextFiles }, true);
  };

  const handleDownloadFile = async (file: NoteFile) => {
    if (file.localBlobId) {
      try {
        const blob = await getLocalBlob(file.localBlobId);
        if (!blob) {
          onShowToast(uploadLabels.localFileMissing, 'error');
          return;
        }
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
      } catch {
        onShowToast(uploadLabels.localFileMissing, 'error');
      }
      return;
    }

    if (file.url) {
      const link = document.createElement('a');
      link.href = file.url;
      link.download = file.name;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
      return;
    }

    if (file.data) {
      const link = document.createElement('a');
      link.href = file.data;
      link.download = file.name;
      link.click();
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(note.content || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onShowToast(t.toastClipboardDenied, 'error');
    }
  };

  return (
    <article
      draggable={draggableEnabled}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', note.id);
        onDragStartNote(note.id);
      }}
      onDragEnd={() => {
        setDraggableEnabled(false);
        onDragEndNote();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        onDragEnterNote(note.id);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDropOnNote(note.id);
      }}
      className={`group relative bg-[#121212]/80 backdrop-blur-2xl border rounded-[22px] sm:rounded-[28px] p-4 sm:p-6 min-h-[260px] sm:min-h-[340px] flex flex-col shadow-[0_20px_40px_rgba(0,0,0,0.4)] transition-all duration-200 ${
        isDragging ? 'opacity-40' : 'opacity-100'
      } ${
        isDragOver
          ? 'border-white/45 ring-1 ring-white/25'
          : 'border-white/[0.08] hover:border-white/[0.18]'
      }`}
    >
      {/* Desktop drag handle */}
      <button
        type="button"
        title={t.dragToReorder}
        aria-label={t.dragToReorder}
        onMouseDown={() => setDraggableEnabled(true)}
        onMouseUp={() => setDraggableEnabled(false)}
        className="hidden sm:flex absolute top-4 end-4 w-7 h-7 items-center justify-center rounded-lg text-[#a1a1a6] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-white hover:bg-white/[0.08] cursor-grab active:cursor-grabbing transition-opacity"
      >
        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="9" cy="5" r="1.5" />
          <circle cx="15" cy="5" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="9" cy="19" r="1.5" />
          <circle cx="15" cy="19" r="1.5" />
        </svg>
      </button>

      {/* Title row + Mobile touch reorder controls */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <input
          ref={titleRef}
          type="text"
          value={note.title}
          maxLength={NOTE_LIMITS.TITLE_MAX}
          onChange={(e) => onChange(note.id, { title: e.target.value })}
          placeholder={t.untitled}
          aria-label={t.focusTitlePlaceholder}
          className="font-display w-full sm:w-[calc(100%-32px)] min-h-[36px] bg-transparent border-none outline-none text-[1.18rem] sm:text-[1.28rem] font-semibold text-white placeholder:text-white/20"
        />

        {(canMoveUp || canMoveDown) && (
          <div className="flex sm:hidden items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={onMoveUp}
              aria-label="Move note up"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#a1a1a6] hover:text-white active:bg-white/10 disabled:opacity-25 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={onMoveDown}
              aria-label="Move note down"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#a1a1a6] hover:text-white active:bg-white/10 disabled:opacity-25 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {note.image && (
        <div className="relative w-full mb-3.5 group/media">
          {!imgBroken ? (
            <img
              src={note.image}
              alt={note.title ? `${note.title} attachment` : 'Note image attachment'}
              referrerPolicy="no-referrer"
              onError={() => setImgBroken(true)}
              className="w-full aspect-video object-cover rounded-2xl bg-black/50 block"
            />
          ) : (
            <div className="w-full aspect-video rounded-2xl bg-white/[0.04] border border-white/[0.08] flex flex-col items-center justify-center text-[#a1a1a6] text-xs gap-1.5">
              <ImageIcon className="w-5 h-5 opacity-60" />
              <span>{t.imageUnavailable}</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => onChange(note.id, { image: '' }, true)}
            title={t.removeImage}
            aria-label={t.removeImage}
            className="absolute top-2 end-2 w-9 h-9 sm:w-7 sm:h-7 rounded-full bg-black/75 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover/media:opacity-100 focus-visible:opacity-100 hover:bg-black transition-opacity cursor-pointer"
          >
            <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      )}

      {note.video && (
        <div className="relative w-full mb-3.5 group/media">
          <iframe
            src={note.video}
            title={note.title ? `${note.title} video` : 'Embedded YouTube video'}
            allowFullScreen
            className="w-full aspect-video rounded-2xl border-none bg-black block"
          />
          <button
            type="button"
            onClick={() => onChange(note.id, { video: '' }, true)}
            title={t.removeVideo}
            aria-label={t.removeVideo}
            className="absolute top-2 end-2 w-9 h-9 sm:w-7 sm:h-7 rounded-full bg-black/75 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover/media:opacity-100 focus-visible:opacity-100 hover:bg-black transition-opacity cursor-pointer"
          >
            <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      )}

      {uploadProgress && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.12]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs text-neutral-200 truncate">
              {formatMessage(uploadLabels.uploading, {
                name: uploadProgress.name,
                percent: uploadProgress.percent,
              })}
            </span>
            <button
              type="button"
              onClick={() => activeUploadCancelRef.current?.()}
              aria-label={uploadLabels.cancelUpload}
              title={uploadLabels.cancelUpload}
              className="text-neutral-400 hover:text-white min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-white transition-all duration-150"
              style={{ width: `${uploadProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {note.files && note.files.length > 0 && (
        <div className="flex flex-col gap-1.5 mb-3">
          {note.files.map((file, idx) => {
            const ext = (file.name.split('.').pop() || 'FILE').slice(0, 6).toUpperCase();
            const isLocalOnlyInCloud = isSignedIn && Boolean(file.localBlobId) && !file.url && !file.data;
            return (
              <div
                key={`${file.name}-${idx}`}
                onClick={() => {
                  void handleDownloadFile(file);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void handleDownloadFile(file);
                  }
                }}
                className="flex items-center gap-2.5 min-h-[44px] sm:min-h-[38px] ps-3 pe-1.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer"
              >
                <span className="font-mono text-[10px] font-medium tracking-wider bg-white/[0.12] text-white px-1.5 py-0.5 rounded shrink-0">
                  {ext}
                </span>
                <span className="text-xs text-[#d1d1d6] truncate flex-1" title={file.name}>
                  {file.name}
                </span>
                {isLocalOnlyInCloud && (
                  <span className="text-[10px] text-amber-300/90 shrink-0">
                    {uploadLabels.localDeviceTag}
                  </span>
                )}
                <span className="font-mono tabular-nums text-[11px] text-[#a1a1a6]/70 shrink-0">
                  {formatBytes(file.size)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveFile(idx);
                  }}
                  title={t.removeFile}
                  aria-label={`${t.removeFile} ${file.name}`}
                  className="text-neutral-500 hover:text-white min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <textarea
        value={note.content}
        maxLength={NOTE_LIMITS.CONTENT_MAX}
        onChange={(e) => onChange(note.id, { content: e.target.value })}
        placeholder={t.startWriting}
        aria-label={t.focusBodyPlaceholder}
        className="w-full flex-1 min-h-[120px] sm:min-h-[140px] bg-transparent border-none outline-none resize-none text-base sm:text-[15px] leading-[1.65] text-[#a1a1a6] placeholder:text-[#a1a1a6]/35"
      />

      <div className="flex items-center justify-between border-t border-white/[0.08] pt-3.5 sm:pt-4 mt-3.5 sm:mt-4">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageSelect}
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            title={t.addImage}
            aria-label={t.addImage}
            className="min-w-[42px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/[0.14] active:scale-95 text-[#a1a1a6] hover:text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenYouTube(note.id)}
            title={t.embedYouTube}
            aria-label={t.embedYouTube}
            className="min-w-[42px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/[0.14] active:scale-95 text-[#a1a1a6] hover:text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <Video className="w-4 h-4" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFilesSelect}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={t.attachFile}
            aria-label={t.attachFile}
            className="min-w-[42px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/[0.14] active:scale-95 text-[#a1a1a6] hover:text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            title={t.copyText}
            aria-label={t.copyText}
            className={`min-w-[42px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/[0.14] active:scale-95 flex items-center justify-center transition-all cursor-pointer ${
              copied ? 'text-[#30d158]' : 'text-[#a1a1a6] hover:text-white'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onOpenFocus(note.id)}
            title={t.focusMode}
            aria-label={t.focusMode}
            className="min-w-[42px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/[0.14] active:scale-95 text-[#a1a1a6] hover:text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onRequestDelete(note)}
          title={t.deleteNote}
          aria-label={t.deleteNote}
          className="min-w-[42px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-red-500/20 active:scale-95 text-[#a1a1a6] hover:text-red-400 flex items-center justify-center transition-all cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}
