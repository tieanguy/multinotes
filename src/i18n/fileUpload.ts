import { SupportedLang } from './translations';

interface FileUploadLabels {
  uploading: string;
  cancelUpload: string;
  fileOver999MB: string;
  uploadCancelled: string;
  localDeviceTag: string;
  localFileMissing: string;
  cloudStorageFallback: string;
}

const FILE_UPLOAD_LABELS: Record<SupportedLang, FileUploadLabels> = {
  en: {
    uploading: 'Uploading {name} ({percent}%)',
    cancelUpload: 'Cancel upload',
    fileOver999MB: '"{name}" exceeds the 999 MB file limit.',
    uploadCancelled: 'Upload cancelled.',
    localDeviceTag: 'Device',
    localFileMissing: 'This local file is no longer available on this device.',
    cloudStorageFallback:
      'Saved "{name}" on this device. Enable Firebase Storage in Firebase Console to sync files over 400 KB across devices.',
  },
  vi: {
    uploading: 'Đang tải lên {name} ({percent}%)',
    cancelUpload: 'Hủy tải lên',
    fileOver999MB: 'Tệp "{name}" vượt quá giới hạn tối đa 999 MB.',
    uploadCancelled: 'Đã hủy tải tệp lên.',
    localDeviceTag: 'Trên máy',
    localFileMissing: 'Tệp lưu cục bộ này không còn trên thiết bị hiện tại.',
    cloudStorageFallback:
      'Đã lưu "{name}" trên thiết bị này. Cần bật Firebase Storage trong Firebase Console để đồng bộ tệp lớn trên nhiều thiết bị.',
  },
  zh: {
    uploading: '正在上传 {name} ({percent}%)',
    cancelUpload: '取消上传',
    fileOver999MB: '"{name}" 超过 999 MB 文件大小限制。',
    uploadCancelled: '已取消上传。',
    localDeviceTag: '本机',
    localFileMissing: '此本地文件在当前设备上已不可用。',
    cloudStorageFallback:
      '"{name}" 已保存在此设备上。请在 Firebase 控制台中启用 Firebase Storage 以跨设备同步大文件。',
  },
  es: {
    uploading: 'Subiendo {name} ({percent}%)',
    cancelUpload: 'Cancelar subida',
    fileOver999MB: '"{name}" supera el límite de 999 MB.',
    uploadCancelled: 'Subida cancelada.',
    localDeviceTag: 'Local',
    localFileMissing: 'Este archivo local ya no está disponible en este dispositivo.',
    cloudStorageFallback:
      '"{name}" guardado en este dispositivo. Activa Firebase Storage en Firebase Console para sincronizar archivos grandes.',
  },
  hi: {
    uploading: '{name} अपलोड हो रहा है ({percent}%)',
    cancelUpload: 'अपलोड रद्द करें',
    fileOver999MB: '"{name}" 999 MB सीमा से अधिक है।',
    uploadCancelled: 'अपलोड रद्द किया गया।',
    localDeviceTag: 'डिवाइस',
    localFileMissing: 'यह स्थानीय फ़ाइल इस डिवाइस पर अब उपलब्ध नहीं है।',
    cloudStorageFallback:
      '"{name}" इस डिवाइस पर सहेजा गया। बड़े फ़ाइलों को सिंक करने के लिए Firebase Console में Storage सक्षम करें।',
  },
  ar: {
    uploading: 'جارٍ رفع {name} ({percent}%)',
    cancelUpload: 'إلغاء الرفع',
    fileOver999MB: 'يتجاوز الملف "{name}" الحد الأقصى البالغ 999 ميجابايت.',
    uploadCancelled: 'تم إلغاء الرفع.',
    localDeviceTag: 'الجهاز',
    localFileMissing: 'هذا الملف المحلي لم يعد متوفرًا على هذا الجهاز.',
    cloudStorageFallback:
      'تم حفظ "{name}" على هذا الجهاز. فعّل Firebase Storage في Firebase Console لمزامنة الملفات الكبيرة.',
  },
  pt: {
    uploading: 'Enviando {name} ({percent}%)',
    cancelUpload: 'Cancelar envio',
    fileOver999MB: '"{name}" excede o limite de 999 MB.',
    uploadCancelled: 'Envio cancelado.',
    localDeviceTag: 'Local',
    localFileMissing: 'Este arquivo local não está mais disponível neste dispositivo.',
    cloudStorageFallback:
      '"{name}" salvo neste dispositivo. Ative o Firebase Storage no Firebase Console para sincronizar arquivos grandes.',
  },
  fr: {
    uploading: 'Envoi de {name} ({percent}%)',
    cancelUpload: 'Annuler l’envoi',
    fileOver999MB: '"{name}" dépasse la limite de 999 Mo.',
    uploadCancelled: 'Envoi annulé.',
    localDeviceTag: 'Appareil',
    localFileMissing: 'Ce fichier local n’est plus disponible sur cet appareil.',
    cloudStorageFallback:
      '"{name}" enregistré sur cet appareil. Activez Firebase Storage dans la console Firebase pour synchroniser les gros fichiers.',
  },
  de: {
    uploading: '{name} wird hochgeladen ({percent}%)',
    cancelUpload: 'Upload abbrechen',
    fileOver999MB: '"{name}" überschreitet das Limit von 999 MB.',
    uploadCancelled: 'Upload abgebrochen.',
    localDeviceTag: 'Gerät',
    localFileMissing: 'Diese lokale Datei ist auf diesem Gerät nicht mehr verfügbar.',
    cloudStorageFallback:
      '"{name}" auf diesem Gerät gespeichert. Aktiviere Firebase Storage in der Firebase Console für große Dateien.',
  },
  ja: {
    uploading: '{name} をアップロード中 ({percent}%)',
    cancelUpload: 'アップロードをキャンセル',
    fileOver999MB: '"{name}" は 999 MB の上限を超えています。',
    uploadCancelled: 'アップロードをキャンセルしました。',
    localDeviceTag: '端末',
    localFileMissing: 'このローカルファイルはこの端末に存在しません。',
    cloudStorageFallback:
      '"{name}" をこの端末に保存しました。大容量ファイルを同期するには Firebase Console で Storage を有効にしてください。',
  },
  ko: {
    uploading: '{name} 업로드 중 ({percent}%)',
    cancelUpload: '업로드 취소',
    fileOver999MB: '"{name}" 파일이 999 MB 제한을 초과합니다.',
    uploadCancelled: '업로드가 취소되었습니다.',
    localDeviceTag: '기기',
    localFileMissing: '이 로컬 파일은 현재 기기에 더 이상 없습니다.',
    cloudStorageFallback:
      '"{name}"이(가) 이 기기에 저장되었습니다. 대용량 파일 동기화를 위해 Firebase Console에서 Storage를 활성화하세요.',
  },
  ru: {
    uploading: 'Загрузка {name} ({percent}%)',
    cancelUpload: 'Отменить загрузку',
    fileOver999MB: 'Файл «{name}» превышает лимит 999 МБ.',
    uploadCancelled: 'Загрузка отменена.',
    localDeviceTag: 'Устройство',
    localFileMissing: 'Этот локальный файл больше недоступен на устройстве.',
    cloudStorageFallback:
      'Файл «{name}» сохранён на устройстве. Включите Firebase Storage в консоли Firebase для синхронизации крупных файлов.',
  },
};

export function getFileUploadLabels(lang: SupportedLang): FileUploadLabels {
  return FILE_UPLOAD_LABELS[lang] || FILE_UPLOAD_LABELS.en;
}
