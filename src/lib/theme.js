const STORAGE_KEY = 'theme';

export function getStoredTheme() {
  try {
    return ['light', 'system'].includes(localStorage.getItem(STORAGE_KEY))
      ? localStorage.getItem(STORAGE_KEY)
      : 'dark';
  } catch {
    return 'dark';
  }
}

export function storeTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage is blocked: the choice only lasts until the next page load
  }
}

export function applyTheme(theme) {
  const light =
    theme === 'light' ||
    (theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.bsTheme = light ? 'light' : 'dark';
}

// Runs before the first paint, so that light theme users don't see a dark flash
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${STORAGE_KEY}');if(t==='light'||(t==='system'&&matchMedia('(prefers-color-scheme: light)').matches))document.documentElement.dataset.bsTheme='light'}catch(e){}`;
