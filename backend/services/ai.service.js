const providers = ['openai', 'gemini', 'groq', 'deepseek', 'puter']
const providerTimeoutMs = Number(process.env.AI_PROVIDER_TIMEOUT_MS) || 45000
const maxPromptChars = Number(process.env.AI_MAX_PROMPT_CHARS) || 8000
const maxHistoryItems = Number(process.env.AI_MAX_HISTORY_ITEMS) || 20
const maxHistoryItemChars = Number(process.env.AI_MAX_HISTORY_ITEM_CHARS) || 8000

const shouldFallbackToGroq = (error) => {
  const msg = String(error?.message || '').toLowerCase()
  return (
    msg.includes('quota') ||
    msg.includes('insufficient balance') ||
    msg.includes('rate limit') ||
    msg.includes('resource exhausted') ||
    msg.includes('timed out') ||
    msg.includes('temporarily unavailable') ||
    msg.includes('overloaded')
  )
}

const parseProviderResponse = async (response) => {
  const raw = await response.text()
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return { message: raw }
  }
}

const fetchWithTimeout = async (url, options) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), providerTimeoutMs)

  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    const data = await parseProviderResponse(response)
    return { response, data }
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw Object.assign(new Error('Provider request timed out'), { code: 'PROVIDER_TIMEOUT' })
    }
    throw err
  } finally {
    clearTimeout(timeout)
  }
}

const normalizeHistory = (history) => {
  if (!Array.isArray(history)) return []
  return history
    .filter((m) => m && typeof m.content === 'string' && ['user', 'assistant', 'system'].includes(m.role))
    .slice(-maxHistoryItems)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, maxHistoryItemChars) }))
}

const chatOpenAICompatible = async ({ url, apiKey, model, prompt, history }) => {
  if (!apiKey) {
    throw Object.assign(new Error('Missing API key'), { code: 'MISSING_API_KEY' })
  }

  const messages = [...history, { role: 'user', content: prompt }]
  const { response, data } = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7
    })
  })
  if (!response.ok) {
    const message = data?.error?.message || data?.message || 'AI provider request failed'
    throw Object.assign(new Error(message), { code: 'PROVIDER_ERROR', status: response.status })
  }

  const reply = data?.choices?.[0]?.message?.content
  if (!reply) {
    throw Object.assign(new Error('No response content from provider'), { code: 'EMPTY_RESPONSE' })
  }

  return String(reply)
}

const chatGemini = async ({ apiKey, model, prompt, history }) => {
  if (!apiKey) {
    throw Object.assign(new Error('Missing API key'), { code: 'MISSING_API_KEY' })
  }

  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: prompt }] }
  ]

  const candidates = [model, 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'].filter(Boolean)
  let lastError = null

  for (const selectedModel of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`
    const { response, data } = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents })
    })

    if (response.ok) {
      const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n') || ''
      if (!reply) {
        throw Object.assign(new Error('No response content from Gemini'), { code: 'EMPTY_RESPONSE' })
      }
      return reply
    }

    const message = data?.error?.message || 'Gemini request failed'
    lastError = Object.assign(new Error(message), { code: 'PROVIDER_ERROR', status: response.status })

    const modelNotFound = response.status === 404 || /not found|not supported/i.test(message)
    if (!modelNotFound) {
      throw lastError
    }
  }

  throw lastError || Object.assign(new Error('Gemini request failed'), { code: 'PROVIDER_ERROR', status: 502 })
}

const generateChatReply = async ({ provider, prompt, history }) => {
  let reply = ''
  let finalProvider = provider

  if (provider === 'openai') {
    try {
      reply = await chatOpenAICompatible({
        url: 'https://api.openai.com/v1/chat/completions',
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        prompt,
        history
      })
    } catch (err) {
      if (!shouldFallbackToGroq(err)) throw err
      reply = await chatOpenAICompatible({
        url: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        prompt,
        history
      })
      finalProvider = 'groq'
    }
  } else if (provider === 'groq') {
    reply = await chatOpenAICompatible({
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      prompt,
      history
    })
  } else if (provider === 'deepseek') {
    try {
      reply = await chatOpenAICompatible({
        url: 'https://api.deepseek.com/chat/completions',
        apiKey: process.env.DEEPSEEK_API_KEY,
        model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
        prompt,
        history
      })
    } catch (err) {
      if (!shouldFallbackToGroq(err)) throw err
      reply = await chatOpenAICompatible({
        url: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        prompt,
        history
      })
      finalProvider = 'groq'
    }
  } else if (provider === 'gemini') {
    try {
      reply = await chatGemini({
        apiKey: process.env.GEMINI_API_KEY,
        model: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
        prompt,
        history
      })
    } catch (err) {
      if (!shouldFallbackToGroq(err)) throw err
      reply = await chatOpenAICompatible({
        url: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        prompt,
        history
      })
      finalProvider = 'groq'
    }
  }

  return { reply, provider: finalProvider, requestedProvider: provider }
}

module.exports = {
  providers,
  maxPromptChars,
  normalizeHistory,
  generateChatReply
}
