import { useState } from 'react'
import { FiCheck, FiCopy, FiThumbsDown, FiThumbsUp } from 'react-icons/fi'

const copyText = async (text) => {
  if (!navigator?.clipboard?.writeText) {
    throw new Error('Clipboard API not available')
  }
  await navigator.clipboard.writeText(text)
}

function MessageActions({
  message,
  isUser,
  feedback,
  onFeedback,
  showOnHover = true
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await copyText(message.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }

  const containerClass = `flex items-center justify-end gap-2 ${
    showOnHover ? 'opacity-0 transition-opacity duration-150 group-hover:opacity-100' : ''
  }`
  const isLiked = feedback === 'like'
  const isDisliked = feedback === 'dislike'

  return (
    <div className={containerClass}>
      <button
        onClick={handleCopy}
        className="flex h-7 items-center gap-1 rounded-md bg-[var(--panel)] px-2 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--hover)]"
        aria-label="Copy message"
        title="Copy message"
      >
        {copied ? <FiCheck size={12} /> : <FiCopy size={12} />}
        {isUser && <span>{copied ? 'Copied!' : 'Copy'}</span>}
      </button>

      {!isUser && (
        <>
          <button
            onClick={() => onFeedback(isLiked ? null : 'like')}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              isLiked
                ? 'bg-[var(--hover)] text-[var(--accent)]'
                : 'bg-[var(--panel)] text-[var(--text)] hover:bg-[var(--hover)]'
            }`}
            aria-label="Like"
            title="Like"
          >
            <FiThumbsUp size={12} />
          </button>
          <button
            onClick={() => onFeedback(isDisliked ? null : 'dislike')}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              isDisliked
                ? 'bg-[var(--hover)] text-[var(--accent)]'
                : 'bg-[var(--panel)] text-[var(--text)] hover:bg-[var(--hover)]'
            }`}
            aria-label="Dislike"
            title="Dislike"
          >
            <FiThumbsDown size={12} />
          </button>
        </>
      )}
    </div>
  )
}

export default MessageActions
