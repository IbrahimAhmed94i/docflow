// All calls to the backend go through /api (Vite forwards it to NestJS).
const BASE = '/api'
const KEY = 'docflow.tokens'

export type Tokens = { accessToken: string; refreshToken: string }

export function getTokens(): Tokens | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export function setTokens(tokens: Tokens | null) {
  if (tokens) localStorage.setItem(KEY, JSON.stringify(tokens))
  else localStorage.removeItem(KEY)
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let refreshing: Promise<boolean> | null = null

// Swaps the refresh token for a new pair. If several requests fail at once,
// they all wait for the same single refresh instead of each starting its own.
function refresh(): Promise<boolean> {
  const tokens = getTokens()
  if (!tokens) return Promise.resolve(false)
  refreshing ??= fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: tokens.refreshToken }),
  })
    .then(async (res) => {
      if (!res.ok) {
        setTokens(null)
        return false
      }
      const next = await res.json()
      setTokens({
        accessToken: next.accessToken,
        refreshToken: next.refreshToken ?? tokens.refreshToken,
      })
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

export async function api<T>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(init.headers)
  const tokens = getTokens()
  if (tokens) headers.set('Authorization', `Bearer ${tokens.accessToken}`)
  if (init.body && !(init.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }
  const res = await fetch(`${BASE}${path}`, { ...init, headers })

  // An expired access token: refresh once, then repeat the same request.
  if (res.status === 401 && retry && tokens && (await refresh())) {
    return api<T>(path, init, false)
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    const text = Array.isArray(body?.message) ? body.message.join(', ') : body?.message
    throw new ApiError(res.status, text ?? res.statusText)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}
