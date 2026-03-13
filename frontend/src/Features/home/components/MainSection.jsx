import { useEffect, useMemo, useRef, useState } from 'react'
import { FiArrowUp, FiMessageSquare } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { apiClient, API_ENDPOINTS } from '../../utils/apiConfiq'
import { useChatStore } from '../../store/useChatStore'
import ChatMessage from './ChatMessage'

const containsPersian = (value = '') => /[\u0600-\u06FF]/.test(value)

function MainSection() {
  const [text, setText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showTyping, setShowTyping] = useState(false)
  const [streamingMessageId, setStreamingMessageId] = useState(null)
  const [provider, setProvider] = useState('groq')

  const chats = useChatStore((state) => state.chats)
  const activeChatId = useChatStore((state) => state.activeChatId)
  const addMessage = useChatStore((state) => state.addMessage)
  const addLocalMessage = useChatStore((state) => state.addLocalMessage)
  const updateLocalMessage = useChatStore((state) => state.updateLocalMessage)
  const finalizeMessage = useChatStore((state) => state.finalizeMessage)
  const setFeedback = useChatStore((state) => state.setFeedback)
  const isChatsLoading = useChatStore((state) => state.isChatsLoading)
  const chatError = useChatStore((state) => state.chatError)
  const navigate = useNavigate()

  const scrollRef = useRef(null)
  const bottomRef = useRef(null)
  const textareaRef = useRef(null)
  const hasStreamedRef = useRef(false)

  const activeChat = useMemo(
    () => chats.find((chat) => chat.id === activeChatId) || null,
    [chats, activeChatId]
  )

  const messages = useMemo(() => activeChat?.messages || [], [activeChat])

  useEffect(() => {
    if (!textareaRef.current) return
    textareaRef.current.style.height = '0px'
    const next = Math.min(textareaRef.current.scrollHeight, 160)
    textareaRef.current.style.height = `${next}px`
  }, [text])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, isLoading])

  const streamTextByWords = async (textValue, onUpdate) => {
    const tokens = String(textValue || '').split(/(\s+)/)
    let current = ''
    for (const token of tokens) {
      current += token
      onUpdate(current)
      await new Promise((resolve) => setTimeout(resolve, 18))
    }
    return current
  }

  const fetchStreamedReply = async (payload, onChunk) => {
    const response = await fetch(`${apiClient.defaults.baseURL}${API_ENDPOINTS.aiChat}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    })

    if (!response.ok) {
      let message = 'AI request failed'
      try {
        const data = await response.json()
        message = data?.message || message
      } catch {
        const raw = await response.text()
        if (raw) message = raw
      }
      throw new Error(message)
    }

    const contentType = String(response.headers.get('content-type') || '')
    if (contentType.includes('text/event-stream') && response.body) {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let fullText = ''

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const data = trimmed.slice(5).trim()
          if (!data || data === '[DONE]') continue
          let chunk = data
          try {
            const parsed = JSON.parse(data)
            chunk = parsed?.delta || parsed?.reply || parsed?.content || ''
          } catch {
            // keep raw chunk
          }
          if (chunk) {
            fullText += chunk
            onChunk(fullText)
          }
        }
      }
      return fullText
    }

    const data = await response.json()
    const reply = String(data?.reply || '')
    return streamTextByWords(reply, onChunk)
  }

  const sendMessage = async () => {
    if (!text.trim() || isLoading) return

    const userText = text.trim()
    const currentMessages = messages
    setText('')
    const targetChatId = await addMessage('user', userText)
    if (!targetChatId) {
      return
    }
    if (targetChatId) {
      navigate(`/c/${targetChatId}`)
    }

    setIsLoading(true)
    setShowTyping(true)
    hasStreamedRef.current = false
    const tempMessageId = addLocalMessage(targetChatId, 'assistant', '')
    setStreamingMessageId(tempMessageId)

    try {
      if (provider === 'puter') {
        if (!window.puter?.auth || !window.puter?.ai) {
          throw new Error('Puter SDK is not loaded. Disable ad-blocker/VPN filter and refresh.')
        }

        if (!window.puter.auth.isSignedIn()) {
          try {
            await window.puter.auth.signIn()
          } catch {
            throw new Error('Puter sign-in failed. Allow popup and third-party cookies.')
          }
        }
        const res = await window.puter.ai.chat(userText)
        const responseText = String(res?.message?.content || '')
        await streamTextByWords(responseText, (next) => {
          if (!hasStreamedRef.current && next.trim()) {
            hasStreamedRef.current = true
            setShowTyping(false)
          }
          updateLocalMessage(targetChatId, tempMessageId, next)
        })
        await finalizeMessage(targetChatId, tempMessageId, 'assistant', responseText)
      } else {
        const history = currentMessages
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .slice(-12)
          .map((m) => ({ role: m.role, content: m.content }))

        const finalText = await fetchStreamedReply(
          {
            provider,
            prompt: userText,
            history
          },
          (next) => {
            if (!hasStreamedRef.current && next.trim()) {
              hasStreamedRef.current = true
              setShowTyping(false)
            }
            updateLocalMessage(targetChatId, tempMessageId, next)
          }
        )

        await finalizeMessage(targetChatId, tempMessageId, 'assistant', finalText)
      }
    } catch (error) {
      const backendMessage = error?.response?.data?.message
      const fallback = backendMessage || error?.message || 'Error while connecting to AI'
      updateLocalMessage(targetChatId, tempMessageId, fallback)
      await finalizeMessage(targetChatId, tempMessageId, 'assistant', fallback)
    } finally {
      setIsLoading(false)
      setShowTyping(false)
      setStreamingMessageId(null)
    }
  }

  return (
    <section className="flex h-full flex-1 flex-col bg-[var(--bg)]">
      <div className="flex h-14 items-center justify-between px-6">
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <FiMessageSquare className="text-[var(--accent)]" />
          <span>AI Chat</span>
        </div>
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="h-9 rounded-lg bg-transparent px-3 text-sm text-[var(--text)] outline-none transition-colors duration-150 hover:bg-[var(--hover)]"
        >
          <option value="puter">Puter</option>
          <option value="openai">OpenAI</option>
          <option value="gemini">Gemini</option>
          <option value="groq">Groq</option>
          <option value="deepseek">DeepSeek</option>
        </select>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto scroll-smooth">
        <div className="mx-auto flex w-full max-w-[840px] flex-col gap-8 px-6 py-8">
          {chatError && (
            <div className="w-full max-w-[760px] rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {chatError}
            </div>
          )}
          {messages.length === 0 ? (
            <div className="flex h-[55vh] items-center justify-center text-lg text-[var(--muted)]">
              {isChatsLoading ? 'Loading chats...' : 'Start a conversation'}
            </div>
          ) : (
            messages.map((message, index) => (
              <ChatMessage
                key={`${message.role}-${message.id || index}`}
                message={message}
                index={index}
                messages={messages}
                isStreaming={streamingMessageId && message.id === streamingMessageId}
                onFeedback={(type) => setFeedback(activeChatId, message.id, type)}
              />
            ))
          )}

          {isLoading && showTyping && (
            <div className="w-full max-w-[760px] px-1 text-sm text-[var(--muted)]">
              AI is typing...
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="sticky bottom-0 bg-[var(--bg)]/95 backdrop-blur">
        <div className="mx-auto w-full max-w-[840px] px-6 py-4">
          <div className="flex items-end gap-2 rounded-[28px] bg-[var(--panel)] px-3 py-2 shadow-[var(--shadow-strong)]">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              dir={containsPersian(text) ? 'rtl' : 'ltr'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  sendMessage()
                }
              }}
              placeholder="Write your message..."
              className="min-h-[42px] w-full resize-none bg-transparent px-3 py-2 text-sm text-[var(--text)] outline-none"
            />
            <button
              onClick={sendMessage}
              disabled={isLoading || !text.trim()}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-white transition-colors hover:bg-[var(--accent-strong)] disabled:opacity-50"
              aria-label="Send message"
            >
              <FiArrowUp />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default MainSection
