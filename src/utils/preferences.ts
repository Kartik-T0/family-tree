export type AppLanguage = 'en' | 'hi';
export type AppFontSize = 'sm' | 'md' | 'lg';
export type AppTheme = 'light' | 'dark';

export interface AppPreferences {
  language: AppLanguage;
  fontSize: AppFontSize;
  theme: AppTheme;
}

const PREFS_STORAGE_KEY = 'heirloom.preferences.v1';

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        language: parsed.language === 'hi' ? 'hi' : 'en',
        fontSize:
          parsed.fontSize === 'sm' || parsed.fontSize === 'lg' ? parsed.fontSize : 'md',
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { language: 'en', fontSize: 'md', theme: 'light' };
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage write errors
  }
}

export const TRANSLATIONS: Record<
  AppLanguage,
  {
    myTrees: string;
    sampleData: string;
    exitSample: string;
    clearTree: string;
    importBtn: string;
    exportBtn: string;
    fit: string;
    reset: string;
    all: string;
    newTree: string;
    settings: string;
    language: string;
    fontSize: string;
    small: string;
    medium: string;
    large: string;
    theme: string;
    light: string;
    dark: string;
  }
> = {
  en: {
    myTrees: 'My Trees',
    sampleData: 'Sample Data',
    exitSample: 'Exit Sample',
    clearTree: 'Clear Tree',
    importBtn: 'Import',
    exportBtn: 'Export',
    fit: 'Fit',
    reset: 'Reset',
    all: 'All',
    newTree: 'New Tree',
    settings: 'Preferences',
    language: 'Language',
    fontSize: 'Font Size',
    small: 'Small',
    medium: 'Medium',
    large: 'Large',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
  },
  hi: {
    myTrees: 'मेरे वृक्ष',
    sampleData: 'नमूना डेटा',
    exitSample: 'नमूना बंद करें',
    clearTree: 'वृक्ष साफ़ करें',
    importBtn: 'आयात',
    exportBtn: 'निर्यात',
    fit: 'फ़िट',
    reset: 'रीसेट',
    all: 'सभी',
    newTree: 'नया वृक्ष',
    settings: 'सेटिंग्स',
    language: 'भाषा',
    fontSize: 'फ़ॉन्ट आकार',
    small: 'छोटा',
    medium: 'मध्यम',
    large: 'बड़ा',
    theme: 'थीम',
    light: 'लाइट',
    dark: 'डार्क',
  },
};
