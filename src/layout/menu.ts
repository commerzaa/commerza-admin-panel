import type { MenuRow } from '../lib/session'

export type MenuGroup = { mid: number; category: string | null; title: string; icon: string; items: MenuRow[] }

/** "~/AdminPanel/X" -> "/AdminPanel/X" */
export const toPath = (href: string | null | undefined) => `/${(href ?? '').trim().replace(/^~?\/*/, '')}`

/** Pages kept out of the sidebar and menu search. They still open by link (the Dashboard KYC Summary uses this one). */
const HIDDEN = ['/adminpanel/member-kyc-list']

/** Same walk as _AdminPanelLayout.cshtml: a group per change of mid, a header per change of MCID. */
export function groupMenu(rows: MenuRow[]): MenuGroup[] {
  const out: MenuGroup[] = []
  let mid = 0
  let cid = 0
  for (const r of rows) {
    if (mid === r.mid || !r.MAINACTUALTITLE) continue
    mid = r.mid
    out.push({
      mid: r.mid, title: r.MAINACTUALTITLE, icon: r.aiClass ?? '', category: r.MCID !== cid ? r.CATGORYNAME : null,
      items: rows.filter((m) => m.mid === r.mid && m.sid > 0 && !HIDDEN.includes(clean(toPath(m.subhref)))),
    })
    cid = r.MCID
  }
  return out
}

const clean = (p: string) => p.toLowerCase().split('?')[0].replace(/\/+$/, '')

/** The layout sends the user to the Dashboard when a page is not in their menu. */
export function isAllowed(pathname: string, rows: MenuRow[]) {
  const here = clean(pathname)
  const cashbackReportRoute = /^\/adminpanel\/cashback-(transfer-report|member-report|transfer-detail\/\d+|member-detail\/\d+)$/.test(here)
  return here === '/adminpanel/dashboard' || cashbackReportRoute
    || rows.some((r) => [r.subhref, r.mainhref].some((h) => h && clean(toPath(h)) === here))
}
