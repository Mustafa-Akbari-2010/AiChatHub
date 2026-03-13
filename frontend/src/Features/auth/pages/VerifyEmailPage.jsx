import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiClient, API_ENDPOINTS } from '../../utils/apiConfiq'

function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('Enter your email and the 6-digit verification code.')
  const [email, setEmail] = useState(searchParams.get('email') || '')
  const [code, setCode] = useState(searchParams.get('code') || '')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const token = searchParams.get('token')
  const redirectedStatus = searchParams.get('status')
  const redirectedMessage = searchParams.get('message')

  const stateClassName = useMemo(() => {
    if (status === 'verified' || status === 'already_verified') {
      return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
    }
    if (status === 'loading') {
      return 'text-[var(--muted)] bg-[var(--panel)] border-[var(--border)]'
    }
    return 'text-red-400 bg-red-500/10 border-red-500/30'
  }, [status])

  useEffect(() => {
    if (redirectedStatus) {
      setStatus(redirectedStatus)
      setMessage(redirectedMessage || (redirectedStatus === 'verified' ? 'Email verified successfully.' : 'Verification result received.'))
      return
    }

    if (!token) {
      return
    }

    const verify = async () => {
      try {
        setStatus('loading')
        setMessage('Verifying your email...')
        const { data } = await apiClient.get(API_ENDPOINTS.authVerifyEmail, { params: { token } })
        setStatus('verified')
        setMessage(data?.message || 'Email verified successfully.')
      } catch (error) {
        setStatus('error')
        setMessage(error?.response?.data?.message || 'Email verification failed.')
      }
    }

    verify()
  }, [redirectedMessage, redirectedStatus, token])

  const verifyByCode = async () => {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const normalizedCode = String(code || '').trim()

    if (!normalizedEmail || !normalizedCode) {
      setStatus('error')
      setMessage('Email and verification code are required.')
      return
    }

    try {
      setIsSubmitting(true)
      setStatus('loading')
      setMessage('Verifying your email...')
      const { data } = await apiClient.post(API_ENDPOINTS.authVerifyEmailCode, {
        email: normalizedEmail,
        code: normalizedCode
      })
      setStatus('verified')
      setMessage(data?.message || 'Email verified successfully.')
    } catch (error) {
      setStatus('error')
      setMessage(error?.response?.data?.message || 'Email verification failed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="app-shell flex h-screen items-center justify-center px-4">
      <section className="surface w-full max-w-md rounded-3xl p-7 shadow-[var(--shadow-strong)]">
        <h1 className="text-2xl font-semibold tracking-tight">Email Verification</h1>
        <p className={`mt-4 rounded-xl border px-3 py-2 text-sm ${stateClassName}`}>{message}</p>

        {!token && status !== 'verified' && (
          <div className="mt-4 space-y-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="surface-strong h-11 w-full rounded-xl px-4 text-sm outline-none focus:border-[var(--accent)]"
            />
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit code"
              className="surface-strong h-11 w-full rounded-xl px-4 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              onClick={verifyByCode}
              disabled={isSubmitting}
              className="btn-accent h-10 w-full rounded-xl text-sm font-semibold disabled:opacity-60"
            >
              {isSubmitting ? 'Please wait...' : 'Verify Code'}
            </button>
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <Link
            to="/login"
            className="btn-accent h-10 rounded-xl px-4 inline-flex items-center justify-center text-sm font-semibold"
          >
            Go to Login
          </Link>
          <Link
            to="/home"
            className="surface-strong h-10 rounded-xl px-4 inline-flex items-center justify-center text-sm"
          >
            Back to Home
          </Link>
        </div>
      </section>
    </main>
  )
}

export default VerifyEmailPage
