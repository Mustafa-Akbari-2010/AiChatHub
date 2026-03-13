import axios from 'axios'

const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  'https://ai-preoject.onrender.com'

const API_BASE_URL = String(rawBaseUrl).replace(/\/+$/, '')

export const API_ENDPOINTS = {
  authSignup: '/api/auth/signup',
  authLogin: '/api/auth/login',
  authLogout: '/api/auth/logout',
  authMe: '/api/auth/me',
  aiChat: '/ai/chat',
  chatSessions: '/chat/sessions',
  chatSessionById: (chatId) => `/chat/sessions/${chatId}`,
  chatSessionMessages: (chatId) => `/chat/sessions/${chatId}/messages`,
  chatMessageFeedback: (messageId) => `/chat/messages/${messageId}/feedback`
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json'
  },
  withCredentials: true
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem('currentUser')
      localStorage.removeItem('activeChatId')
    }
    return Promise.reject(error)
  }
)

export default {
  baseURL: API_BASE_URL,
  endpoints: API_ENDPOINTS,
  client: apiClient
}
