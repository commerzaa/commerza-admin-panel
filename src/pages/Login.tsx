// Views/Login/Index.cshtml (GET/POST /aminlogin?tempurl=...)
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { call, errorText, type Row } from '../lib/api'
import { str } from '../lib/format'
import { getSession, setSession, subscribe, type MenuRow, type Session } from '../lib/session'
import { useStylesheets } from '../lib/useStylesheets'

const CSS = ['/Design/login.css', '/Design/bootstrap.css']
const TEMPURL = 'commerza.admin.tempurl'

export function Login() {
  const session = useSyncExternalStore(subscribe, getSession)
  const ready = useStylesheets(CSS)
  const navigate = useNavigate()
  const [query] = useSearchParams()
  // Remembered so that logout / session expiry returns to the same employee's login page, as the legacy redirect did.
  // VITE_DEFAULT_TEMPURL (or VITE_LOCAL_TEMPURL) lets a bare /aminlogin work without ?tempurl=... in dev and production.
  const fallbackTempurl =
    (import.meta.env.VITE_DEFAULT_TEMPURL as string | undefined) ||
    (import.meta.env.VITE_LOCAL_TEMPURL as string | undefined) ||
    ''
  const tempurl = query.get('tempurl') || sessionStorage.getItem(TEMPURL) || fallbackTempurl
  const [vb, setVb] = useState<Row | null>(null)
  const [message, setMessage] = useState('')
  const [loginIdInput, setLoginIdInput] = useState('')
  const [password, setPassword] = useState('')
  const [gaKey, setGaKey] = useState('')
  const [needsGa, setNeedsGa] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    if (tempurl) sessionStorage.setItem(TEMPURL, tempurl)
    call<Row>(`/aminlogin?tempurl=${encodeURIComponent(tempurl)}`, {}, 'GET').then(
      (d) => { if (alive) { setVb(d); document.title = `Welcome to ${str(d, 'CompanyName')} Admin Panel` } },
      (e) => { if (alive) { setVb({ view: '~/Views/Login/Index.cshtml' }); setMessage(errorText(e)) } },
    )
    return () => { alive = false }
  }, [tempurl])

  if (session) return <Navigate to="/AdminPanel/Dashboard" replace />
  if (!ready || !vb) return null
  if (/adminlogin/i.test(str(vb, 'view'))) return <div>Invalid Attemped</div>

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    const resolvedLoginId = str(vb, 'loginID') || loginIdInput.trim()
    if (!resolvedLoginId) {
      setMessage('Enter Login ID')
      setBusy(false)
      return
    }
    try {
      const d = await call<Row>('/aminlogin', {
        loginID: resolvedLoginId, password, TempUrl: tempurl || 'direct', ...(needsGa ? { AuthenticationCode: gaKey, IsGoogleAuthenticated: '1' } : {}),
      })
      if (typeof d.token === 'string') {
        setSession({ token: d.token, user: (d.Admin_User ?? {}) as Session['user'], menu: (d.Admin_User_Menu ?? []) as MenuRow[] })
        navigate('/AdminPanel/Dashboard', { replace: true })
        return
      }
      setMessage(str(d, 'Message') || (str(d, 'IsGoogleAuthenticated') === '1' ? '' : 'Login failed. Please try again.'))
      if (str(d, 'IsGoogleAuthenticated') === '1') setNeedsGa(true)
      else setPassword('')
    } catch (err) {
      setMessage(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page-wrp">
      <div className="login-header-logo-wrp"><img src="/Images/Admin-1.png" alt="Clusteroffer" /></div>
      <form onSubmit={submit}>
        <div className="inner-login-page" id="logindiv" style={{ display: 'block' }}>
          <h4 className="text-center">Welcome back,</h4>
          <p className="text-center">Please sign in to your account below.</p>
          {!str(vb, 'loginID') && (
            <div className="password-field mb-3">
              <input id="loginID" type="text" placeholder="Enter Login ID*" required autoComplete="username" value={loginIdInput}
                onChange={(e) => setLoginIdInput(e.target.value)} />
            </div>
          )}
          <div className="password-field" id="divpassword">
            <input id="password" type="password" placeholder="Enter Your Password*" required autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="password-field mt-3"><span style={{ color: 'red' }} role="alert">{message}</span></div>
          {needsGa && (
            <div className="password-field mt-3">
              <input type="password" placeholder="Enter the GA Key *" autoComplete="one-time-code" value={gaKey} onChange={(e) => setGaKey(e.target.value)} />
            </div>
          )}
        </div>
        <div className="recover-password-wrp text-center" id="divlogin" style={{ display: 'block' }}>
          <input type="submit" value="Login to Dashboard" className="btn btn-login ml-4" disabled={busy} />
        </div>
      </form>
    </div>
  )
}
