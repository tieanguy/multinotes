import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  UploadTask,
} from 'firebase/storage';
import { storage } from '../firebase';
import { NOTE_LIMITS } from '../types/note';

export interface CloudFileUploadResult {
  url: string;
  storagePath: string;
}

export interface ActiveCloudUpload {
  promise: Promise<CloudFileUploadResult>;
  cancel: () => void;
}

function sanitizeStorageFileName(rawName: string): string {
  const cleaned = rawName.replace(/[^a-zA-Z0-9._\-]/g, '_').replace(/\.{2,}/g, '.');
  return (cleaned || 'file').slice(0, 120);
}

export function startCloudFileUpload(
  uid: string,
  noteId: string,
  file: File,
  onProgress: (percent: number) => void
): ActiveCloudUpload {
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, NOTE_LIMITS.ID_MAX);
  const safeNoteId = noteId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, NOTE_LIMITS.ID_MAX);
  const uniquePrefix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const safeName = sanitizeStorageFileName(file.name);
  const storagePath = `users/${safeUid}/notes/${safeNoteId}/${uniquePrefix}_${safeName}`.slice(
    0,
    NOTE_LIMITS.FILE_STORAGE_PATH_MAX
  );

  const storageRef = ref(storage, storagePath);
  const uploadTask: UploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
    customMetadata: {
      originalName: file.name.slice(0, NOTE_LIMITS.FILE_NAME_MAX),
    },
  });

  const promise = new Promise<CloudFileUploadResult>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
          onProgress(pct);
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve({ url, storagePath });
        } catch (err) {
          reject(err);
        }
      }
    );
  });

  return {
    promise,
    cancel: () => {
      uploadTask.cancel();
    },
  };
}

export async function deleteNoteFileFromStorage(storagePath?: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore already-deleted or permission-cleanup errors on remove
  }
}
