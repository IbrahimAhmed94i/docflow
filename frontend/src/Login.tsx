import { useState, type FormEvent } from 'react'
import { ApiError } from './api'
import { useAuth } from './auth'
import { useI18n } from './i18n'

export default function Login() {
  const { login } = useAuth()
  const { t, toggle } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? t('login.wrong')
          : t('login.failed'),
      )
    } finally {
      setBusy(false)
    }
  }

  const field = {
    width: '100%',
    minHeight: 48,
    marginTop: 6,
    padding: '0 14px',
    background: 'var(--surface-2)',
    color: 'var(--text)',
    border: '1px solid var(--line)',
    borderRadius: 12,
    fontSize: 16,
  } as const

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <button
        type="button"
        onClick={toggle}
        style={{
          position: 'fixed',
          top: 16,
          insetInlineEnd: 16,
          minHeight: 44,
          padding: '0 16px',
          background: 'var(--surface-2)',
          color: 'var(--text)',
          border: 0,
          borderRadius: 999,
        }}
      >
        {t('lang.other')}
      </button>
      <form
        onSubmit={submit}
        style={{
          width: '100%',
          maxWidth: 400,
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 24,
          padding: 32,
        }}
      >
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700 }}>
          Doc<span style={{ color: 'var(--accent)' }}>Flow</span>
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, margin: '28px 0 6px' }}>
          {t('login.title')}
        </h1>
        <p style={{ color: 'var(--muted)', margin: '0 0 24px' }}>{t('login.sub')}</p>
        <label style={{ display: 'block' }}>
          {t('login.email')}
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={field}
          />
        </label>
        <label style={{ display: 'block', marginTop: 16 }}>
          {t('login.password')}
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={field}
          />
        </label>
        {error && (
          <p role="alert" style={{ color: 'var(--red)', margin: '16px 0 0' }}>
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          style={{
            width: '100%',
            minHeight: 52,
            marginTop: 24,
            background: 'var(--accent)',
            color: '#0b0c10',
            border: 0,
            borderRadius: 14,
            fontWeight: 700,
            fontSize: 16,
            opacity: busy ? 0.6 : 1,
          }}
        >
          {t('login.submit')}
        </button>
      </form>
    </main>
  )
}
