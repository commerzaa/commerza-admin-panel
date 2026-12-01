// Replaces Session["Admin_User"] / Session["Admin_User_Menu"]. sessionStorage: ends with the tab, like the legacy session.
export type MenuRow = {
  mid: number; sid: number; MCID: number; CATGORYNAME: string | null; MAINACTUALTITLE: string | null; SUBACTUALTITLE: string | null
  mainMenuTitle: string | null; subMenuTitle: string | null; mainhref: string | null; subhref: string | null; aiClass: string | null
  isEdit: number; isDelete: number
}
export type Session = {
  token: string
  user: { Emp_LoginID?: string; Emp_Name?: string; Emp_Image?: string | null }
  menu: MenuRow[]
}

const KEY = 'commerza.admin.session'
let current: Session | null = null
try {
  current = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
} catch { /* unreadable: treat as logged out */ }

const listeners = new Set<() => void>()
export const getSession = () => current
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export function setSession(next: Session | null) {
  current = next
  if (next) sessionStorage.setItem(KEY, JSON.stringify(next))
  else sessionStorage.removeItem(KEY)
  listeners.forEach((fn) => fn())
}
