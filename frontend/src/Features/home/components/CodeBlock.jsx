import { useState } from 'react'
import { FiCheck, FiCopy } from 'react-icons/fi'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { useTheme } from '../../store/useTheme'

const copyText = async (text) => {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }

  const temp = document.createElement('textarea')
  temp.value = text
  temp.style.position = 'fixed'
  temp.style.opacity = '0'
  document.body.appendChild(temp)
  temp.focus()
  temp.select()
  document.execCommand('copy')
  document.body.removeChild(temp)
}

function CodeBlock({ inline, className, children, ...props }) {
  const [copied, setCopied] = useState(false)
  const codeText = Array.isArray(children) ? children.join('') : String(children)
  const normalizedCodeText = codeText.replace(/\n$/, '')
  const theme = useTheme((state) => state.theme)
  const syntaxTheme = theme === 'dark' ? oneDark : oneLight
  const language = String(className || '').replace('language-', '').trim()
  const label = language ? language : 'Code'

  if (inline) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    )
  }

  return (
    <div className="group relative my-3">
      <div className="mb-2 flex items-center justify-between text-xs text-[var(--muted)]">
        <span className="uppercase tracking-wide">{label}</span>
        <button
          onClick={async () => {
            try {
              await copyText(normalizedCodeText)
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1200)
            } catch {
              setCopied(false)
            }
          }}
          className="flex h-7 items-center gap-1 rounded-md bg-[var(--panel)] px-2 text-[11px] font-medium text-[var(--text)] opacity-0 transition-opacity duration-150 hover:bg-[var(--hover)] group-hover:opacity-100"
          aria-label="Copy code"
          title="Copy code"
        >
          {copied ? <FiCheck size={12} /> : <FiCopy size={12} />}
          <span>{copied ? 'Copied!' : 'Copy'}</span>
        </button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={syntaxTheme}
        PreTag="div"
        customStyle={{
          margin: 0,
          borderRadius: '0.95rem',
          background: 'color-mix(in srgb, var(--panel-strong) 85%, #000 15%)',
          padding: '0.95rem 1rem',
          border: '1px solid var(--border)',
          overflowX: 'auto'
        }}
        codeTagProps={{ style: { fontFamily: 'var(--mono, ui-monospace, SFMono-Regular, SF Mono, Menlo, monospace)' } }}
      >
        {normalizedCodeText}
      </SyntaxHighlighter>
    </div>
  )
}

export default CodeBlock
