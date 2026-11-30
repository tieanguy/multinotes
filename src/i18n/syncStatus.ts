import { SupportedLang } from './translations';

interface SyncStatusLabels {
  pendingAutoSync: string;
  syncNow: string;
  toastSyncedNow: string;
}

const SYNC_STATUS_LABELS: Record<SupportedLang, SyncStatusLabels> = {
  en: {
    pendingAutoSync: 'Unsaved · Auto-syncs in 1 min',
    syncNow: 'Sync now',
    toastSyncedNow: 'All notes synced to Google Cloud.',
  },
  vi: {
    pendingAutoSync: 'Chưa đồng bộ · Tự động lưu sau 1 phút',
    syncNow: 'Đồng bộ ngay',
    toastSyncedNow: 'Đã đồng bộ tất cả ghi chú lên Google.',
  },
  zh: {
    pendingAutoSync: '未同步 · 1 分钟后自动同步',
    syncNow: '立即同步',
    toastSyncedNow: '所有笔记已同步到 Google 云端。',
  },
  es: {
    pendingAutoSync: 'Sin guardar · Sincroniza en 1 min',
    syncNow: 'Sincronizar ahora',
    toastSyncedNow: 'Todas las notas se sincronizaron con Google.',
  },
  hi: {
    pendingAutoSync: 'सहेजा नहीं गया · 1 मिनट में ऑटो-सिंक',
    syncNow: 'अभी सिंक करें',
    toastSyncedNow: 'सभी नोट्स Google पर सिंक हो गए हैं।',
  },
  ar: {
    pendingAutoSync: 'غير متزامن · مزامنة تلقائية خلال دقيقة',
    syncNow: 'مزامنة الآن',
    toastSyncedNow: 'تمت مزامنة جميع الملاحظات مع Google.',
  },
  pt: {
    pendingAutoSync: 'Não salvo · Sincroniza em 1 min',
    syncNow: 'Sincronizar agora',
    toastSyncedNow: 'Todas as notas foram sincronizadas no Google.',
  },
  fr: {
    pendingAutoSync: 'Non synchronisé · Auto-sync dans 1 min',
    syncNow: 'Synchroniser',
    toastSyncedNow: 'Toutes les notes sont synchronisées avec Google.',
  },
  de: {
    pendingAutoSync: 'Ungespeichert · Auto-Sync in 1 Min.',
    syncNow: 'Jetzt synchronisieren',
    toastSyncedNow: 'Alle Notizen wurden mit Google synchronisiert.',
  },
  ja: {
    pendingAutoSync: '未同期 · 1分後に自動同期',
    syncNow: '今すぐ同期',
    toastSyncedNow: 'すべてのメモを Google に同期しました。',
  },
  ko: {
    pendingAutoSync: '미동기화 · 1분 후 자동 동기화',
    syncNow: '지금 동기화',
    toastSyncedNow: '모든 메모가 Google에 동기화되었습니다.',
  },
  ru: {
    pendingAutoSync: 'Не синхронизировано · Авто через 1 мин',
    syncNow: 'Синхронизировать',
    toastSyncedNow: 'Все заметки синхронизированы с Google.',
  },
};

export function getSyncStatusLabels(lang: SupportedLang): SyncStatusLabels {
  return SYNC_STATUS_LABELS[lang] || SYNC_STATUS_LABELS.en;
}
