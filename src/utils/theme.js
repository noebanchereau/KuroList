export const THEME_MODES = [
  {
    id: 'dark',
    label: 'Sombre',
    desc: 'Bleu nuit moderne',
    previewBg: '#090C1B',
    previewCard: '#141936',
    previewText: '#F1F5F9',
    themeColor: '#090C1B',
  },
  {
    id: 'amoled',
    label: 'Noir Pur',
    desc: 'Idéal écran OLED',
    previewBg: '#000000',
    previewCard: '#0E0E14',
    previewText: '#FFFFFF',
    themeColor: '#000000',
  },
  {
    id: 'light',
    label: 'Clair',
    desc: 'Doux & lumineux',
    previewBg: '#F4F6FB',
    previewCard: '#FFFFFF',
    previewText: '#0F172A',
    themeColor: '#F4F6FB',
  },
  {
    id: 'system',
    label: 'Système',
    desc: 'Suit ton appareil',
    previewBg: 'linear-gradient(135deg, #090C1B 50%, #F4F6FB 50%)',
    previewCard: '#6366F1',
    previewText: '#FFFFFF',
    themeColor: null,
  },
];

export const THEME_ACCENTS = [
  {
    id: 'violet',
    label: 'Violet Néon',
    swatch: 'linear-gradient(135deg, #8B5CF6 0%, #06B6D4 100%)',
  },
  {
    id: 'ocean',
    label: 'Océan',
    swatch: 'linear-gradient(135deg, #3B82F6 0%, #06B6D4 100%)',
  },
  {
    id: 'crimson',
    label: 'Cramoisi',
    swatch: 'linear-gradient(135deg, #EF4444 0%, #F97316 100%)',
  },
  {
    id: 'emerald',
    label: 'Émeraude',
    swatch: 'linear-gradient(135deg, #10B981 0%, #06B6D4 100%)',
  },
  {
    id: 'sakura',
    label: 'Sakura',
    swatch: 'linear-gradient(135deg, #EC4899 0%, #A855F7 100%)',
  },
  {
    id: 'amber',
    label: 'Ambre',
    swatch: 'linear-gradient(135deg, #F59E0B 0%, #EF4444 100%)',
  },
];

export function resolveThemeMode(themeMode = 'dark') {
  if (themeMode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return 'dark';
  }
  return ['dark', 'light', 'amoled'].includes(themeMode) ? themeMode : 'dark';
}

export function applyThemeToDocument(themeMode = 'dark', themeAccent = 'violet') {
  if (typeof document === 'undefined') return;
  const resolved = resolveThemeMode(themeMode);
  const safeAccent = THEME_ACCENTS.some((a) => a.id === themeAccent) ? themeAccent : 'violet';
  const root = document.documentElement;

  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-accent', safeAccent);
  if (resolved === 'light') {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  } else {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute(
      'content',
      resolved === 'light' ? '#F4F6FB' : resolved === 'amoled' ? '#000000' : '#090C1B'
    );
  }
}
