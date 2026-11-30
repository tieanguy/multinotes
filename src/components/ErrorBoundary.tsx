import React from 'react';
import { normalizeLocaleToSupported } from '../i18n/LanguageContext';
import { TRANSLATIONS } from '../i18n/translations';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected workspace error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      const activeLang =
        normalizeLocaleToSupported(
          typeof document !== 'undefined' ? document.documentElement.lang : 'en'
        ) || 'en';
      const dict = TRANSLATIONS[activeLang];

      return (
        <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-[#121212] border border-white/10 rounded-[28px] p-8 text-center">
            <h2 className="font-display text-xl font-semibold text-white mb-2">
              {dict.errorTitle}
            </h2>
            <p className="text-sm text-[#a1a1a6] leading-relaxed mb-6 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-full bg-white text-black text-sm font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              {dict.errorReload}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
