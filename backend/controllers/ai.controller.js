const { providers, maxPromptChars, normalizeHistory, generateChatReply } = require('../services/ai.service')

const chat = async (req, res) => {
  try {
    const provider = String(req.body?.provider || '').trim().toLowerCase()
    const prompt = String(req.body?.prompt || '').trim()
    const history = normalizeHistory(req.body?.history)

    if (!providers.includes(provider)) {
      return res.status(400).json({ message: 'Invalid provider' })
    }
    if (!prompt) {
      return res.status(400).json({ message: 'prompt is required' })
    }
    if (prompt.length > maxPromptChars) {
      return res.status(400).json({ message: `prompt is too long (max ${maxPromptChars} chars)` })
    }
    if (provider === 'puter') {
      return res.status(400).json({ message: 'For puter provider use client-side puter SDK' })
    }

    const result = await generateChatReply({ provider, prompt, history })
    return res.status(200).json({
      provider: result.provider,
      requestedProvider: result.requestedProvider,
      reply: result.reply
    })
  } catch (err) {
    console.error(err)
    if (err.code === 'MISSING_API_KEY') {
      return res.status(500).json({ message: 'Provider API key is missing in backend environment' })
    }
    if (err.code === 'PROVIDER_TIMEOUT') {
      return res.status(504).json({ message: err.message })
    }
    if (err.code === 'PROVIDER_ERROR') {
      return res.status(502).json({ message: err.message })
    }
    return res.status(500).json({ message: 'AI chat failed' })
  }
}

module.exports = { chat }
