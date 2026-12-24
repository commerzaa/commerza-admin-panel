// Live updates from the API WebSocket (commerza-web-api src/lib/live.js, path /ws).
// The API sends { type:'event', event:'panel.changed', data:{ area } } when a table behind an admin page changes
// (database/admin_live_triggers.sql there). Pages call useLive(areas, reload) and reload their data.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { getSession, subscribe as onSession } from './session'

/** Areas the API sends; one per group of tables (see admin_live_triggers.sql). */
export type Area = 'members' | 'kyc' | 'fund-requests' | 'wallet' | 'withdrawals' | 'cp-requests' | 'subscriptions' | 'tickets'
export type LiveStatus = 'off' | 'connecting' | 'live' | 'offline'

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const RELOAD_DELAY_MS = 800

function socketUrl() {
  const base = new URL(API_BASE || '/', window.location.href)
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
  base.pathname = '/ws'
  base.search = ''
  base.hash = ''
  return base.toString()
}

let ws: WebSocket | null = null
let token = ''
let status: LiveStatus = 'off'
let retryMs = 1000
let retryTimer: ReturnType<typeof setTimeout> | undefined
const statusListeners = new Set<() => void>()
const areaListeners = new Set<(area: string) => void>()

function setStatus(next: LiveStatus) {
  if (status === next) return
  status = next
  statusListeners.forEach((fn) => fn())
}

function disconnect() {
  clearTimeout(retryTimer)
  const old = ws
  ws = null
  token = ''
  if (old) { old.onclose = null; old.close(1000) }
  setStatus('off')
}

function connect() {
  const t = getSession()?.token
  if (!t) return disconnect()
  if (ws && token === t) return
  if (ws) {
    // New token for the same tab (signed in again): start over with it.
    const old = ws
    ws = null
    old.onclose = null
    old.close(1000)
  }
  clearTimeout(retryTimer)
  token = t
  setStatus('connecting')
  const sock = new WebSocket(socketUrl())
  ws = sock
  sock.onopen = () => sock.send(JSON.stringify({ type: 'auth', token: t }))
  sock.onmessage = (e) => {
    let msg: { type?: string; event?: string; data?: { area?: string } }
    try { msg = JSON.parse(String(e.data)) } catch { return }
    if (msg.type === 'ready') { retryMs = 1000; setStatus('live') }
    else if (msg.type === 'event' && msg.event === 'panel.changed' && msg.data?.area) {
      const area = msg.data.area
      areaListeners.forEach((fn) => fn(area))
    }
  }
  sock.onclose = (e) => {
    if (ws !== sock) return
    ws = null
    // 4001 token expired / logged out, 4003 not allowed: retrying with the same token cannot work.
    // (The next API call answers 401 and the layout sends the user to the login page.)
    if (e.code === 4001 || e.code === 4003) { token = ''; setStatus('off'); return }
    setStatus('offline')
    retryTimer = setTimeout(() => { token = ''; connect() }, retryMs)
    retryMs = Math.min(retryMs * 2, 30_000)
  }
}

// Follows the session: connects after login, disconnects on logout.
onSession(connect)
connect()
// A laptop waking up or the network coming back: try at once instead of waiting for the back-off.
window.addEventListener('online', () => { if (status === 'offline') { retryMs = 1000; token = ''; connect() } })

const subscribeStatus = (fn: () => void) => { statusListeners.add(fn); return () => { statusListeners.delete(fn) } }
export const useLiveStatus = () => useSyncExternalStore(subscribeStatus, () => status)

/**
 * Calls onChange (debounced) when one of the areas changes on the server. While the tab is hidden the reload waits
 * until it is shown again, so background tabs do not keep fetching. Also reloads once after the socket reconnects,
 * because updates sent while it was down were missed.
 */
export function useLive(areas: readonly Area[] | undefined, onChange: () => void) {
  const cb = useRef(onChange)
  cb.current = onChange
  const key = (areas ?? []).join(',')
  useEffect(() => {
    if (!key) return
    const wanted = new Set(key.split(','))
    let timer: ReturnType<typeof setTimeout> | undefined
    let waiting = false
    const fire = () => {
      if (document.hidden) { waiting = true; return }
      waiting = false
      cb.current()
    }
    const schedule = () => { clearTimeout(timer); timer = setTimeout(fire, RELOAD_DELAY_MS) }
    const onArea = (area: string) => { if (wanted.has(area)) schedule() }
    const onVisible = () => { if (!document.hidden && waiting) fire() }
    let dropped = false // offline since the last 'live': reload once it is back
    const onStatus = () => {
      if (status === 'offline') dropped = true
      else if (status === 'live' && dropped) { dropped = false; schedule() }
    }
    areaListeners.add(onArea)
    statusListeners.add(onStatus)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      areaListeners.delete(onArea)
      statusListeners.delete(onStatus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [key])
}
