import { useMemo } from 'react'
import MarkdownRenderer from './MarkdownRenderer'
import MessageActions from './MessageActions'

const containsPersian = (value = '') => /[\u0600-\u06FF]/.test(value)

const getMessageDirection = (message, index, messages) => {
  if (containsPersian(message.content)) return 'rtl'
  if (message.role === 'assistant') {
    const previousUserMessage = [...messages]
      .slice(0, index)
      .reverse()
      .find((item) => item.role === 'user')

    if (previousUserMessage && containsPersian(previousUserMessage.content)) {
      return 'rtl'
    }
  }

  return 'ltr'
}

function ChatMessage({
  message,
  index,
  messages,
  isStreaming,
  onFeedback
}) {
  const direction = useMemo(() => getMessageDirection(message, index, messages), [message, index, messages])
  const isUser = message.role === 'user'
  const canCopy = !isStreaming && String(message.content || '').trim().length > 0

  return (
    <div className={`w-full chat-fade-in ${isUser ? 'flex justify-end' : 'flex justify-start'}`}>
      <div className={`w-full max-w-[760px] ${isUser ? 'flex justify-end' : ''}`}>
        <div
          dir={direction}
          className={`group text-[15px] leading-7 ${
            isUser
              ? 'inline-flex max-w-[85%] rounded-[26px] bg-[var(--bubble-user)] px-5 py-3 text-[var(--text)] shadow-[0_1px_0_rgba(255,255,255,0.03)]'
              : 'w-full bg-transparent px-1 py-1 text-[var(--text)]'
          } ${direction === 'rtl' ? 'text-right' : 'text-left'}`}
        >
          {isUser ? (
            <span className="whitespace-pre-wrap break-words">{message.content}</span>
          ) : (
            <MarkdownRenderer content={message.content} />
          )}
        </div>
        {canCopy && (
          <div className={`mt-2 flex ${isUser ? 'justify-end' : 'justify-end'}`}>
            <MessageActions
              message={message}
              isUser={isUser}
              feedback={isUser ? null : message.feedback}
              onFeedback={isUser ? () => {} : onFeedback}
              showOnHover
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default ChatMessage
