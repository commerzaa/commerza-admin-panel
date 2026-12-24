// The filter bar + table-new + pager shared by the AdminPanel list views.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { errorText, exportExcel, loadPage, type Row } from '../lib/api'
import { get, num, str } from '../lib/format'
import { paging, type Option } from '../lib/lists'
import { useLive, type Area } from '../lib/live'
import { showAlert } from '../lib/popup'
import { DateBox } from './DateBox'
import { Pager } from './Pager'

export type Filter = { name: string; label?: string; options?: Option[]; kind?: 'text' | 'date' | 'select'; numeric?: boolean; value?: string; hidden?: boolean }
export type Ctx = { vb: Row; rows: Row[]; reload: () => void }
export type Column = { head: ReactNode; cell: (row: Row, ctx: Ctx, index: number) => ReactNode; title?: string; width?: string; tdClass?: string; align?: 'center' }
export type Report = {
  title: string
  path: string
  wrapper?: string
  main?: Filter
  filters?: Filter[]
  inlineFilters?: boolean
  columns: Column[] | ((ctx: Ctx) => Column[])
  rowStyle?: (row: Row) => React.CSSProperties | undefined
  rowClass?: string
  after?: (row: Row, ctx: Ctx, index: number) => ReactNode
  footer?: (ctx: Ctx) => ReactNode
  empty?: string
  excel?: 'permission' | 'excelOnly' | 'none'
  excelParams?: Row
  /** Options that come with the page data, by filter name. */
  filterOptions?: (vb: Row) => Record<string, Option[]>
  pager?: boolean
  pageSizePicker?: boolean
  extra?: (ctx: Ctx) => ReactNode
  /** Reload the list when these areas change on the server (WebSocket, lib/live.ts). */
  live?: Area[]
}

const initial = (r: Report) => Object.fromEntries([r.main, ...(r.filters ?? [])].flatMap((f) => (f ? [[f.name, f.value ?? f.options?.[0]?.[0] ?? '']] : [])))

export function ReportPage({ report }: { report: Report }) {
  const [query] = useSearchParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const start = () => ({ ...initial(report), ...Object.fromEntries(query) })
  const [form, setForm] = useState<Record<string, string>>(start)
  const [request, setRequest] = useState<Row>(() => Object.fromEntries(query))
  const [data, setData] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [invalid, setInvalid] = useState('')
  const [selected, setSelected] = useState(-1)
  const [tick, setTick] = useState(0)
  const latest = useRef(0)
  const quiet = useRef(false)

  useEffect(() => { document.title = report.title }, [report.title])
  useEffect(() => { setForm(start()); setRequest(Object.fromEntries(query)) }, [search]) // eslint-disable-line
  useEffect(() => {
    const id = ++latest.current
    // A live reload (server said the data changed) keeps the rows on screen until the new ones arrive, also if it fails.
    const live = quiet.current
    quiet.current = false
    setSelected(-1) // rows may have moved
    if (!live) setError('')
    loadPage(report.path, request).then(
      (d) => { if (id === latest.current) { setData(d); setError('') } },
      (e) => { if (id === latest.current && !live) { setData(null); setError(errorText(e)) } },
    )
    return () => { latest.current++ }
  }, [report.path, request, tick])
  useLive(report.live, () => { quiet.current = true; setTick((t) => t + 1) })

  const vb = data ?? {}
  const rows = (Array.isArray(vb.Model) ? vb.Model : []) as Row[]
  const ctx: Ctx = { vb, rows, reload: () => setTick((t) => t + 1) }
  const columns = typeof report.columns === 'function' ? report.columns(ctx) : report.columns
  const pageSize = num(vb, 'dynamicpagging') || num(vb, 'GridPageSize')

  // btnsearch: search field and search value must be filled together
  const valid = () => {
    const names = (report.filters ?? []).map((f) => f.name)
    if (names.includes('SearchField') && names.includes('SearchValue')) {
      // Ewallet-statements and E-Wallet-Cr-Dr use SearchField for Dr/Cr, so the rule applies to SearchFields there
      const field = names.includes('SearchFields') ? 'SearchFields' : 'SearchField'
      const bad = form[field] && !form.SearchValue ? 'SearchValue' : form.SearchValue && !form[field] ? field : ''
      setInvalid(bad)
      if (bad) { setOpen(true); return false }
    }
    return true
  }
  const submit = (extra: Row = {}) => { if (valid()) { setRequest({ ...form, dynamicpagging: pageSize || '', ...extra }); setOpen(false) } }
  const reset = () => {
    setForm(initial(report)); setInvalid(''); setOpen(false)
    if (search) navigate(report.path, { replace: true })
    else setRequest({})
  }
  const excel = async () => {
    if (!valid()) return
    try { await exportExcel(report.path, { ...form, ...report.excelParams }) } catch (e) { showAlert(errorText(e)) }
  }

  const control = (f: Filter) => {
    const set = (v: string) => setForm((s) => ({ ...s, [f.name]: v }))
    const border = invalid === f.name ? { border: '1px solid red' } : undefined
    const value = form[f.name] ?? ''
    if (f.kind === 'date') return <DateBox name={f.name} value={value} placeholder={f.label ?? ''} onChange={set} />
    const options = report.filterOptions?.(vb)[f.name] ?? f.options
    if (options) {
      return (
        <select name={f.name} className="form-control" style={border} value={value} onChange={(e) => set(e.target.value)}>
          {options.map(([v, t], i) => <option key={i} value={v}>{t}</option>)}
        </select>
      )
    }
    return <input name={f.name} className="form-control" style={border} placeholder={f.label} value={value} autoComplete="off"
      onChange={(e) => set(f.numeric ? e.target.value.replace(/\D/g, '') : e.target.value)} />
  }
  const searchButton = <input type="submit" value="Search" className="v4-input-search btnsearch" />
  const visible = (report.filters ?? []).filter((f) => !f.hidden)
  const canExcel = report.excel !== 'none' && num(vb, 'excelactive') > 0 && (report.excel === 'excelOnly' || num(vb, 'isactive') === 1)

  return (
    <div className={report.wrapper}>
      {report.filters && (
        <form onSubmit={(e) => { e.preventDefault(); submit() }}>
          <div className="table-heaindg-grid row">
            <div className="col-md-12">
              <div className="right-table-heading">
                <div className="row">
                  {report.main && <div className="col-md-4"><div className="filter-search">{control(report.main)}</div></div>}
                  {report.inlineFilters
                    ? <>{visible.map((f) => <div className="col-md-2" key={f.name}>{control(f)}</div>)}
                      <div className="col-md-1"><input type="submit" value="Search" className="btn btn-success" /></div></>
                    : (
                      <div className="col-md-2">
                        <div className="filter-wrp">
                          <div className="filter" role="button" onClick={() => setOpen(!open)}>
                            <span className="filter-name">Filter</span> <i className="bx bx-filter-alt " />
                          </div>
                          <div className="all-filter dropdown-menu" style={{ display: open ? 'block' : 'none' }}>
                            {visible.map((f) => <div className="form-group" key={f.name}>{control(f)}</div>)}
                            {searchButton}
                          </div>
                        </div>
                      </div>
                    )}
                  <div className="col-md-1"><a href={report.path} className="btn btn-warning w-100" onClick={(e) => { e.preventDefault(); reset() }}>Reset</a></div>
                  <div className="col-md-2">
                    {canExcel && <input type="button" className="btn btn-success" value="Export Excel" onClick={excel} />}
                  </div>
                  {report.extra?.(ctx)}
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
      <div className="common-box-2">
        <div id="table-container">
          <div className="table-responsive">
            <table className="table-new" id="maintable">
              <thead>
                <tr>{columns.map((c, i) => <th key={i} title={c.title} style={{ width: c.width, textAlign: c.align }}>{c.head}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((row, i) => [
                  <tr key={i} className={`${report.rowClass ?? ''} ${selected === i ? 'Unpaid' : ''}`} style={report.rowStyle?.(row)} onClick={() => setSelected(i)}>
                    {columns.map((c, j) => <td key={j} className={c.tdClass} style={{ textAlign: c.align }}>{c.cell(row, ctx, i)}</td>)}
                  </tr>,
                  report.after?.(row, ctx, i),
                ])}
                {error && <tr><td colSpan={15} className="text-danger">{error}</td></tr>}
                {!data && !error && <tr><td colSpan={15}>Loading...</td></tr>}
                {data && rows.length === 0 && <tr><td colSpan={15}>{report.empty ?? 'No Record Found.'}</td></tr>}
                {data && report.footer?.(ctx)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {data && report.pager !== false && (
        <div className="divPaging">
          <Pager total={num(vb, 'TotalRecord')} pageSize={pageSize} perBlock={num(vb, 'NoPerPage')} current={num(vb, 'CurrentPage') || 1}
            go={(page) => setRequest({ ...request, dynamicpagging: pageSize || '', page })} />
          {report.pageSizePicker !== false && (
            <div className="pagination-selcet-dp">
              <select className="dynamicddl dynamicdropdown" value={paging.findIndex(([, t]) => t === str(vb, 'dynamicpagging'))}
                onChange={(e) => submit({ dynamicpagging: paging[+e.target.value][0] })}>
                <option value={-1} hidden />
                {paging.map(([, t], i) => <option key={i} value={i}>{t}</option>)}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export const col = (head: ReactNode, field: string, extra: Partial<Column> = {}): Column => ({ head, cell: (r) => str(r, field), ...extra })
export const amt = (head: ReactNode, field: string, extra: Partial<Column> = {}): Column => ({ head, cell: (r) => num(r, field).toFixed(2), ...extra })
export const has = (row: Row, field: string) => { const v = get(row, field); return v !== null && v !== undefined && v !== '' }
