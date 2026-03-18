import { useState } from 'react'
import { FiCheck, FiCopy, FiThumbsDown, FiThumbsUp } from 'react-icons/fi'

function ChatMessage({ message, isAI = true }) {
  const [copied, setCopied] = useState(false)
  const [liked, setLiked] = useState(false)
  const [disliked, setDisliked] = useState(false)

  const copyToClipboard = async () => {
    try {
      if (!navigator?.clipboard?.writeText) return
      await navigator.clipboard.writeText(message)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const toggleLike = () => {
    setLiked((prev) => {
      const next = !prev
      if (next) setDisliked(false)
      return next
    })
  }

  const toggleDislike = () => {
    setDisliked((prev) => {
      const next = !prev
      if (next) setLiked(false)
      return next
    })
  }

  const actionBase =
    'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 ease-out'
  const subtle = 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
  const activeLike = 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200'
  const activeDislike = 'bg-rose-100 text-rose-700 ring-1 ring-rose-200'

  return (
    <div className="w-full">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm md:px-5 md:py-4">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 md:text-base">
          {message}
        </p>
      </div>

      {isAI && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyToClipboard}
            className={`${actionBase} ${subtle} ${
              copied ? 'bg-slate-900 text-white' : ''
            }`}
            aria-label="Copy message"
            title="Copy message"
          >
            {copied ? (
              <>
                <FiCheck className="h-4 w-4" />
                Copied
              </>
            ) : (
              <>
                <FiCopy className="h-4 w-4" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleLike}
            className={`${actionBase} ${liked ? activeLike : subtle}`}
            aria-label="Like"
            title="Like"
          >
            <FiThumbsUp className="h-4 w-4" />
            Like
          </button>

          <button
            type="button"
            onClick={toggleDislike}
            className={`${actionBase} ${disliked ? activeDislike : subtle}`}
            aria-label="Dislike"
            title="Dislike"
          >
            <FiThumbsDown className="h-4 w-4" />
            Dislike
          </button>
        </div>
      )}
    </div>
  )
}

export default ChatMessage
