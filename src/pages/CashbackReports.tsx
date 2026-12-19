import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { call, errorText } from '../lib/api'

const P = '/AdminPanel/'
const fmtMoney = (value: unknown) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtDate = (value: unknown) => {
  if (!value) return '—'
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-IN')
}
const statusLabel = (target: string) => target === 'member_wallet'
  ? 'Credited to member'
  : target === 'admin_cg100001'
    ? 'Redirected to company'
    : 'Pair cap flushed'

type Pagination = { page: number; limit: number; total: number; totalPages: number }
type Settlement = {
  id: number
  settlementDate: string
  pairDate: string | null
  memberRegno: number
  memberLoginId: string
  memberName: string
  pairsMatched: number
  pairAmount: number
  payoutTarget: string
  recipientLoginId: string
  flushedPairs: number
  historyFound: boolean
  amountMismatch: boolean
  pairsMismatch: boolean
  flushedMismatch: boolean
  statusMismatch: boolean
  pairIncomeMismatch: boolean
}
type Member = {
  regno: number
  loginId: string
  memberName: string
  payoutCount: number
  pairsMatched: number
  totalCashback: number
  firstCashbackDate: string | null
  lastCashbackDate: string | null
  walletBalance: number
  walletDebits: number
  recordedPairIncome: number
  expectedPairIncome: number
  pairIncomeMismatch: boolean
}

function useReport<T>(path: string, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    setData(null)
    setLoading(true)
    setError('')
    call<T>(path, {}, 'GET').then(
      (result) => { if (active) setData(result) },
      (reason) => { if (active) setError(errorText(reason)) },
    ).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  // Dependencies are supplied by each report page to match its query string.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { data, error, loading }
}

function PageStatus({ loading, error }: { loading: boolean; error: string }) {
  if (loading) return <div className="common-box1 p-3">Loading cashback report…</div>
  if (error) return <div className="common-box1 p-3 text-danger" role="alert">{error}</div>
  return null
}

function Pager({ pagination, onPage }: { pagination: Pagination; onPage: (page: number) => void }) {
  if (pagination.totalPages <= 1) return null
  return (
    <div className="d-flex justify-content-between align-items-center mt-3">
      <small className="text-muted">{pagination.total} records · Page {pagination.page} of {pagination.totalPages}</small>
      <div className="d-flex align-items-center">
        <button className="btn btn-sm btn-outline-primary mr-1" disabled={pagination.page <= 1} onClick={() => onPage(pagination.page - 1)}>Previous</button>
        <button className="btn btn-sm btn-outline-primary" disabled={pagination.page >= pagination.totalPages} onClick={() => onPage(pagination.page + 1)}>Next</button>
      </div>
    </div>
  )
}

function FilterBar({ search, setSearch, fromDate, setFromDate, toDate, setToDate }: {
  search: string; setSearch: (value: string) => void
  fromDate: string; setFromDate: (value: string) => void
  toDate: string; setToDate: (value: string) => void
}) {
  return (
    <div className="d-flex flex-wrap align-items-center mb-3">
      <input className="form-control mr-2 mb-2" style={{ maxWidth: 250 }} placeholder="Search member or login ID" value={search} onChange={(e) => setSearch(e.target.value)} />
      <label className="mr-2 mb-2">From <input className="form-control d-inline-block ml-1" style={{ width: 150 }} type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></label>
      <label className="mr-2 mb-2">To <input className="form-control d-inline-block ml-1" style={{ width: 150 }} type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} /></label>
    </div>
  )
}

export function CashbackTransferReport() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ page: String(page), limit: '25' })
  if (search.trim()) params.set('search', search.trim())
  if (status) params.set('status', status)
  if (fromDate) params.set('fromDate', fromDate)
  if (toDate) params.set('toDate', toDate)
  const path = `${P}Cashback-Transfer-Report?${params}`
  const { data, error, loading } = useReport<{
    summary: { totalRecords: number; totalPairs: number; memberPaid: number; redirected: number; flushedPairs: number; ledgerIssues: number; pairIncomeIssues: number }
    settlements: Settlement[]
    pagination: Pagination
  }>(path, [path])

  const changeFilter = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1) }
  return (
    <section className="panel"><div className="panel-body container-fluid">
      <div className="d-flex justify-content-between align-items-center flex-wrap mb-3">
        <div><h4>Cashback Transfer Audit</h4><p className="text-muted mb-0">Daily binary pair payouts compared with pair-date history and the member income wallet.</p></div>
        <Link className="btn btn-outline-primary" to={`${P}Cashback-Member-Report`}>Member cashback report</Link>
      </div>
      <PageStatus loading={loading} error={error} />
      {data && <>
        <div className="row mb-3">
          {[
            ['Member cashback transferred', fmtMoney(data.summary.memberPaid)],
            ['Redirected to company', fmtMoney(data.summary.redirected)],
            ['Pair transactions', String(data.summary.totalRecords)],
            ['Settlement ledger flags', String(data.summary.ledgerIssues)],
            ['Member pair-income mismatches', String(data.summary.pairIncomeIssues)],
          ].map(([label, value]) => <div className="col-md-3 mb-2" key={label}><div className="common-box1 p-3 h-100"><small className="text-muted">{label}</small><h5 className="mb-0 mt-1">{value}</h5></div></div>)}
        </div>
        <div className="common-box1 p-3">
          <FilterBar search={search} setSearch={changeFilter(setSearch)} fromDate={fromDate} setFromDate={changeFilter(setFromDate)} toDate={toDate} setToDate={changeFilter(setToDate)} />
          <div className="d-flex flex-wrap align-items-center mb-3">
            <label className="mb-2">Payout status <select className="form-control d-inline-block ml-2" style={{ width: 210 }} value={status} onChange={(e) => changeFilter(setStatus)(e.target.value)}>
              <option value="">All settlements</option><option value="credited">Credited to member</option><option value="redirected">Redirected</option><option value="flushed">Flushed</option>
            </select></label>
            <small className="text-muted ml-md-3 mb-2">Wallet debits share the income wallet and are not attributed to cashback alone.</small>
          </div>
          <div className="table-responsive">
            <table className="table table-hover">
              <thead><tr><th>ID</th><th>Settlement / Pair date</th><th>Member</th><th>Pairs</th><th>Amount</th><th>Payout</th><th>Audit</th><th /></tr></thead>
              <tbody>
                {data.settlements.map((row) => {
                  const issue = !row.historyFound || row.amountMismatch || row.pairsMismatch || row.flushedMismatch || row.statusMismatch || row.pairIncomeMismatch
                  return <tr key={row.id}>
                    <td>#{row.id}</td>
                    <td>{fmtDate(row.settlementDate)}<small className="d-block text-muted">Pair: {fmtDate(row.pairDate)}</small></td>
                    <td><Link to={`${P}Cashback-Member-Detail/${row.memberRegno}`}>{row.memberName || row.memberLoginId}<small className="d-block text-muted">{row.memberLoginId}</small></Link></td>
                    <td>{row.pairsMatched}{row.flushedPairs ? <small className="d-block text-warning">{row.flushedPairs} flushed</small> : null}</td>
                    <td>{fmtMoney(row.pairAmount)}</td>
                    <td>{statusLabel(row.payoutTarget)}<small className="d-block text-muted">{row.recipientLoginId}</small></td>
                    <td><span className={issue ? 'text-danger font-weight-bold' : 'text-success'}>{issue ? 'Review required' : 'Matched'}</span></td>
                    <td><Link className="btn btn-sm btn-outline-primary" to={`${P}Cashback-Transfer-Detail/${row.id}`}>View</Link></td>
                  </tr>
                })}
                {!data.settlements.length && <tr><td colSpan={8} className="text-center text-muted">No cashback settlements found for these filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager pagination={data.pagination} onPage={setPage} />
        </div>
      </>}
    </div></section>
  )
}

export function CashbackMemberReport() {
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ page: String(page), limit: '25' })
  if (search.trim()) params.set('search', search.trim())
  if (fromDate) params.set('fromDate', fromDate)
  if (toDate) params.set('toDate', toDate)
  const path = `${P}Cashback-Member-Report?${params}`
  const { data, error, loading } = useReport<{ members: Member[]; pagination: Pagination }>(path, [path])
  const changeFilter = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1) }
  return (
    <section className="panel"><div className="panel-body container-fluid">
      <div className="d-flex justify-content-between align-items-center flex-wrap mb-3">
        <div><h4>Member Cashback Report</h4><p className="text-muted mb-0">Cashback within the selected date range, current income-wallet balance, wallet debits and first cashback date.</p></div>
        <Link className="btn btn-outline-primary" to={`${P}Cashback-Transfer-Report`}>Transfer audit</Link>
      </div>
      <PageStatus loading={loading} error={error} />
      {data && <div className="common-box1 p-3">
        <FilterBar search={search} setSearch={changeFilter(setSearch)} fromDate={fromDate} setFromDate={changeFilter(setFromDate)} toDate={toDate} setToDate={changeFilter(setToDate)} />
        <div className="alert alert-info py-2">The income wallet is shared across credits and uses. “Wallet debits” includes all recorded income-wallet debits, not only cashback spending.</div>
        <div className="table-responsive">
          <table className="table table-hover">
            <thead><tr><th>Member</th><th>Cashback total</th><th>Pairs / payouts</th><th>First cashback</th><th>Current wallet</th><th>Wallet debits</th><th>Credit audit</th><th /></tr></thead>
            <tbody>
              {data.members.map((member) => <tr key={member.regno}>
                <td>{member.memberName || member.loginId}<small className="d-block text-muted">{member.loginId} · #{member.regno}</small></td>
                <td>{fmtMoney(member.totalCashback)}</td>
                <td>{member.pairsMatched} pairs<small className="d-block text-muted">{member.payoutCount} payouts</small></td>
                <td>{fmtDate(member.firstCashbackDate)}</td>
                <td>{fmtMoney(member.walletBalance)}</td>
                <td>{fmtMoney(member.walletDebits)}</td>
                <td><span className={member.pairIncomeMismatch ? 'text-danger font-weight-bold' : 'text-success'}>{member.pairIncomeMismatch ? 'Mismatch' : 'Matched'}</span></td>
                <td><Link className="btn btn-sm btn-outline-primary" to={`${P}Cashback-Member-Detail/${member.regno}`}>View</Link></td>
              </tr>)}
              {!data.members.length && <tr><td colSpan={8} className="text-center text-muted">No members with credited cashback found.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager pagination={data.pagination} onPage={setPage} />
      </div>}
    </div></section>
  )
}

type TransactionDetail = Settlement & {
  parentLoginId: string
  parentName: string
  pairRate: number
  recipientName: string
  totalPairsAfter: number
  settledBy: string
  createdAt: string
  historyPairAmount: number
  amountMismatch: boolean
  pairsMismatch: boolean
  flushedMismatch: boolean
  historyStatus: string
  historyPairsMatched: number
  historyFlushedPairs: number
  openingLeft: number
  openingRight: number
  addedLeft: number
  addedRight: number
  totalLeft: number
  totalRight: number
  closingLeftCarry: number
  closingRightCarry: number
  pairedMembers: Array<{ loginid: string; name: string; level: number; position: string; amount: number }>
  historyNote: string
  remark: string
  walletBalance: number
  walletDebits: number
  recordedPairIncome: number
  expectedPairIncome: number
}

export function CashbackTransferDetail() {
  const { id = '' } = useParams()
  const path = `${P}Cashback-Transfer-Detail/${encodeURIComponent(id)}`
  const { data, error, loading } = useReport<{ detail: TransactionDetail }>(path, [path])
  const row = data?.detail
  return (
    <section className="panel"><div className="panel-body container-fluid">
      <div className="d-flex justify-content-between align-items-center flex-wrap mb-3">
        <div><h4>Cashback Transaction {row ? `#${row.id}` : ''}</h4><p className="text-muted mb-0">Settlement record compared with its daily pair-history entry and member income-wallet totals.</p></div>
        <Link className="btn btn-outline-primary" to={`${P}Cashback-Transfer-Report`}>Back to transfers</Link>
      </div>
      <PageStatus loading={loading} error={error} />
      {row && <>
        <div className="row">
          {[
            ['Member', `${row.memberName || row.memberLoginId} (${row.memberLoginId})`],
            ['Pair / Settlement date', `${fmtDate(row.pairDate)} / ${fmtDate(row.settlementDate)}`],
            ['Pair amount', fmtMoney(row.pairAmount)],
            ['Payout destination', statusLabel(row.payoutTarget)],
            ['Current income wallet', fmtMoney(row.walletBalance)],
            ['Recorded wallet debits', fmtMoney(row.walletDebits)],
          ].map(([label, value]) => <div className="col-md-4 mb-3" key={label}><div className="common-box1 p-3"><small className="text-muted">{label}</small><div className="font-weight-bold mt-1">{value}</div></div></div>)}
        </div>
        <div className={`alert ${!row.historyFound || row.amountMismatch || row.pairsMismatch || row.flushedMismatch || row.statusMismatch || row.pairIncomeMismatch ? 'alert-danger' : 'alert-success'}`}>
          {!row.historyFound || row.amountMismatch || row.pairsMismatch || row.flushedMismatch || row.statusMismatch || row.pairIncomeMismatch
            ? 'Audit issue detected. The settlement and/or cumulative member pair-income total does not match the recorded pair history.'
            : 'Settlement matches the pair history and the member’s recorded cumulative pair-income total.'}
        </div>
        <div className="common-box1 p-3 mb-3">
          <h5>Pair and wallet reconciliation</h5>
          <div className="table-responsive"><table className="table table-sm">
            <tbody>
              <tr><th>History entry</th><td>{row.historyFound ? `Found · ${row.historyStatus}` : 'Missing'}</td></tr>
              <tr><th>Pair income in history / settlement</th><td>{fmtMoney(row.historyPairAmount)} / {fmtMoney(row.pairAmount)}</td></tr>
              <tr><th>Member performance pair income</th><td>{fmtMoney(row.recordedPairIncome)}</td></tr>
              <tr><th>Expected from credited pair history</th><td>{fmtMoney(row.expectedPairIncome)}</td></tr>
              <tr><th>Pairs matched / flushed</th><td>{row.pairsMatched} / {row.flushedPairs} · History: {row.historyPairsMatched} / {row.historyFlushedPairs}</td></tr>
              <tr><th>Settled by / recorded at</th><td>{row.settledBy || '—'} / {fmtDate(row.createdAt)}</td></tr>
              <tr><th>Remark</th><td>{row.remark || row.historyNote || '—'}</td></tr>
            </tbody>
          </table></div>
        </div>
        <div className="common-box1 p-3">
          <h5>Pair calculation</h5>
          <p>Opening carry L/R: {row.openingLeft} / {row.openingRight} · Added L/R: {row.addedLeft} / {row.addedRight}</p>
          <p>Total before matching L/R: {row.totalLeft} / {row.totalRight} · Closing carry L/R: {row.closingLeftCarry} / {row.closingRightCarry}</p>
          {row.pairedMembers.length > 0 && <div className="table-responsive"><table className="table table-sm">
            <thead><tr><th>Paired member</th><th>Level</th><th>Position</th><th>Package amount</th></tr></thead>
            <tbody>{row.pairedMembers.map((member, index) => <tr key={`${member.loginid}-${index}`}><td>{member.name} ({member.loginid})</td><td>{member.level}</td><td>{member.position}</td><td>{fmtMoney(member.amount)}</td></tr>)}</tbody>
          </table></div>}
        </div>
      </>}
    </div></section>
  )
}

export function CashbackMemberDetail() {
  const { regno = '' } = useParams()
  const [page, setPage] = useState(1)
  const path = `${P}Cashback-Member-Detail/${encodeURIComponent(regno)}?page=${page}&limit=25`
  const { data, error, loading } = useReport<{ member: Member; transactions: Array<{
    id: number; settlementDate: string; pairDate: string | null; pairsMatched: number; pairAmount: number
    payoutTarget: string; historyFound: boolean; historyStatus: string; historyPairAmount: number
    amountMismatch: boolean; pairsMismatch: boolean; flushedMismatch: boolean
  }>; pagination: Pagination }>(path, [path])
  const member = data?.member
  return (
    <section className="panel"><div className="panel-body container-fluid">
      <div className="d-flex justify-content-between align-items-center flex-wrap mb-3">
        <div><h4>Member Cashback Detail</h4><p className="text-muted mb-0">{member ? `${member.memberName || member.loginId} · ${member.loginId} · #${member.regno}` : `Member #${regno}`}</p></div>
        <Link className="btn btn-outline-primary" to={`${P}Cashback-Member-Report`}>Back to member report</Link>
      </div>
      <PageStatus loading={loading} error={error} />
      {data && member && <>
        <div className="alert alert-info">Income-wallet debits are shown as total wallet use because the wallet is shared; transactions cannot reliably attribute spending to cashback specifically.</div>
        <div className="row mb-3">
          {[
            ['Total cashback received', fmtMoney(member.totalCashback)],
            ['Current income-wallet balance', fmtMoney(member.walletBalance)],
            ['Income-wallet debits', fmtMoney(member.walletDebits)],
            ['First cashback', fmtDate(member.firstCashbackDate)],
            ['Recorded pair income', fmtMoney(member.recordedPairIncome)],
            ['Expected pair-history income', fmtMoney(member.expectedPairIncome)],
          ].map(([label, value]) => <div className="col-md-4 mb-2" key={label}><div className="common-box1 p-3"><small className="text-muted">{label}</small><h5 className="mt-1 mb-0">{value}</h5></div></div>)}
        </div>
        <div className={`alert ${member.pairIncomeMismatch ? 'alert-danger' : 'alert-success'}`}>
          {member.pairIncomeMismatch ? 'Cumulative pair-income mismatch: review this member’s wallet credit history.' : 'Cumulative pair income matches recorded credited pair history.'}
        </div>
        <div className="common-box1 p-3">
          <h5>Member settlement history</h5>
          <div className="table-responsive"><table className="table table-hover">
            <thead><tr><th>ID</th><th>Settlement / pair date</th><th>Pairs</th><th>Amount</th><th>Payout</th><th>History check</th><th /></tr></thead>
            <tbody>{data.transactions.map((transaction) => {
              const issue = !transaction.historyFound || transaction.amountMismatch || transaction.pairsMismatch || transaction.flushedMismatch
              return <tr key={transaction.id}>
                <td>#{transaction.id}</td><td>{fmtDate(transaction.settlementDate)}<small className="d-block text-muted">Pair: {fmtDate(transaction.pairDate)}</small></td>
                <td>{transaction.pairsMatched}</td><td>{fmtMoney(transaction.pairAmount)}</td><td>{statusLabel(transaction.payoutTarget)}</td>
                <td><span className={issue ? 'text-danger' : 'text-success'}>{issue ? 'Review required' : `Matched · ${transaction.historyStatus}`}</span></td>
                <td><Link className="btn btn-sm btn-outline-primary" to={`${P}Cashback-Transfer-Detail/${transaction.id}`}>View</Link></td>
              </tr>
            })}
            {!data.transactions.length && <tr><td colSpan={7} className="text-center text-muted">No pair settlement transactions found.</td></tr>}</tbody>
          </table></div>
          <Pager pagination={data.pagination} onPage={setPage} />
        </div>
      </>}
    </div></section>
  )
}

