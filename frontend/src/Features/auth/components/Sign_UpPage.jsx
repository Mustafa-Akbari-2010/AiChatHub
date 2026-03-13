import { useForm } from 'react-hook-form'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../../store/useUser'
import { useTheme } from '../../store/useTheme'
import { FiMoon, FiSun } from 'react-icons/fi'

function Sign_UpPage() {
  const navigate = useNavigate()
  const { register, handleSubmit } = useForm()
  const signup = useUser((state) => state.signup)
  const authError = useUser((state) => state.authError)
  const clearError = useUser((state) => state.clearError)
  const isAuthLoading = useUser((state) => state.isAuthLoading)
  const isAuthenticated = useUser((state) => state.isAuthenticated)

  const theme = useTheme((state) => state.theme)
  const toggleTheme = useTheme((state) => state.toggleTheme)

  const submit = async (data) => {
    await signup(data.FullName, data.Email, data.Password)
  }

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/home', { replace: true })
    }
  }, [isAuthenticated, navigate])

  return (
    <main className="app-shell flex h-screen items-center justify-center px-4 transition-colors">
      <div className="surface w-full max-w-md rounded-3xl p-7 shadow-[var(--shadow-strong)]">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Create Account</h1>
            <p className="mt-1 text-sm text-muted">Start a new workspace in seconds.</p>
          </div>
          <button
            onClick={toggleTheme}
            className="surface-strong flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-[var(--hover)]"
          >
            {theme === 'dark' ? <FiSun /> : <FiMoon />}
          </button>
        </div>

        {authError && (
          <p className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-sm text-red-400">
            {authError}
          </p>
        )}
        <div className="mb-4 flex flex-col gap-1">
          <label className="text-muted text-sm">Full Name</label>
          <input
            {...register('FullName', { required: true })}
            className="surface-strong h-11 rounded-xl px-4 text-sm outline-none focus:border-[var(--accent)]"
            placeholder="Enter Your Full Name"
            onFocus={clearError}
          />
        </div>

        <div className="mb-4 flex flex-col gap-1">
          <label className="text-muted text-sm">Email</label>
          <input
            {...register('Email', { required: true })}
            className="surface-strong h-11 rounded-xl px-4 text-sm outline-none focus:border-[var(--accent)]"
            placeholder="Enter Your Email"
            onFocus={clearError}
          />
        </div>

        <div className="mb-4 flex flex-col gap-1">
          <label className="text-muted text-sm">Password</label>
          <input
            type="password"
            {...register('Password', { required: true, minLength: 8 })}
            className="surface-strong h-11 rounded-xl px-4 text-sm outline-none focus:border-[var(--accent)]"
            placeholder="Enter Your Password"
            onFocus={clearError}
          />
        </div>

        <button
          className="btn-accent mt-1 h-11 w-full rounded-xl text-sm font-semibold transition-colors"
          onClick={handleSubmit(submit)}
          disabled={isAuthLoading}
        >
          {isAuthLoading ? 'Please wait...' : 'Sign Up'}
        </button>

        <p className="mt-3 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="text-[var(--accent)] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </main>
  )
}

export default Sign_UpPage
