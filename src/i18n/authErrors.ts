import { SupportedLang } from './translations';

export interface AuthErrorGuidance {
  code: string;
  message: string;
  canTryRedirect: boolean;
  canOpenNewTab: boolean;
  redirectLabel: string;
  openNewTabLabel: string;
}

const REDIRECT_BTN: Record<SupportedLang, string> = {
  en: 'Try Redirect Sign-In',
  vi: 'Thử đăng nhập chuyển hướng',
  zh: '尝试重定向登录',
  es: 'Probar inicio por redirección',
  hi: 'रीडायरेक्ट साइन-इन आज़माएं',
  ar: 'تجربة تسجيل الدخول بإعادة التوجيه',
  pt: 'Tentar login por redirecionamento',
  fr: 'Essayer la connexion par redirection',
  de: 'Weiterleitungs-Anmeldung testen',
  ja: 'リダイレクトでログイン',
  ko: '리디렉션 로그인 시도',
  ru: 'Войти через перенаправление',
};

const OPEN_TAB_BTN: Record<SupportedLang, string> = {
  en: 'Open App in New Tab',
  vi: 'Mở trong tab mới',
  zh: '在新标签页中打开',
  es: 'Abrir en nueva pestaña',
  hi: 'नए टैब में खोलें',
  ar: 'فتح في علامة تبويب جديدة',
  pt: 'Abrir em nova aba',
  fr: 'Ouvrir dans un nouvel onglet',
  de: 'In neuem Tab öffnen',
  ja: '新しいタブで開く',
  ko: '새 탭에서 열기',
  ru: 'Открыть в новой вкладке',
};

export function buildAuthErrorGuidance(
  lang: SupportedLang,
  code: string,
  rawMessage: string,
  fallbackText: string
): AuthErrorGuidance {
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  const canTryRedirect =
    !isInIframe &&
    (code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/internal-error' ||
      code === 'auth/web-storage-unsupported');

  const canOpenNewTab =
    isInIframe &&
    (code === 'auth/popup-blocked' ||
      code === 'auth/internal-error' ||
      code === 'auth/web-storage-unsupported' ||
      code === 'auth/operation-not-supported-in-this-environment');

  let message = fallbackText;

  if (lang === 'vi') {
    if (code === 'auth/popup-blocked') {
      message = isInIframe
        ? 'Trình duyệt đã chặn cửa sổ bật lên Google. Hãy cho phép pop-up hoặc mở ứng dụng ở tab mới để đăng nhập.'
        : 'Trình duyệt đã chặn cửa sổ bật lên Google. Hãy cho phép pop-up hoặc dùng nút đăng nhập chuyển hướng bên dưới.';
    } else if (code === 'auth/unauthorized-domain') {
      message = `Tên miền "${hostname}" chưa được cấp phép trong Firebase Authentication → Authorized domains.`;
    } else if (code === 'auth/operation-not-allowed') {
      message = 'Phương thức đăng nhập Google chưa được bật trong Firebase Console → Authentication.';
    } else if (code === 'auth/network-request-failed') {
      message = 'Lỗi kết nối mạng hoặc trình chặn quảng cáo đang chặn yêu cầu đăng nhập Google.';
    } else if (code === 'auth/internal-error' || code === 'auth/web-storage-unsupported') {
      message = isInIframe
        ? 'Trình duyệt chặn cookie/bộ nhớ bên thứ ba trong khung nhúng. Hãy thử mở ứng dụng trong tab trình duyệt mới.'
        : 'Trình duyệt đang chặn cookie hoặc bộ nhớ cần thiết cho cửa sổ Google. Hãy thử đăng nhập chuyển hướng.';
    } else if (code) {
      message = `${fallbackText} (${code})`;
    } else if (rawMessage) {
      message = `${fallbackText} (${rawMessage})`;
    }
  } else {
    if (code === 'auth/popup-blocked') {
      message = isInIframe
        ? 'Browser blocked the Google sign-in popup. Allow popups or open the app in a new tab.'
        : 'Browser blocked the Google sign-in popup. Allow popups or try Redirect Sign-In below.';
    } else if (code === 'auth/unauthorized-domain') {
      message = `Domain "${hostname}" is not authorized in Firebase Authentication → Authorized domains.`;
    } else if (code === 'auth/operation-not-allowed') {
      message = 'Google Sign-In is not enabled in Firebase Console → Authentication.';
    } else if (code === 'auth/network-request-failed') {
      message = 'Network error or ad-blocker prevented Google sign-in.';
    } else if (code === 'auth/internal-error' || code === 'auth/web-storage-unsupported') {
      message = isInIframe
        ? 'Browser blocked third-party storage inside the embedded frame. Try opening in a new tab.'
        : 'Browser blocked storage/cookies for the popup. Try Redirect Sign-In below.';
    } else if (code) {
      message = `${fallbackText} (${code})`;
    } else if (rawMessage) {
      message = `${fallbackText} (${rawMessage})`;
    }
  }

  return {
    code: code || 'auth/unknown',
    message,
    canTryRedirect,
    canOpenNewTab,
    redirectLabel: REDIRECT_BTN[lang] || REDIRECT_BTN.en,
    openNewTabLabel: OPEN_TAB_BTN[lang] || OPEN_TAB_BTN.en,
  };
}
