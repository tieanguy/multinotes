import { SupportedLang } from './translations';

interface SyncStatusLabels {
  pendingManualSync: string;
  syncNow: string;
  toastSyncedNow: string;
  toastAlreadySynced: string;
}

const SYNC_STATUS_LABELS: Record<SupportedLang, SyncStatusLabels> = {
  en: {
    pendingManualSync: 'Unsaved changes',
    syncNow: 'Sync now',
    toastSyncedNow: 'All notes synced to Google Cloud.',
    toastAlreadySynced: 'Everything is already up to date.',
  },
  vi: {
    pendingManualSync: 'Chưa đồng bộ',
    syncNow: 'Đồng bộ ngay',
    toastSyncedNow: 'Đã đồng bộ tất cả ghi chú lên Google.',
    toastAlreadySynced: 'Tất cả ghi chú đã được đồng bộ.',
  },
  zh: {
    pendingManualSync: '有未同步更改',
    syncNow: '立即同步',
    toastSyncedNow: '所有笔记已同步到 Google 云端。',
    toastAlreadySynced: '所有笔记已是最新状态。',
  },
  es: {
    pendingManualSync: 'Cambios sin sincronizar',
    syncNow: 'Sincronizar ahora',
    toastSyncedNow: 'Todas las notas se sincronizaron con Google.',
    toastAlreadySynced: 'Todo está actualizado.',
  },
  hi: {
    pendingManualSync: 'असहेजे गए बदलाव',
    syncNow: 'अभी सिंक करें',
    toastSyncedNow: 'सभी नोट्स Google पर सिंक हो गए हैं।',
    toastAlreadySynced: 'सब कुछ पहले से सिंक है।',
  },
  ar: {
    pendingManualSync: 'تغييرات غير متزامنة',
    syncNow: 'مزامنة الآن',
    toastSyncedNow: 'تمت مزامنة جميع الملاحظات مع Google.',
    toastAlreadySynced: 'كل شيء محدّث بالفعل.',
  },
  pt: {
    pendingManualSync: 'Alterações não sincronizadas',
    syncNow: 'Sincronizar agora',
    toastSyncedNow: 'Todas as notas foram sincronizadas no Google.',
    toastAlreadySynced: 'Tudo já está atualizado.',
  },
  fr: {
    pendingManualSync: 'Modifications non synchronisées',
    syncNow: 'Synchroniser',
    toastSyncedNow: 'Toutes les notes sont synchronisées avec Google.',
    toastAlreadySynced: 'Tout est déjà à jour.',
  },
  de: {
    pendingManualSync: 'Ungespeicherte Änderungen',
    syncNow: 'Jetzt synchronisieren',
    toastSyncedNow: 'Alle Notizen wurden mit Google synchronisiert.',
    toastAlreadySynced: 'Alles ist bereits aktuell.',
  },
  ja: {
    pendingManualSync: '未同期の変更',
    syncNow: '今すぐ同期',
    toastSyncedNow: 'すべてのメモを Google に同期しました。',
    toastAlreadySynced: 'すべて最新の状態です。',
  },
  ko: {
    pendingManualSync: '동기화되지 않은 변경사항',
    syncNow: '지금 동기화',
    toastSyncedNow: '모든 메모가 Google에 동기화되었습니다.',
    toastAlreadySynced: '모든 내용이 이미 최신 상태입니다.',
  },
  ru: {
    pendingManualSync: 'Несинхронизированные изменения',
    syncNow: 'Синхронизировать',
    toastSyncedNow: 'Все заметки синхронизированы с Google.',
    toastAlreadySynced: 'Все данные уже синхронизированы.',
  },
};

export function getSyncStatusLabels(lang: SupportedLang): SyncStatusLabels {
  return SYNC_STATUS_LABELS[lang] || SYNC_STATUS_LABELS.en;
}
