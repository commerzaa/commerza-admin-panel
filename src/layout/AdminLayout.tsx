// Views/Shared/_AdminPanelLayout.cshtml
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { call } from '../lib/api'
import { useLiveStatus } from '../lib/live'
import { PopupHost } from '../lib/popup'
import { getSession, setSession, subscribe, type MenuRow } from '../lib/session'
import { useStylesheets } from '../lib/useStylesheets'
import { groupMenu, isAllowed, toPath } from './menu'

const CSS = ['/Design/bootstrap.css', '/Design/boxicons.min.css', '/Design/outer.css', '/Design/all-inner.css', '/Design/alert.css',
  '/Design/dashboard.css', '/Content/jquery.datetimepicker.css']
const LIVE_COLOR = { off: '#adb5bd', connecting: '#FDAC41', live: '#39DA8A', offline: '#FF5B5C' } as const
const LIVE_TITLE = {
  off: 'Live updates are off', connecting: 'Connecting for live updates...',
  live: 'Live: lists update by themselves when data changes', offline: 'Live updates disconnected, reconnecting...',
} as const
const lastPart = (p: string) => p.split('?')[0].split('/').pop()!.toLowerCase()

export function AdminLayout() {
  const session = useSyncExternalStore(subscribe, getSession)
  const live = useLiveStatus()
  const ready = useStylesheets(CSS)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const groups = useMemo(() => groupMenu(session?.menu ?? []), [session])
  const [openMid, setOpenMid] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const [user, setUser] = useState(false)
  const [search, setSearch] = useState(false)
  const [term, setTerm] = useState('')

  const active = useMemo(() => {
    for (const g of groups) for (const i of g.items) if (lastPart(toPath(i.subhref)) === lastPart(pathname)) return { g, i }
    return null
  }, [groups, pathname])
  useEffect(() => {
    if (active) setOpenMid(active.g.mid)
    setUser(false)
  }, [active, pathname])

  useEffect(() => {
    if (!session || session.menu.length > 0) return
    let alive = true
    call<{ Admin_User_Menu?: MenuRow[] }>('/Login/Menu', {}, 'GET').then(
      (d) => {
        if (alive && Array.isArray(d?.Admin_User_Menu) && d.Admin_User_Menu.length > 0) {
          setSession({ ...session, menu: d.Admin_User_Menu })
        }
      },
      () => { /* keep existing session if refresh fails */ },
    )
    return () => { alive = false }
  }, [session])

  if (!session) return <Navigate to="/aminlogin" replace />
  if (!isAllowed(pathname, session.menu)) return <Navigate to="/AdminPanel/Dashboard" replace />
  if (!ready) return null

  const logout = async () => {
    try { await call('/secure-admin-login-dhiDTo5ScKAHxD9kgDRERA/logout') } catch { /* the local session ends either way */ }
    setSession(null)
    navigate('/aminlogin', { replace: true })
  }
  const closeSearch = () => { setSearch(false); setTerm('') }
  const q = term.trim().toLowerCase()
  const hits = q ? groups.flatMap((g) => g.items).filter((i) => (i.subMenuTitle ?? '').toLowerCase().includes(q)).slice(0, 8) : []

  return (
    <section className="vbox AdminVbox">
      <header>
        <div className={`header-left-side${collapsed ? ' active' : ''}`} />
        <div className="header-right-side">
          <div className="iner-left-header" />
          <div className="iner-right-header">
            <ul className="right-side-top-nav">
              <li title={LIVE_TITLE[live]}>
                <span className="nav-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#6c757d' }}>
                  <span aria-hidden style={{ width: 8, height: 8, borderRadius: '50%', background: LIVE_COLOR[live] }} />{live === 'live' ? 'Live' : live === 'off' ? '' : 'Offline'}
                </span>
              </li>
              <li><a role="button" aria-label="Full screen" onClick={() => document.documentElement.requestFullscreen?.()}><i className="ficon bx bx-fullscreen" /></a></li>
              <li><a role="button" aria-label="Search" className="nav-link-search" onClick={() => setSearch(true)}><i className="ficon bx bx-search" /></a></li>
              <li>
                <a role="button" className="user-wrp-top" onClick={() => setUser(!user)}>
                  <div className="user-nav-none">
                    <span className="user-name">{session.user.Emp_LoginID}</span>
                    <span className="user-status">{session.user.Emp_Name}</span>
                  </div>
                  <span><img className="round" src="/EmployeeImage/avatar.jpg" alt="avatar" height="40" width="40" /></span>
                  <i className="bx bx-chevron-down" />
                </a>
                <div className="dropdown-menu1 " id="demo" style={{ display: user ? 'block' : 'none' }}>
                  <a role="button" onClick={logout}><i className="bx bx-power-off " />Logout</a>
                </div>
              </li>
            </ul>
          </div>
          <div className="search-bar" style={{ display: search ? 'flex' : 'none' }}>
            <div className="search-input-icon"><i className="bx bx-search " /></div>
            <input className="input" type="text" placeholder="Explore First..." value={term} onChange={(e) => setTerm(e.target.value)} />
            <div className="search-input-close" onClick={closeSearch}><i className="bx bx-x" /></div>
            {hits.length > 0 && (
              <div className="dropdown-menu show" style={{ display: 'block', top: '100%', left: 0 }}>
                {hits.map((h) => <Link key={h.sid} className="dropdown-item" to={toPath(h.subhref)} onClick={closeSearch}>{h.subMenuTitle}</Link>)}
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="route-section">
        <div className={`menu-l${collapsed ? ' widh-collapse' : ''}`}>
          <div className="logo-wrp">
            <Link to="/AdminPanel/Dashboard" className="big-logo"><img src="/commerzaa-logo.png" alt="Commerzaa" style={{ background: '#fff', padding: '4px 10px', borderRadius: 8, maxHeight: 40 }} /></Link>
            <Link to="/AdminPanel/Dashboard" className="small"><img src="/favicon.jpg" alt="Commerzaa" style={{ borderRadius: 6 }} /></Link>
            <div id="toggle" role="button" aria-label="Toggle menu" onClick={() => setCollapsed(!collapsed)}>
              <i className="bx bx-disc" /><div className="one" /><div className="two" /><div className="three" />
            </div>
          </div>
          <div className="menu-wrp">
            <Link to="/AdminPanel/Dashboard" className="menu-open actived">
              <span className="icon-for-link "><i className="bx bx-tachometer" /></span><span className="dashocard-text">Dashboard</span>
            </Link>
            {groups.map((g) => {
              const isOpen = openMid === g.mid
              return (
                <div className="menu-list" key={g.mid}>
                  {g.category !== null && <div className="menu-header">{g.category}</div>}
                  <div className={`wrp-link${isOpen ? ' active' : ''}`}>
                    <a title={g.title} href="#" className="menu-open" onClick={(e) => { e.preventDefault(); setOpenMid(isOpen ? 0 : g.mid) }}>
                      <span className="icon-for-link"><i className={g.icon} /></span><span className="dashocard-text">{g.title}</span>{' '}
                      <span className="arrow-icon"><i className="bx bx-chevron-up" /></span>
                    </a>
                    {g.items.length > 0 && (
                      <ul className="link-list" style={{ display: isOpen ? 'block' : 'none' }}>
                        {g.items.map((i) => {
                          const on = active?.i === i ? 'active' : ''
                          return (
                            <li key={i.sid} title={i.SUBACTUALTITLE ?? ''} className={on}>
                              <Link to={toPath(i.subhref)} className={on}>
                                <i className="bx bx-right-arrow-alt" /><span className="inner-menu-name">{i.subMenuTitle}</span>
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <div className={`inner-left-section${collapsed ? ' active' : ''}`}>
          {active && (
            <div className="breadcrumb-sec">
              <div className="breadcrumb-wrapper">
                <ol className="breadcrumb ">
                  <li className="breadcrumb-item"><Link to="/AdminPanel/Dashboard"><i className="bx bx-home-alt" /></Link></li>
                  <li><i className="bx bx-chevron-right" /></li>
                  <li className="Main_Menu_name">{active.g.title}</li>
                </ol>
              </div>
              <h5 className="breadcumb-heading5 active Show_menu_name">{active.i.subMenuTitle}</h5>
            </div>
          )}
          <Outlet />
        </div>
      </div>
      <PopupHost />
    </section>
  )
}
