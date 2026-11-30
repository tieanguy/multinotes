import { Check, Globe } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';

export function LanguageSwitcher() {
  const { lang, meta, t, isAutoDetected, setLanguage, resetToAutoLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t.languageLabel}: ${meta.nativeName}`}
        title={`${t.languageLabel}: ${meta.nativeName}`}
        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.11] active:scale-[0.97] border border-white/[0.1] text-xs font-medium text-neutral-200 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Globe className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#a1a1a6] shrink-0" />
        <span className="font-mono uppercase tracking-wider">{lang}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.languageLabel}
          className="absolute end-0 mt-2 w-60 max-w-[calc(100vw-2rem)] max-h-[65dvh] sm:max-h-[360px] overflow-y-auto bg-[#121214]/95 backdrop-blur-2xl border border-white/[0.12] rounded-2xl p-1.5 shadow-2xl z-50"
        >
          <div className="px-3 py-2 flex items-center justify-between border-b border-white/[0.08] mb-1">
            <span className="text-xs font-medium text-[#a1a1a6]">{t.languageLabel}</span>
            {!isAutoDetected ? (
              <button
                type="button"
                onClick={() => {
                  resetToAutoLanguage();
                  setOpen(false);
                }}
                className="text-xs text-white/85 hover:text-white underline underline-offset-2 px-1 py-0.5 cursor-pointer"
              >
                Auto
              </button>
            ) : (
              <span className="text-[11px] text-[#a1a1a6]/75">{t.autoDetectedHint}</span>
            )}
          </div>

          {SUPPORTED_LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between min-h-[44px] sm:min-h-[36px] px-3 py-2 rounded-xl text-start text-sm sm:text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-black font-semibold'
                    : 'text-neutral-200 hover:bg-white/[0.08]'
                }`}
              >
                <span className="truncate">{item.nativeName}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`font-mono text-[10px] uppercase ${
                      active ? 'text-black/60' : 'text-[#a1a1a6]/70'
                    }`}
                  >
                    {item.code}
                  </span>
                  {active && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
