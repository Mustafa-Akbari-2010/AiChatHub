import { create } from 'zustand'

const THEME_KEY = 'appTheme'

const readTheme = () => {
  const stored = localStorage.getItem(THEME_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return 'dark'
}

const applyTheme = (theme) => {
  document.documentElement.setAttribute('data-theme', theme)
}

export const useTheme = create((set, get) => ({
  theme: readTheme(),

  initTheme: () => {
    const theme = get().theme
    applyTheme(theme)
  },

  setTheme: (theme) => {
    const next = theme === 'light' ? 'light' : 'dark'
    localStorage.setItem(THEME_KEY, next)
    applyTheme(next)
    set({ theme: next })
  },

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem(THEME_KEY, next)
    applyTheme(next)
    set({ theme: next })
  }
}))
