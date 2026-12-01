// Binary_Tree, Level_Tree2, Auto_Matrix_Tree, Auto_PurchaseTree and Auto_RePurchaseTree: one expand-on-click tree, five configurations.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Modal } from '../components/Modal'
import { call, errorText, loadPage, type Row } from '../lib/api'
import { num, str, truthy } from '../lib/format'
import { showAlert } from '../lib/popup'
import { useStylesheets } from '../lib/useStylesheets'

export type TreeConfig = {
  title: string
  path: string
  controller: string
  css: string
  wrapper: string
  binary?: boolean
  upline?: boolean
  placeholder: string
  /** text shown on the root and on child nodes */
  rootText: (r: Row) => string
  text: (r: Row) => string
  /** user name sent to GetUserdetails */
  key: (r: Row) => string
  details: (r: Row) => ReactNode
}

const status = (r: Row) => (r.STATUS === undefined ? 'MEMSTATUS' : 'STATUS')
const image = (r: Row) => {
  if (str(r, 'USERNAME').toUpperCase() === 'VACANT') return '/Images/grey-user.png'
  const active = truthy(r, 'ACTIVE')
  return `/Images/${!truthy(r, status(r)) ? 'blackimage' : active ? 'greenimage' : 'redimage'}.png`
}
const vacant = (r: Row) => str(r, 'USERNAME').toUpperCase() === 'VACANT'
const hasChildren = (r: Row, cfg: TreeConfig) => (cfg.binary
  ? str(r, 'LEFTID').length > 1 || str(r, 'RIGHTID').length > 1
  : (num(r, 'Downlinecount') || num(r, 'NoOfChild')) > 0)

const table = (r: Row, rows: [string, string][]) => (
  <table className="table-new"><tbody>{rows.map(([label, field]) => <tr key={label}><td>{label}</td><td>{str(r, field)}</td></tr>)}</tbody></table>
)
const levelDetails = (r: Row) => (
  <table className="table-new"><tbody>
    <tr><td>Name (Username)</td><td>{str(r, 'Name')}({str(r, 'USERNAME')})</td></tr>
    {([['Emailid', 'EMAILID'], ['Sponsor', 'SPONSOR'], ['Activation Date', 'Activationdate'], ['Registration Date', 'Regdate'], ['Self BV', 'PBV'],
      ['Total Direct', 'TotalDirectCount'], ['Total Downline', 'TotalReferralCount']] as const).map(([l, f]) => <tr key={l}><td>{l}</td><td>{str(r, f)}</td></tr>)}
  </tbody></table>
)
const purchaseDetails = (r: Row) => table(r, [['Name', 'Membername'], ['Username', 'USERNAME'], ['Mobile', 'MOBILE'], ['Emailid', 'EMAILID'], ['Registration Date', 'Regdate'],
  ['Activation Date', 'Activationdate'], ['Total Direct', 'TotalDirectCount'], ['Total Downline', 'TotalReferralCount']])
const binaryDetails = (r: Row) => (
  <>
    <h5>Member Information</h5>
    {table(r, [['Name', 'NAME'], ['Sponsor', 'SPUSERNAME'], ['Registration on', 'REGDATE'], ['Activated on', 'DOC'], ['Paid BV', 'PAIDBV'], ['Self BV', 'PBV'], ['Flush BV', 'FLUSHBV']])}
    <h5 className="mt-4">Business Information</h5>
    <table className="table-new"><tbody>
      <tr><td>Particular</td><td>Left</td><td>Right</td></tr>
      {/* the C# names are misleading: ...DEACTIVECOUNT / ...ACTIVECOUNT are the active counts, ...COUNT the inactive ones */}
      {([['Total Business', 'TOTAL_LPV', 'TOTAL_RPV'], ['Direct Business', 'DLBV', 'DRBV'], ['Current Business', 'CURRENT_LPV', 'CURRENT_RPV'],
        ['Active Member', 'TOTALLEFTDEACTIVECOUNT', 'TOTALRIGHTACTIVECOUNT'], ['Inactive Member', 'TOTALLEFTCOUNT', 'TOTALRIGHTCOUNT'],
        ['Total Member', 'TOTALLEFTMEMBER', 'TOTALRIGHTMEMBER']] as const).map(([l, a, b]) => <tr key={l}><td>{l}</td><td>{str(r, a)}</td><td>{str(r, b)}</td></tr>)}
    </tbody></table>
  </>
)

function Node({ row, cfg, root, auto, trail, onInfo }: { row: Row; cfg: TreeConfig; root?: boolean; auto: number; trail: string[]; onInfo: (r: Row) => void }) {
  const [children, setChildren] = useState<Row[] | null>(null)
  const loading = useRef(false)
  const id = str(row, 'RegNo')
  const expand = useCallback(async () => {
    if (loading.current || !id || id === '0' || trail.includes(id)) return
    loading.current = true
    try { setChildren(await call<Row[]>(`/${cfg.controller}/Gettreeview`, { RegNo: id })) } catch (e) { loading.current = false; showAlert(errorText(e)) }
  }, [cfg.controller, id, trail])
  useEffect(() => { if (auto > 0 && !loading.current) expand() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const label = root ? cfg.rootText(row) : cfg.text(row)
  const span = Math.max((children?.length ?? 1) * 2, 2)
  return (
    <table id="tree_div" cellPadding={0} cellSpacing={0} style={{ border: 0, margin: '0 auto' }}>
      <tbody>
        <tr className="node-cells">
          <td className="node-cell position-relative" colSpan={span}>
            <div className="node cursor-pointer">
              <a role="button" tabIndex={0} aria-label={`Expand ${label}`} onClick={expand} onKeyDown={(e) => { if (e.key === 'Enter') expand() }}>
                <img className="tree_icon mb-0" src={image(row)} alt="" />
                <span className="imgdowns" title="View Downline"><i className={`bx bxs-down-arrow-circle ${hasChildren(row, cfg) && !children ? '' : 'visibilty-hidden'}`} /></span>
                {cfg.binary && !root && <span>{num(row, 'SIDE') === 1 ? '(L)' : '(R)'}</span>}
              </a>
              <div className="line down" />
              <div className="username cursor-pointer" title={label} onClick={() => { if (!vacant(row)) onInfo(row) }}>
                <i className="bx bxs-info-circle" /> <span>{label}</span>
                {cfg.binary && (
                  <div className="tree-hover-dv">
                    <table className="table tbl-tree-hover"><tbody>
                      <tr><th>Name: {str(row, 'NAME')}</th><th>Sponsor: {str(row, 'SPUSERNAME')}</th></tr>
                      <tr><td>Left Business</td><td>{num(row, 'TOTAL_LPV').toFixed(0)}</td></tr>
                      <tr><td>Right Business</td><td>{num(row, 'TOTAL_RPV').toFixed(0)}</td></tr>
                    </tbody></table>
                  </div>
                )}
              </div>
            </div>
          </td>
        </tr>
        {children && children.length > 0 && (
          <>
            <tr><td colSpan={span}><div className="line down" /></td></tr>
            <tr className="trspace">
              {children.flatMap((_, i) => [
                <td key={`l${i}`} className={`line left${i > 0 ? ' top' : ''}`}>&nbsp;</td>,
                <td key={`r${i}`} className={`line right${i < children.length - 1 ? ' top' : ''}`}>&nbsp;</td>,
              ])}
            </tr>
            <tr className="trcontainer">
              {children.map((c, i) => (
                <td className="node-container" colSpan={2} key={`${str(c, 'RegNo')}-${i}`}>
                  <Node row={c} cfg={cfg} auto={auto - 1} trail={[...trail, id]} onInfo={onInfo} />
                </td>
              ))}
            </tr>
          </>
        )}
      </tbody>
    </table>
  )
}

export function TreePage({ cfg }: { cfg: TreeConfig }) {
  const ready = useStylesheets([`/Design/views/${cfg.css}.css`])
  const [username, setUsername] = useState('')
  const [request, setRequest] = useState<Row>({})
  const [data, setData] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [info, setInfo] = useState<Row | null>(null)

  useEffect(() => {
    let alive = true
    document.title = cfg.title
    setError('')
    loadPage(cfg.path, request).then((d) => { if (alive) setData(d) }, (e) => { if (alive) { setData(null); setError(errorText(e)) } })
    return () => { alive = false }
  }, [cfg, request])

  const rows = (Array.isArray(data?.Model) ? data.Model : []) as Row[]
  const parent = str(data, 'ParentId')
  const search = (e: FormEvent) => { e.preventDefault(); setRequest(username.trim() ? { username: username.trim() } : {}) }
  const details = async (r: Row) => {
    try {
      const d = await call<Row[]>(`/${cfg.controller}/GetUserdetails`, { username: cfg.key(r) })
      if (d.length) setInfo(d[0])
      else showAlert('No details found for this member.')
    } catch (e) { showAlert(errorText(e)) }
  }
  if (!ready) return null

  return (
    <div className="content-area">
      <div className="form-wrapper" id="myDiv">
        <div className="table-heaindg-grid mb-2"><div className="right-table-heading"><div className="row align-items-center">
          <div className="col-md-6">
            <form onSubmit={search}><div className="row">
              <div className="col-md-8"><input type="text" id="username" name="username" placeholder={cfg.placeholder} className="form-control" value={username} onChange={(e) => setUsername(e.target.value)} /></div>
              <div className="col-md-2"><input type="submit" value="Search" className="v4-input-search btnsearch" id="btnSearch" /></div>
              {cfg.upline && (
                <div className="col-md-2">
                  <input type="button" value="Upline" className="v4-input-search btnsearch" disabled={!parent} onClick={() => { setUsername(''); setRequest({ parentid: parent }) }} />
                </div>
              )}
            </div></form>
          </div>
          {cfg.binary && (
            <div className="col-md-6">
              <ul className="list-inline indicate-color-cls">
                {[['grey-cls', 'Vacant'], ['black', 'Block'], ['green', 'Active'], ['Red', 'Inactive']].map(([c, t]) => <li className={c} key={c}><figure /><h3>{t}</h3></li>)}
              </ul>
            </div>
          )}
        </div></div></div>
        <div className={cfg.wrapper}><div className="table-responsive">
          {error && <p className="text-danger p-3">{error}</p>}
          {data && rows.length === 0 && <p className="p-3">No Record Found.</p>}
          {rows.map((r) => <Node key={`${str(r, 'RegNo')}|${JSON.stringify(request)}`} row={r} cfg={cfg} root auto={cfg.binary ? 3 : 1} trail={NONE} onInfo={details} />)}
        </div></div>
      </div>
      {info && <Modal title={<>Details For <span>{str(info, 'USERNAME')}</span></>} onClose={() => setInfo(null)}>{cfg.details(info)}</Modal>}
    </div>
  )
}
const NONE: string[] = []

const P = '/AdminPanel/'
const user = (r: Row) => str(r, 'USERNAME')
// In the matrix trees `Name` is the first name on the root and the user name on child nodes.
const name = (r: Row) => str(r, 'Name')
const userOrName = (r: Row) => user(r) || name(r)

export const trees: TreeConfig[] = [
  { title: 'Binary Tree', path: P + 'MyCommunity-Matrix', controller: 'Binary_Tree', css: 'Binary_Tree', wrapper: 'binery-tree_wrp', binary: true, upline: true, placeholder: 'Username',
    rootText: user, text: user, key: user, details: binaryDetails },
  { title: 'Level Tree 2', path: P + 'Level-Tree2', controller: 'Level_Tree2', css: 'Level_Tree2', wrapper: 'bineruy_level_two', upline: true, placeholder: 'Username',
    rootText: user, text: user, key: user, details: levelDetails },
  { title: 'Auto Matrix Tree', path: P + 'Auto-Matrix-Tree', controller: 'Auto_Matrix_Tree', css: 'Auto_Matrix_Tree', wrapper: 'auto_metrix_tree', placeholder: 'usename',
    rootText: name, text: name, key: userOrName, details: levelDetails },
  { title: 'Auto Purchase Tree', path: P + 'auto-purchase-tree', controller: 'Auto_PurchaseTree', css: 'Auto_PurchaseTree', wrapper: 'auto_metrix_tree', placeholder: 'usename',
    rootText: user, text: name, key: userOrName, details: purchaseDetails },
  { title: 'Auto Repurchase Tree', path: P + 'auto-repurchase-tree', controller: 'Auto_RePurchaseTree', css: 'Auto_PurchaseTree', wrapper: 'auto_metrix_tree', placeholder: 'usename',
    rootText: user, text: name, key: userOrName, details: purchaseDetails },
]
