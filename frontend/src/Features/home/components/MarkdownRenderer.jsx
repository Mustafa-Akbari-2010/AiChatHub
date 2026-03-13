import ReactMarkdown from 'react-markdown'
import CodeBlock from './CodeBlock'

const normalizeMarkdownLists = (input = '') => {
  const lines = String(input).replace(/\r\n/g, '\n').split('\n')
  const output = []
  let inCodeBlock = false
  let pending = []

  const isExplicitListLine = (line) => {
    const trimmed = line.trimStart()
    return /^[-*+•–—]\s+/.test(trimmed) || /^(\d+)[\).:-]\s+/.test(trimmed)
  }

  const isNonListMarkdownLine = (line) => {
    const trimmed = line.trimStart()
    return (
      /^#{1,6}\s+/.test(trimmed) ||
      /^>\s+/.test(trimmed) ||
      /^-{3,}$/.test(trimmed) ||
      /^\*{3,}$/.test(trimmed) ||
      /^_{3,}$/.test(trimmed)
    )
  }

  const normalizeExplicitList = (line) => {
    const trimmed = line.trimStart()
    const indent = line.slice(0, line.length - trimmed.length)
    if (/^[-*+•–—]\s+/.test(trimmed)) {
      return `${indent}- ${trimmed.replace(/^[-*+•–—]\s+/, '')}`
    }
    const match = trimmed.match(/^(\d+)[\).:-]\s+(.*)$/)
    if (match) {
      return `${indent}${match[1]}. ${match[2]}`
    }
    return line
  }

  const flushPending = () => {
    if (pending.length >= 2) {
      pending.forEach((line) => {
        const trimmed = line.trimStart()
        const indent = line.slice(0, line.length - trimmed.length)
        output.push(`${indent}- ${trimmed}`)
      })
    } else {
      output.push(...pending)
    }
    pending = []
  }

  for (const line of lines) {
    const trimmed = line.trim()
    const isFence = trimmed.startsWith('```')

    if (isFence) {
      flushPending()
      output.push(line)
      inCodeBlock = !inCodeBlock
      continue
    }

    if (inCodeBlock) {
      output.push(line)
      continue
    }

    if (trimmed === '') {
      flushPending()
      output.push(line)
      continue
    }

    if (isExplicitListLine(line)) {
      flushPending()
      output.push(normalizeExplicitList(line))
      continue
    }

    if (isNonListMarkdownLine(line)) {
      flushPending()
      output.push(line)
      continue
    }

    pending.push(line)
  }

  flushPending()
  return output.join('\n')
}

function MarkdownRenderer({ content }) {
  return (
    <div className="chat-markdown w-full">
      <ReactMarkdown components={{ code: CodeBlock }}>
        {normalizeMarkdownLists(content)}
      </ReactMarkdown>
    </div>
  )
}

export default MarkdownRenderer
