import { Clock, Cloud, CloudOff, HardDrive, Loader2, RefreshCw, Search, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { getSyncStatusLabels } from '../i18n/syncStatus';
import { NoteFilter, SyncState } from '../types/note';

interface WorkspaceToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filter: NoteFilter;
  onFilterChange: (f: NoteFilter) => void;
  counts: { all: number; media: number; files: number };
  syncState: SyncState;
  isSignedIn: boolean;
  onSyncNow?: () => void;
}

export function WorkspaceToolbar({
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
  syncState,
  isSignedIn,
  onSyncNow,
}: WorkspaceToolbarProps) {
  const { lang, t } = useLanguage();
  const syncLabels = getSyncStatusLabels(lang);

  const renderSyncLabel = () => {
    if (syncState === 'offline') {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-400/90">
          <CloudOff className="w-3.5 h-3.5" />
          <span>{t.syncOffline}</span>
        </span>
      );
    }
    if (syncState === 'syncing') {
      return (
        <span className="inline-flex items-center gap-1.5 text-neutral-300">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>{t.syncing}</span>
        </span>
      );
    }
    if (syncState === 'pending' && isSignedIn) {
      return (
        <span className="inline-flex flex-wrap items-center gap-2 text-amber-300/95">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{syncLabels.pendingManualSync}</span>
          </span>
          {onSyncNow && (
            <button
              type="button"
              onClick={onSyncNow}
              className="inline-flex items-center gap-1 min-h-[34px] sm:min-h-[28px] px-3 py-0.5 rounded-lg bg-white text-black hover:bg-neutral-200 active:scale-95 text-[11px] font-semibold transition-all cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{syncLabels.syncNow}</span>
            </button>
          )}
        </span>
      );
    }
    if (syncState === 'synced' && isSignedIn) {
      return (
        <span className="inline-flex flex-wrap items-center gap-2 text-[#30d158]">
          <span className="inline-flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5" />
            <span>{t.syncGoogle}</span>
          </span>
          {onSyncNow && (
            <button
              type="button"
              onClick={onSyncNow}
              title={syncLabels.syncNow}
              aria-label={syncLabels.syncNow}
              className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-[26px] px-2.5 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-neutral-200 text-[11px] font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{syncLabels.syncNow}</span>
            </button>
          )}
        </span>
      );
    }
    if (syncState === 'error') {
      return (
        <span className="inline-flex flex-wrap items-center gap-2 text-red-400">
          <span className="inline-flex items-center gap-1.5">
            <CloudOff className="w-3.5 h-3.5" />
            <span>{t.syncError}</span>
          </span>
          {isSignedIn && onSyncNow && (
            <button
              type="button"
              onClick={onSyncNow}
              className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-[26px] px-2.5 py-0.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-white text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{syncLabels.syncNow}</span>
            </button>
          )}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[#a1a1a6]">
        <HardDrive className="w-3.5 h-3.5" />
        <span>{t.syncLocal}</span>
      </span>
    );
  };

  return (
    <div className="w-full max-w-[1120px] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 mb-6 sm:mb-8 pb-4 sm:pb-5 border-b border-white/[0.08]">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#a1a1a6] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full min-h-[44px] sm:min-h-[38px] ps-9 pe-10 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-base sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/25 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={t.clearSearch}
              className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.06] w-full sm:w-auto">
          {(
            [
              { key: 'all', label: t.filterAll, count: counts.all },
              { key: 'media', label: t.filterMedia, count: counts.media },
              { key: 'files', label: t.filterFiles, count: counts.files },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onFilterChange(tab.key)}
              className={`min-h-[40px] sm:min-h-[32px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer ${
                filter === tab.key
                  ? 'bg-white text-black'
                  : 'text-[#a1a1a6] hover:text-white'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              <span className="font-mono tabular-nums opacity-70">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 text-xs font-medium">
        {renderSyncLabel()}
        <span aria-hidden="true" className="hidden sm:inline text-neutral-600">
          ·
        </span>
        <span className="text-[#a1a1a6] font-mono tabular-nums">
          {counts.all} {counts.all === 1 ? t.noteSingular : t.notePlural}
        </span>
      </div>
    </div>
  );
}
