import { create } from 'zustand'
import { apiClient, API_ENDPOINTS } from '../utils/apiConfiq'

const ACTIVE_CHAT_KEY = 'activeChatId'

const readActiveChatId = () => {
  try {
    return JSON.parse(localStorage.getItem(ACTIVE_CHAT_KEY) || 'null')
  } catch {
    return null
  }
}

const saveActiveChatId = (chatId) => {
  localStorage.setItem(ACTIVE_CHAT_KEY, JSON.stringify(chatId))
}

const normalizeSession = (session) => ({
  id: String(session.id),
  title: session.title || 'New chat',
  createdAt: session.createdAt || session.created_at || new Date().toISOString(),
  updatedAt: session.updatedAt || session.updated_at || new Date().toISOString(),
  messages: Array.isArray(session.messages)
    ? session.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt || message.created_at || new Date().toISOString(),
        feedback: message.feedback || null
      }))
    : [],
  messagesLoaded: Array.isArray(session.messages)
})

const mergeSession = (existing, incoming) => {
  if (!existing) return incoming
  return {
    ...existing,
    ...incoming,
    messages: incoming.messagesLoaded ? incoming.messages : existing.messages,
    messagesLoaded: existing.messagesLoaded || incoming.messagesLoaded
  }
}

const sortChats = (items) =>
  [...items].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))

export const useChatStore = create((set, get) => ({
  chats: [],
  activeChatId: readActiveChatId(),
  isChatsLoading: false,
  chatError: null,

  setActiveChatId: (chatId) => {
    const nextChatId = chatId ? String(chatId) : null
    saveActiveChatId(nextChatId)
    set({ activeChatId: nextChatId })
  },

  clearActiveChat: () => {
    saveActiveChatId(null)
    set({ activeChatId: null })
  },

  startNewChat: () => {
    saveActiveChatId(null)
    set({ activeChatId: null, chatError: null })
  },

  clearChats: () => {
    saveActiveChatId(null)
    set({ chats: [], activeChatId: null, chatError: null, isChatsLoading: false })
  },

  hydrateChats: async () => {
    set({ isChatsLoading: true, chatError: null })
    try {
      const { data } = await apiClient.get(API_ENDPOINTS.chatSessions)
      const incoming = Array.isArray(data?.sessions) ? data.sessions.map(normalizeSession) : []
      const existingMap = new Map(get().chats.map((chat) => [chat.id, chat]))

      const merged = incoming.map((chat) => mergeSession(existingMap.get(chat.id), chat))
      const sorted = sortChats(merged)

      let activeChatId = get().activeChatId
      if (activeChatId && !sorted.some((chat) => chat.id === activeChatId)) {
        activeChatId = null
        saveActiveChatId(null)
      }

      set({ chats: sorted, activeChatId, isChatsLoading: false, chatError: null })
      return true
    } catch (error) {
      const message = error?.response?.data?.message || 'Failed to load chats'
      set({ isChatsLoading: false, chatError: message })
      return false
    }
  },

  openChat: async (chatId) => {
    const targetId = String(chatId)
    get().setActiveChatId(targetId)

    const existing = get().chats.find((chat) => chat.id === targetId)
    if (existing?.messagesLoaded) {
      return true
    }

    try {
      const { data } = await apiClient.get(API_ENDPOINTS.chatSessionById(targetId))
      const detailed = normalizeSession(data?.session || {})
      detailed.messagesLoaded = true

      const current = get().chats
      const index = current.findIndex((chat) => chat.id === targetId)
      const nextChats =
        index === -1
          ? sortChats([detailed, ...current])
          : sortChats(current.map((chat) => (chat.id === targetId ? mergeSession(chat, detailed) : chat)))

      set({ chats: nextChats, chatError: null })
      return true
    } catch (error) {
      const message = error?.response?.data?.message || 'Failed to open chat'
      set({ chatError: message })
      return false
    }
  },

  createSession: async (title = 'New chat') => {
    try {
      const { data } = await apiClient.post(API_ENDPOINTS.chatSessions, { title })
      const created = normalizeSession(data?.session || {})
      created.messages = []
      created.messagesLoaded = true

      set((state) => ({
        chats: sortChats([created, ...state.chats.filter((chat) => chat.id !== created.id)]),
        activeChatId: created.id,
        chatError: null
      }))
      saveActiveChatId(created.id)
      return created
    } catch (error) {
      const message = error?.response?.data?.message || 'Failed to create chat'
      set({ chatError: message })
      return null
    }
  },

  addMessage: async (role, content) => {
    const cleanRole = String(role || '').trim().toLowerCase()
    const cleanContent = String(content || '')
    if (!['user', 'assistant', 'system'].includes(cleanRole) || !cleanContent.trim()) {
      return null
    }

    let chatId = get().activeChatId
    if (!chatId) {
      const created = await get().createSession(cleanRole === 'user' ? cleanContent.slice(0, 80) : 'New chat')
      if (!created) return null
      chatId = created.id
    }

    try {
      const { data } = await apiClient.post(API_ENDPOINTS.chatSessionMessages(chatId), {
        role: cleanRole,
        content: cleanContent
      })

      const returnedMessage = data?.message || {}
      const nextMessage = {
        id: returnedMessage.id,
        role: returnedMessage.role || cleanRole,
        content: returnedMessage.content || cleanContent,
        createdAt: returnedMessage.createdAt || new Date().toISOString(),
        feedback: returnedMessage.feedback || null
      }

      set((state) => {
        const nextChats = state.chats.map((chat) => {
          if (chat.id !== chatId) return chat
          return {
            ...chat,
            title: data?.title || chat.title,
            updatedAt: nextMessage.createdAt,
            messagesLoaded: true,
            messages: [...(Array.isArray(chat.messages) ? chat.messages : []), nextMessage]
          }
        })

        return { chats: sortChats(nextChats), activeChatId: chatId, chatError: null }
      })

      saveActiveChatId(chatId)
      return chatId
    } catch (error) {
      const message = error?.response?.data?.message || 'Failed to save message'
      set({ chatError: message })
      return null
    }
  },

  addLocalMessage: (chatId, role, content) => {
    const targetChatId = String(chatId || '')
    if (!targetChatId) return null

    const tempId = `temp-${Date.now()}-${Math.random().toString(16).slice(2)}`
    const createdAt = new Date().toISOString()
    const cleanRole = String(role || '').trim().toLowerCase()
    const cleanContent = String(content || '')

    set((state) => {
      const nextChats = state.chats.map((chat) => {
        if (chat.id !== targetChatId) return chat
        const nextMessages = [
          ...(Array.isArray(chat.messages) ? chat.messages : []),
          {
            id: tempId,
            role: cleanRole,
            content: cleanContent,
            createdAt,
            feedback: null,
            isTemp: true
          }
        ]
        return {
          ...chat,
          updatedAt: createdAt,
          messagesLoaded: true,
          messages: nextMessages
        }
      })

      return {
        chats: sortChats(nextChats),
        activeChatId: targetChatId,
        chatError: null
      }
    })

    return tempId
  },

  updateLocalMessage: (chatId, messageId, content) => {
    const targetChatId = String(chatId || '')
    const targetMessageId = String(messageId || '')
    if (!targetChatId || !targetMessageId) return

    set((state) => {
      const nextChats = state.chats.map((chat) => {
        if (chat.id !== targetChatId) return chat
        const nextMessages = (Array.isArray(chat.messages) ? chat.messages : []).map((message) =>
          String(message.id) === targetMessageId ? { ...message, content } : message
        )
        return { ...chat, messages: nextMessages }
      })
      return { chats: nextChats }
    })
  },

  finalizeMessage: async (chatId, messageId, role, content) => {
    const targetChatId = String(chatId || '')
    const targetMessageId = String(messageId || '')
    if (!targetChatId || !targetMessageId) return false

    try {
      const { data } = await apiClient.post(API_ENDPOINTS.chatSessionMessages(targetChatId), {
        role,
        content
      })

      const returnedMessage = data?.message || {}
      const nextMessage = {
        id: returnedMessage.id || targetMessageId,
        role: returnedMessage.role || role,
        content: returnedMessage.content || content,
        createdAt: returnedMessage.createdAt || new Date().toISOString(),
        feedback: returnedMessage.feedback || null
      }

      set((state) => {
        const nextChats = state.chats.map((chat) => {
          if (chat.id !== targetChatId) return chat
          const nextMessages = (Array.isArray(chat.messages) ? chat.messages : []).map((message) =>
            String(message.id) === targetMessageId ? nextMessage : message
          )
          return {
            ...chat,
            title: data?.title || chat.title,
            updatedAt: nextMessage.createdAt,
            messages: nextMessages
          }
        })
        return { chats: sortChats(nextChats), activeChatId: targetChatId, chatError: null }
      })

      return true
    } catch (error) {
      const message = error?.response?.data?.message || 'Failed to save message'
      set({ chatError: message })
      return false
    }
  },

  setFeedback: async (chatId, messageId, type) => {
    const targetChatId = String(chatId || '')
    const targetMessageId = String(messageId || '')
    if (!targetChatId || !targetMessageId) return false

    const previous = get()
      .chats.find((chat) => chat.id === targetChatId)
      ?.messages?.find((message) => String(message.id) === targetMessageId)?.feedback || null

    set((state) => {
      const nextChats = state.chats.map((chat) => {
        if (chat.id !== targetChatId) return chat
        const nextMessages = (Array.isArray(chat.messages) ? chat.messages : []).map((message) =>
          String(message.id) === targetMessageId ? { ...message, feedback: type || null } : message
        )
        return { ...chat, messages: nextMessages }
      })
      return { chats: nextChats }
    })

    try {
      await apiClient.post(API_ENDPOINTS.chatMessageFeedback(targetMessageId), { type })
      return true
    } catch (error) {
      set((state) => {
        const nextChats = state.chats.map((chat) => {
          if (chat.id !== targetChatId) return chat
          const nextMessages = (Array.isArray(chat.messages) ? chat.messages : []).map((message) =>
            String(message.id) === targetMessageId ? { ...message, feedback: previous } : message
          )
          return { ...chat, messages: nextMessages }
        })
        return { chats: nextChats, chatError: error?.response?.data?.message || 'Failed to update feedback' }
      })
      return false
    }
  },

  deleteChat: async (chatId) => {
    const targetChatId = String(chatId)
    const { activeChatId } = get()

    try {
      await apiClient.delete(API_ENDPOINTS.chatSessionById(targetChatId))

      const nextChats = get().chats.filter((chat) => chat.id !== targetChatId)
      const wasActive = activeChatId === targetChatId
      const nextActiveChatId = wasActive ? (nextChats[0]?.id || null) : activeChatId

      saveActiveChatId(nextActiveChatId)
      set({
        chats: sortChats(nextChats),
        activeChatId: nextActiveChatId,
        chatError: null
      })

      return { deleted: true, wasActive, nextActiveChatId }
    } catch (error) {
      const message = error?.response?.data?.message || 'Failed to delete chat'
      set({ chatError: message })
      return { deleted: false, wasActive: false, nextActiveChatId: activeChatId }
    }
  }
}))
