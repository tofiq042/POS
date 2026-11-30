import { ThemeMode, ThemeOption } from '../types';

export const THEME_STORAGE_KEY = 'batchelors_cafe_theme_v1';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'indigo',
    name: 'Modern Indigo (Default)',
    description: 'Clean light slate with crisp indigo & emerald accents',
    badgeBg: 'bg-indigo-600',
    previewColor: '#4f46e5',
  },
  {
    id: 'amber',
    name: 'Warm Espresso (Coffee Gold)',
    description: 'Rich dark espresso cafe canvas with gold & amber highlights',
    badgeBg: 'bg-amber-500',
    previewColor: '#f59e0b',
  },
  {
    id: 'dark',
    name: 'Midnight Obsidian (Dark)',
    description: 'Sleek dark zinc layout with neon emerald & blue indicators',
    badgeBg: 'bg-slate-800',
    previewColor: '#0f172a',
  },
  {
    id: 'emerald',
    name: 'Mint Fresh (Botanical)',
    description: 'Vibrant mint green accents with crisp light cards',
    badgeBg: 'bg-emerald-600',
    previewColor: '#059669',
  },
  {
    id: 'purple',
    name: 'Royal Velvet (Deep Violet)',
    description: 'Luxurious violet tone with rich warm gold highlights',
    badgeBg: 'bg-purple-600',
    previewColor: '#9333ea',
  },
];

export function getSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && ['indigo', 'amber', 'dark', 'emerald', 'purple'].includes(saved)) {
      return saved as ThemeMode;
    }
  } catch (e) {
    console.error('Failed to read theme from localStorage', e);
  }
  return 'indigo';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    applyThemeToDocument(theme);
  } catch (e) {
    console.error('Failed to save theme to localStorage', e);
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  document.documentElement.setAttribute('data-theme', theme);
}
