import type { Row } from './api'

/** Case-insensitive read: SQL Server names were case-insensitive and the Razor views rely on that. */
export function get(row: Row | null | undefined, name: string): unknown {
  if (!row) return undefined
  if (name in row) return row[name]
  const key = Object.keys(row).find((k) => k.toLowerCase() === name.toLowerCase())
  return key === undefined ? undefined : row[key]
}
export const str = (row: Row | null | undefined, name: string) => {
  const v = get(row, name)
  return v === null || v === undefined ? '' : String(v)
}
export const num = (row: Row | null | undefined, name: string) => Number(get(row, name) ?? 0) || 0
/** decimal.ToString("0.00") */
export const money = (row: Row | null | undefined, name: string) => num(row, name).toFixed(2)
export const truthy = (row: Row, name: string) => [true, 1, '1', 'true', 'True'].includes(get(row, name) as never)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const p2 = (n: number) => String(n).padStart(2, '0')
/** The API sends timestamps as UTC ("...Z"); the stored wall-clock time is India time (+05:30). Returns "yyyy-mm-ddThh:mm...". */
const wallClock = (raw: string) => {
  const t = /^\d{4}-\d\d-\d\dT.*Z$/.test(raw) ? Date.parse(raw) : NaN
  return Number.isNaN(t) ? raw : new Date(t + 330 * 60_000).toISOString()
}
/** Subset of DateTime.ToString(format) used by the views. */
export function date(row: Row, name: string, format: string) {
  const raw = wallClock(str(row, name))
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/.exec(raw)
  if (!m) return raw
  const [y, mo, d, h, mi] = [+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0)]
  const map: Record<string, string> = {
    yyyy: String(y), MMM: MONTHS[mo - 1], MM: p2(mo), dd: p2(d), HH: p2(h), hh: p2(h % 12 || 12), mm: p2(mi), tt: h < 12 ? 'AM' : 'PM',
  }
  return format.replace(/yyyy|MMM|MM|dd|HH|hh|mm|tt/g, (t) => map[t])
}
export const isMinDate = (row: Row, name: string) => /^1900-01-01/.test(wallClock(str(row, name)))
