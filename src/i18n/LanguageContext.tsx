import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  LanguageMeta,
  SUPPORTED_LANGUAGES,
  SupportedLang,
  TRANSLATIONS,
  TranslationStrings,
} from './translations';

const LANG_STORAGE_KEY = 'multi-notes-lang-v1';

const SUPPORTED_CODE_SET = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function normalizeLocaleToSupported(raw: string | null | undefined): SupportedLang | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/_/g, '-');
  if (SUPPORTED_CODE_SET.has(cleaned)) {
    return cleaned as SupportedLang;
  }
  const base = cleaned.split('-')[0];
  if (SUPPORTED_CODE_SET.has(base)) {
    return base as SupportedLang;
  }
  return null;
}

export function detectBrowserLanguage(): SupportedLang {
  if (typeof navigator === 'undefined') return 'en';
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

  for (const candidate of candidates) {
    const matched = normalizeLocaleToSupported(candidate);
    if (matched) return matched;
  }
  return 'en';
}

function resolveInitialLanguage(): { lang: SupportedLang; isAuto: boolean } {
  if (typeof window === 'undefined') return { lang: 'en', isAuto: true };

  try {
    const params = new URLSearchParams(window.location.search);
    const urlLang = normalizeLocaleToSupported(params.get('lang') || params.get('hl'));
    if (urlLang) {
      return { lang: urlLang, isAuto: false };
    }
  } catch {
    // Ignore URL parsing issues
  }

  try {
    const saved = normalizeLocaleToSupported(localStorage.getItem(LANG_STORAGE_KEY));
    if (saved) {
      return { lang: saved, isAuto: false };
    }
  } catch {
    // Ignore localStorage access errors
  }

  return { lang: detectBrowserLanguage(), isAuto: true };
}

function upsertMeta(selector: string, attrName: string, attrVal: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    if (hreflang) el.hreflang = hreflang;
    document.head.appendChild(el);
  }
  el.href = href;
}

function syncSeoHead(lang: SupportedLang, meta: LanguageMeta, t: TranslationStrings) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  document.documentElement.lang = lang;
  document.documentElement.dir = meta.dir;
  document.title = t.seoTitle;

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const canonicalUrl = `${baseUrl}?lang=${lang}`;

  upsertMeta('meta[name="description"]', 'name', 'description', t.seoDescription);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', t.seoTitle);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', t.seoDescription);
  upsertMeta('meta[property="og:locale"]', 'property', 'og:locale', meta.ogLocale);
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', t.seoTitle);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', t.seoDescription);

  upsertLink('canonical', canonicalUrl);
  SUPPORTED_LANGUAGES.forEach((item) => {
    upsertLink('alternate', `${baseUrl}?lang=${item.code}`, item.code);
  });
  upsertLink('alternate', baseUrl, 'x-default');

  const jsonLdScript = document.getElementById('seo-json-ld');
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Multi Notes',
    url: canonicalUrl,
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'All',
    inLanguage: SUPPORTED_LANGUAGES.map((l) => l.code),
    description: t.seoDescription,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  if (jsonLdScript) {
    jsonLdScript.textContent = JSON.stringify(structuredData);
  } else {
    const script = document.createElement('script');
    script.id = 'seo-json-ld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(structuredData);
    document.head.appendChild(script);
  }
}

export function formatMessage(
  template: string,
  vars: Record<string, string | number>
): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template
  );
}

interface LanguageContextValue {
  lang: SupportedLang;
  meta: LanguageMeta;
  t: TranslationStrings;
  isAutoDetected: boolean;
  setLanguage: (nextLang: SupportedLang) => void;
  resetToAutoLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => resolveInitialLanguage(), []);
  const [lang, setLangState] = useState<SupportedLang>(initial.lang);
  const [isAutoDetected, setIsAutoDetected] = useState<boolean>(initial.isAuto);

  const meta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0],
    [lang]
  );

  const t = useMemo(() => TRANSLATIONS[lang] || TRANSLATIONS.en, [lang]);

  useEffect(() => {
    syncSeoHead(lang, meta, t);
  }, [lang, meta, t]);

  const setLanguage = useCallback((nextLang: SupportedLang) => {
    setLangState(nextLang);
    setIsAutoDetected(false);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      const url = new URL(window.location.href);
      url.searchParams.set('lang', nextLang);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore storage/history issues
    }
  }, []);

  const resetToAutoLanguage = useCallback(() => {
    const detected = detectBrowserLanguage();
    setLangState(detected);
    setIsAutoDetected(true);
    try {
      localStorage.removeItem(LANG_STORAGE_KEY);
      const url = new URL(window.location.href);
      url.searchParams.delete('lang');
      url.searchParams.delete('hl');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore storage/history issues
    }
  }, []);

  const value = useMemo(
    () => ({
      lang,
      meta,
      t,
      isAutoDetected,
      setLanguage,
      resetToAutoLanguage,
    }),
    [lang, meta, t, isAutoDetected, setLanguage, resetToAutoLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
