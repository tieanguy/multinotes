import { NOTE_LIMITS, NoteFile, NoteItem } from '../types/note';

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

export function parseYouTubeEmbedUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let videoId = '';
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/live/')) {
        videoId = parsed.pathname.split('/live/')[1]?.split('/')[0] || '';
      }
    }
  } catch {
    if (/^[a-zA-Z0-9_\-]{6,20}$/.test(trimmed)) {
      videoId = trimmed;
    }
  }

  if (!videoId || !/^[a-zA-Z0-9_\-]+$/.test(videoId)) {
    return null;
  }

  const embedUrl = `https://www.youtube.com/embed/${videoId}`;
  return NOTE_LIMITS.VIDEO_REGEX.test(embedUrl) ? embedUrl : null;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}"`));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses an image file so that its data URL stays safely under NOTE_LIMITS.IMAGE_MAX
 * for reliable cross-device Firestore sync.
 */
export async function compressImageToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (rawDataUrl.length <= 360000) {
    return rawDataUrl;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not process image in browser canvas.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      let quality = 0.82;
      let output = canvas.toDataURL('image/jpeg', quality);
      while (output.length > NOTE_LIMITS.IMAGE_MAX - 20000 && quality > 0.35) {
        quality -= 0.12;
        output = canvas.toDataURL('image/jpeg', quality);
      }

      if (output.length > NOTE_LIMITS.IMAGE_MAX) {
        const scaleDown = 0.7;
        canvas.width = Math.max(320, Math.round(width * scaleDown));
        canvas.height = Math.max(240, Math.round(height * scaleDown));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        output = canvas.toDataURL('image/jpeg', 0.72);
      }

      resolve(output);
    };
    img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    img.src = rawDataUrl;
  });
}

export function estimateNotePayloadBytes(note: Pick<NoteItem, 'title' | 'content' | 'image' | 'video' | 'files'>): number {
  const filesBytes = (note.files || [])
    .filter((f) => Boolean(f.data) || Boolean(f.url))
    .reduce(
      (sum, f) =>
        sum +
        (f.name?.length || 0) +
        (f.type?.length || 0) +
        (f.data?.length || 0) +
        (f.url?.length || 0) +
        (f.storagePath?.length || 0) +
        48,
      0
    );
  return (
    (note.title?.length || 0) +
    (note.content?.length || 0) +
    (note.image?.length || 0) +
    (note.video?.length || 0) +
    filesBytes
  );
}

const STORAGE_URL_REGEX = /^(|https:\/\/firebasestorage\.googleapis\.com\/.*|https:\/\/storage\.googleapis\.com\/.*)$/;
const STORAGE_PATH_REGEX = /^(|users\/[a-zA-Z0-9_\-]+\/notes\/[a-zA-Z0-9_\-]+\/[a-zA-Z0-9_.\-]+)$/;

export function sanitizeNoteFile(file: NoteFile): NoteFile {
  const rawUrl = String(file.url || '').slice(0, NOTE_LIMITS.FILE_URL_MAX);
  const rawPath = String(file.storagePath || '').slice(0, NOTE_LIMITS.FILE_STORAGE_PATH_MAX);
  return {
    name: String(file.name || 'file').slice(0, NOTE_LIMITS.FILE_NAME_MAX),
    type: String(file.type || 'application/octet-stream').slice(0, NOTE_LIMITS.FILE_TYPE_MAX),
    size: Math.max(0, Math.min(NOTE_LIMITS.FILE_SIZE_MAX, Number(file.size) || 0)),
    data: String(file.data || '').slice(0, NOTE_LIMITS.FILE_DATA_MAX),
    url: STORAGE_URL_REGEX.test(rawUrl) ? rawUrl : '',
    storagePath: STORAGE_PATH_REGEX.test(rawPath) ? rawPath : '',
  };
}
