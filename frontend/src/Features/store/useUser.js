import { create } from 'zustand'
import { apiClient, API_ENDPOINTS } from '../utils/apiConfiq'
import { useChatStore } from './useChatStore'

const USER_KEY = 'currentUser'

const normalizeUser = (user) => {
  if (!user) {
    return null
  }

  return {
    id: user.id,
    name: user.name || user.full_name || user.fullName || '',
    email: user.email
  }
}

const saveSession = (user) => {
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

const clearSession = () => {
  localStorage.removeItem(USER_KEY)
}

export const useUser = create((set) => ({
  currentUser: JSON.parse(localStorage.getItem(USER_KEY) || 'null'),
  isAuthenticated: Boolean(localStorage.getItem(USER_KEY)),
  authError: null,
  authInfo: null,
  isAuthLoading: false,

  clearError: () => set({ authError: null, authInfo: null }),

  signup: async (name, email, password) => {
    try {
      const normalizedEmail = String(email || '').trim().toLowerCase()
      set({ isAuthLoading: true, authError: null, authInfo: null })

      const { data } = await apiClient.post(API_ENDPOINTS.authSignup, {
        name,
        email: normalizedEmail,
        password
      })

      const user = normalizeUser(data.user)
      saveSession(user)

      set({
        currentUser: user,
        isAuthenticated: true,
        isAuthLoading: false,
        authError: null,
        authInfo: null
      })

      return true
    } catch (error) {
      const message = error?.response?.data?.message || 'Signup failed'
      set({ authError: message, isAuthLoading: false, authInfo: null })
      return false
    }
  },

  login: async (email, password) => {
    try {
      const normalizedEmail = String(email || '').trim().toLowerCase()
      set({ isAuthLoading: true, authError: null, authInfo: null })

      const { data } = await apiClient.post(API_ENDPOINTS.authLogin, {
        email: normalizedEmail,
        password
      })

      const user = normalizeUser(data.user)
      saveSession(user)

      set({
        currentUser: user,
        isAuthenticated: true,
        isAuthLoading: false,
        authError: null,
        authInfo: null
      })

      return true
    } catch (error) {
      const message = error?.response?.data?.message || 'Invalid email or password'
      set({
        authError: message,
        isAuthLoading: false,
        authInfo: null
      })
      return false
    }
  },

  hydrateAuth: async () => {
    const storedUser = localStorage.getItem(USER_KEY)
    if (!storedUser) {
      useChatStore.getState().clearChats()
      set({ currentUser: null, isAuthenticated: false })
      return
    }

    try {
      const { data } = await apiClient.get(API_ENDPOINTS.authMe)
      const user = normalizeUser(data.user)
      localStorage.setItem(USER_KEY, JSON.stringify(user))
      set({ currentUser: user, isAuthenticated: true, authError: null, authInfo: null })
    } catch {
      clearSession()
      useChatStore.getState().clearChats()
      set({ currentUser: null, isAuthenticated: false, authError: null, authInfo: null })
    }
  },

  logout: async () => {
    try {
      await apiClient.post(API_ENDPOINTS.authLogout)
    } catch {
      // Ignore logout errors to avoid blocking UI.
    }
    clearSession()
    useChatStore.getState().clearChats()
    set({
      currentUser: null,
      isAuthenticated: false,
      authError: null,
      authInfo: null,
      isAuthLoading: false
    })
  }
}))
