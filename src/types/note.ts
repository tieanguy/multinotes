import { TranslationStrings, TRANSLATIONS } from '../i18n/translations';

export interface NoteFile {
  name: string;
  type: string;
  size: number;
  data: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  image: string;
  video: string;
  files: NoteFile[];
  order: number;
  isDefault?: boolean;
}

export type NoteFilter = 'all' | 'media' | 'files';

export type SyncState = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

/**
 * Volumetric & structural constraints synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const NOTE_LIMITS = {
  ID_MAX: 128,
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  TITLE_MAX: 300,
  CONTENT_MAX: 200000,
  IMAGE_MAX: 550000,
  VIDEO_MAX: 200,
  VIDEO_REGEX: /^(|https:\/\/www\.youtube\.com\/embed\/[a-zA-Z0-9_\-]+)$/,
  FILES_MAX_COUNT: 10,
  FILE_NAME_MAX: 255,
  FILE_TYPE_MAX: 150,
  FILE_SIZE_MAX: 1000000,
  FILE_DATA_MAX: 750000,
  NOTE_CLOUD_PAYLOAD_MAX: 850000,
} as const;

export function buildDefaultNotes(t: TranslationStrings = TRANSLATIONS.en): NoteItem[] {
  return [
    {
      id: 'default-welcome',
      title: t.defaultNotes[0].title,
      content: t.defaultNotes[0].content,
      image: '',
      video: '',
      files: [],
      order: 0,
      isDefault: true,
    },
    {
      id: 'default-tips',
      title: t.defaultNotes[1].title,
      content: t.defaultNotes[1].content,
      image: '',
      video: '',
      files: [],
      order: 1,
      isDefault: true,
    },
    {
      id: 'default-workspace',
      title: t.defaultNotes[2].title,
      content: t.defaultNotes[2].content,
      image: '',
      video: '',
      files: [],
      order: 2,
      isDefault: true,
    },
  ];
}
