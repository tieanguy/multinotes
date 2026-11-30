import { User } from 'firebase/auth';
import { LogOut, Plus } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface HeaderProps {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onCreateNote: () => void;
}

export function Header({
  user,
  authReady,
  authLoading,
  onSignIn,
  onSignOut,
  onCreateNote,
}: HeaderProps) {
  const { t } = useLanguage();
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <header className="w-full max-w-[1120px] flex items-center justify-between gap-3 sm:gap-8 mb-6 sm:mb-10">
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className="font-display text-xl sm:text-[2.1rem] font-semibold tracking-[-0.04em] bg-gradient-to-b from-white to-[#86868b] bg-clip-text text-transparent whitespace-nowrap shrink-0"
      >
        {t.brandName}
      </a>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <LanguageSwitcher />

        {authReady && !user && (
          <button
            type="button"
            onClick={onSignIn}
            disabled={authLoading}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] active:scale-[0.97] border border-white/[0.12] text-xs sm:text-sm font-medium text-white transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span className="max-w-[125px] sm:max-w-none truncate">
              {authLoading ? t.signingIn : t.signInGoogle}
            </span>
          </button>
        )}

        {authReady && user && (
          <div className="flex items-center gap-1.5 sm:gap-2.5 ps-1.5 pe-1.5 sm:pe-2.5 min-h-[44px] sm:min-h-[40px] rounded-full bg-white/[0.05] border border-white/[0.1] shrink-0">
            {user.photoURL && !avatarFailed ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Google user avatar'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white/15 text-xs font-semibold flex items-center justify-center text-white shrink-0">
                {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <span className="hidden sm:inline text-xs font-medium text-neutral-200 max-w-[130px] truncate">
              {user.displayName || user.email}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              disabled={authLoading}
              title={t.signOut}
              aria-label={t.signOut}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-[#a1a1a6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onCreateNote}
          className="hidden sm:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-black text-sm font-semibold hover:bg-neutral-200 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>{t.newNote}</span>
        </button>
      </div>
    </header>
  );
}
