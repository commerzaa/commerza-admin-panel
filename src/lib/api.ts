import { getSession, setSession } from './session'

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export type Row = Record<string, unknown>
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

async function send(path: string, body: Row, method: 'GET' | 'POST') {
  const token = getSession()?.token
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (method === 'POST') headers['Content-Type'] = 'application/json'
  let res: Response
  try {
    res = await fetch(`${API_BASE}/admin${path}`, { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError('Cannot reach the API server.', 0)
  }
  if (res.status === 401 && token) setSession(null) // the router sends the user back to the login page
  if (!res.ok) {
    const payload = await res.json().catch(() => null)
    throw new ApiError(payload?.message || (res.status >= 500 && !payload ? 'Cannot reach the API server. Start commerza-web-api and try again.' : `Request failed (HTTP ${res.status}).`), res.status)
  }
  return res
}

/** Legacy "page not found" views are answered with HTTP 200 (a view or a redirect) when the action's catch block ran. */
function assertPage(data: Row) {
  const target = `${data?.view ?? ''} ${data?.redirect ?? ''}`
  if (/PageNotFound|page-not-found/i.test(target)) {
    throw new ApiError('The API could not load this page. Check that its database procedure exists.', 200)
  }
}

export async function call<T = unknown>(path: string, body: Row = {}, method: 'GET' | 'POST' = 'POST'): Promise<T> {
  const res = await send(path, body, method)
  if (!/json/.test(res.headers.get('content-type') ?? '')) throw new ApiError('The API returned an unexpected response.', res.status)
  return res.json()
}

export async function loadPage(path: string, params: Row): Promise<Row> {
  const data = await call<Row>(path, params)
  assertPage(data)
  return data
}

/** Posts the filter form with btnexel=Export Excel and saves the file the API sends. */
export async function exportExcel(path: string, params: Row) {
  const res = await send(path, { ...params, btnexel: 'Export Excel' }, 'POST')
  if (/json/.test(res.headers.get('content-type') ?? '')) {
    assertPage(await res.json())
    throw new ApiError('The API did not return an Excel file.', res.status)
  }
  const name = /filename="?([^";]+)/i.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'export.xls'
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Error occured. Please try later')
