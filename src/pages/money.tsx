// Fund_Management, EwalletManagement, Debit_Fund, DebitIncomeWallet, Fund_Management_list, MDWithdrawalRequest, SubscriptionRequests,
// BankWithdrawalRequest. Texts follow the .cshtml files.
import { useRef, useState, type ReactNode } from 'react'
import { DateBox } from '../components/DateBox'
import { Modal } from '../components/Modal'
import { amt, col, ReportPage, type Column, type Ctx, type Report } from '../components/ReportPage'
import { call, errorText, type Row } from '../lib/api'
import { date, money, num, str, truthy } from '../lib/format'
import { imageUrl } from '../lib/html'
import * as L from '../lib/lists'
import { showAlert, showSuccess } from '../lib/popup'
import { decimal, Field, readImage, useBusy, usePage } from './forms'

const P = '/AdminPanel/'
const CURRENCY = 'INR'
const NO_PARAMS: Row = {}
const rowsOf = (v: unknown) => (Array.isArray(v) ? v : []) as Row[]
/** "Error^message" -> message */
const failure = (r: unknown) => {
  const [a, b] = String(r ?? '').split('^')
  return b || a || 'Some Error Occurred.'
}
const running: Column = { head: 'S.No.', cell: (_r, c, i) => ((num(c.vb, 'CurrentPage') || 1) - 1) * num(c.vb, 'dynamicpagging') + 1 + i }
const Line = ({ label, children }: { label: string; children: ReactNode }) => <div style={{ fontSize: 13 }}><span className="Strong">{label}</span> <label>{children}</label></div>
const Link = ({ children, ...p }: { children: ReactNode; className?: string; style?: React.CSSProperties; onClick: () => void }) => <a role="button" {...p}>{children}</a>

// ------------------------------------------------------------------------------------------------------ member lookup shared by the four wallet forms
type Member = { regno: string; name: string; email: string; balance: string }

function useMember(lookup: string, balanceIndex: number) {
  const [username, setUsername] = useState('')
  const [member, setMember] = useState<Member | null>(null)
  const [invalid, setInvalid] = useState(false)
  const seq = useRef(0)
  const change = (v: string) => { seq.current++; setUsername(v); setMember(null); setInvalid(false) }
  const find = async (): Promise<Member | null> => {
    const name = username.trim()
    setUsername(name)
    if (!name) return null
    const id = ++seq.current
    const r = (await call<string>(lookup, { memberid: name })).trim()
    if (id !== seq.current) return null
    if (!r || r === 'Invalid') { setMember(null); setInvalid(true); setUsername(''); return null }
    const a = r.split('^')
    const m = { regno: a[0], name: a[1].trim(), email: a[2].trim(), balance: (Number(a[balanceIndex]) || 0).toFixed(2) }
    setMember(m)
    setInvalid(false)
    return m
  }
  const blur = () => { if (!member) find().catch((e) => showAlert(errorText(e))) }
  /** The member whose name is in the box right now, looked up again: the balance shown is never stale. */
  const refresh = () => find()
  const clear = () => change('')
  return { username, change, member, invalid, blur, refresh, clear }
}

const Details = ({ m }: { m: Member | null }) => (m && (
  <div className="UserDetails">
    <label><i className="fadeIn animated bx bxs-user" />Name : <span id="FullName">{m.name}</span></label>{' '}
    <label><i className="fadeIn animated bx bx-mail-send" />EmailID : <span id="EmailId">{m.email}</span></label>{' '}
    <label><i className="fadeIn animated bx bx-mobile" />Amount : <span id="AVAILABLE_COMISSION">{m.balance}</span></label>
  </div>
))
const GaKey = ({ value, set }: { value: string; set: (v: string) => void }) => (
  <Field label="GA Key:"><input type="text" id="txtAuthenticationCode" className="form-control" placeholder="GA Key*" autoComplete="off" value={value} onChange={(e) => set(e.target.value)} /></Field>
)

// ------------------------------------------------------------------------------------------------------ fund-management / E-wallet-management
// What each payment mode asks for: [label of the reference number, IFSC + branch, bank name, picture]; modes not listed show no extra fields.
const MODES: Record<string, [label: string, ifsc: boolean, bank: boolean, image: boolean]> = {
  1: ['Reference No.', true, true, true], 9: ['DD No.', false, true, false], 10: ['Cheque No.', false, true, false],
  11: ['UTR No.', false, false, false], 12: ['UTR No.', false, false, false], 13: ['IMPS Reference No.', false, false, false],
}
const NO_REFERENCE = ['2', '3', '7', '14', '15']

type CreditCfg = { path: string; title: string; action: string; balance: number; done: string }
export const creditPages: CreditCfg[] = [
  { path: P + 'fund-management', title: 'E-Wallet Topup', action: '/Fund_Management', balance: 5, done: 'Fund credited successfully.' },
  { path: P + 'E-wallet-management', title: 'Income wallet', action: '/EwalletManagement', balance: 3, done: 'Income credited successfully.' },
]

export function CreditPage({ cfg }: { cfg: CreditCfg }) {
  const { data, error } = usePage(cfg.path, NO_PARAMS, cfg.title)
  const m = useMember('/Fund_Management/GetUsernameAndEmail', cfg.balance)
  const blank = { amount: '', mode: '', remark: '', ifsc: '', branch: '', bank: '', ref: '', date: '', image: '', ga: '' }
  const [f, setF] = useState(blank)
  const [names, setNames] = useState<string[]>([])
  const [locked, setLocked] = useState(false)
  const [fileKey, setFileKey] = useState(0)
  const [busy, run] = useBusy()
  const set = (p: Partial<typeof blank>) => setF((s) => ({ ...s, ...p }))
  const modes = rowsOf(data?.PayModes)
  const extra = MODES[f.mode]
  const suggestFor = useRef('')
  const typed = (v: string) => {
    m.change(v)
    suggestFor.current = v
    if (!v.trim()) return setNames([])
    call<Row[]>('/Fund_Management/GetUserName', { prefix: v.trim() }).then((r) => { if (suggestFor.current === v) setNames(rowsOf(r).map((x) => str(x, 'Username'))) }, () => {})
  }
  const chooseMode = (mode: string) => {
    if (!f.amount) return showAlert('Please enter amount !')
    set({ mode, ifsc: '', branch: '', bank: '', ref: '', date: '', image: '' })
    setLocked(false)
    setFileKey((k) => k + 1)
  }
  const ifsc = async () => {
    if (!f.ifsc.trim()) return setLocked(false)
    try {
      const r = await fetch('https://ifsc.razorpay.com/' + encodeURIComponent(f.ifsc.trim()))
      if (!r.ok) throw new Error()
      const d = await r.json()
      set({ bank: d.BANK, branch: d.BRANCH })
      setLocked(true)
    } catch { set({ ifsc: '', bank: '', branch: '' }); setLocked(false); showAlert('Invalid IFSC Code ') }
  }
  const clear = () => { m.clear(); setF(blank); setLocked(false); setNames([]); setFileKey((k) => k + 1) }
  const submit = () => run(async () => {
    const shown = m.member
    if (!m.username.trim()) return showAlert('Please Enter User Name.')
    if (!f.amount) return showAlert('Please Enter Amount.')
    if (!f.remark.trim()) return showAlert('Please Enter Remark.')
    if (!(Number(f.amount) > 0)) return showAlert('Amount cannot be zero or a negative value !')
    if (!f.mode) return showAlert('Select payment mode !')
    if (!NO_REFERENCE.includes(f.mode) && extra) {
      if (!f.ref.trim()) return showAlert(`Enter ${extra[0]} !`)
      if (!f.date) return showAlert('Enter date !')
    }
    // the C# page reads a field that does not exist for mode 3 and the API always refuses mode 14
    if (f.mode === '3') return showAlert('Enter Transtionid !')
    const member = await m.refresh()
    if (!member) return showAlert('Invalid Username !')
    if (shown && shown.regno !== member.regno) return showAlert('Some error occured.Try typing username again.')
    if (!confirm('Are you sure want to use this wallet?')) return
    const r = await call<string>(`${cfg.action}/TopupRequest`, {
      Amount: f.amount, PaymentMode: f.mode, ModeName: str(modes.find((x) => str(x, 'pmoid') === f.mode), 'paymode'), CommentORRemark: f.remark.trim(), ChallanImage: f.image,
      BankName: f.bank.trim(), BranchName: f.branch.trim(), ReferenceDate: f.date, ReferenceNumber: f.ref.trim(), IFSCCode: f.ifsc.trim(), Username: m.username.trim(), GAKEY: f.ga,
    })
    const kind = String(r).split('^')[0]
    if (kind === 'ReferenceUsed') return showAlert('This Reference No. is Already used.')
    if (kind !== 'success') return showAlert(failure(r))
    showSuccess(cfg.done)
    clear()
  })
  return (
    <div className="child-page-content">
      <div className="row">
        <div className="col-md-6">
          <div className="common-box" id="form-box">
            {error && <p className="text-danger">{error}</p>}
            <Field label="Username" req>
              <div className="form-txtmemberid">
                <input type="text" id="txtUsername" list="memberNames" className="mendatory form-control" autoComplete="off" style={m.invalid ? { borderColor: 'red' } : undefined}
                  placeholder={m.invalid ? 'Invalid Username !' : 'Username *'} value={m.username} onChange={(e) => typed(e.target.value)} onBlur={m.blur} />
                <datalist id="memberNames">{names.map((n) => <option key={n} value={n} />)}</datalist>
                <Details m={m.member} />
              </div>
            </Field>
            <Field label="Amount"><input type="text" id="txtAmount" className="mendatory form-control" maxLength={18} value={f.amount} onChange={(e) => set({ amount: decimal(e.target.value) })} /></Field>
            <Field label="Select Payment Mode">
              <select id="ddlforpaymentmode" className="form-control mb-3" value={f.mode} onChange={(e) => chooseMode(e.target.value)}>
                <option value="">-Select Paymode-</option>
                {modes.map((x) => <option key={str(x, 'pmoid')} value={str(x, 'pmoid')}>{str(x, 'paymode')}</option>)}
              </select>
            </Field>
            <Field label="Remark:"><textarea id="txtRemarks" rows={4} cols={60} className="m form-control" value={f.remark} onChange={(e) => set({ remark: e.target.value })} /></Field>
            <input type="button" id="btnSubmit" className="btn btn-info" value={busy ? 'Wait...' : 'Submit'} disabled={busy || !data} onClick={submit} />{' '}
            <input type="button" id="btnCancel" className="btn btn-warning" value="Reset" onClick={clear} />
          </div>
        </div>
        {extra && (
          <div id="DivForDDChequeNeft" className="frm-alter-bg col-md-6 common-box">
            {extra[1] && <Field label="IFSC Code"><input type="text" id="txt_ifsccode" className="form-control addressvarification" value={f.ifsc} onChange={(e) => set({ ifsc: e.target.value })} onBlur={ifsc} /></Field>}
            {extra[1] && <Field label="Branch Address"><input type="text" id="txtbranchname" className="form-control addressvarification" readOnly={locked} value={f.branch} onChange={(e) => set({ branch: e.target.value })} /></Field>}
            {extra[2] && <Field label="Bank Name" req><input type="text" id="txtbankname" className="form-control lettersOnly" readOnly={locked} value={f.bank} onChange={(e) => set({ bank: e.target.value })} /></Field>}
            <Field label={extra[0]} req><input type="text" id="txtreferencenumber" className="form-control" value={f.ref} onChange={(e) => set({ ref: e.target.value })} /></Field>
            <Field label="Date" req><DateBox name="txtreferencedate" value={f.date} placeholder="DD-MM-YYYY" onChange={(v) => set({ date: v })} /></Field>
            {extra[3] && (
              <Field label="Upload Picture">
                <input key={fileKey} type="file" id="imagefile" accept="image/*" className="mendatory form-control"
                  onChange={(e) => { const x = e.target.files?.[0]; if (x) readImage(x).then((image) => set({ image }), (err) => showAlert(errorText(err))) }} />
                {f.image && (
                  <div className="box-body box-profile">
                    <a id="ClearImage" role="button" aria-label="Remove picture" onClick={() => { set({ image: '' }); setFileKey((k) => k + 1) }}><i className="fa fa-trash" /></a>
                    <img id="ImgPrvChallan" alt="ImgPrvChallan" className="image-circle" style={{ maxWidth: 160 }} src={f.image} />
                  </div>
                )}
              </Field>
            )}
          </div>
        )}
        {data && truthy(data, 'GaRequired') && <div className="col-md-6"><GaKey value={f.ga} set={(ga) => set({ ga })} /></div>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------------------------------------------ debit-fund / Debit-Commission
type DebitCfg = { path: string; title: string; action: string; lookup: string; balance: number }
export const debitPages: DebitCfg[] = [
  { path: P + 'debit-fund', title: 'Debit Fund', action: '/Debit_Fund', lookup: '/Fund_Management', balance: 5 },
  { path: P + 'Debit-Commission', title: 'Debit Income Wallet', action: '/DebitIncomeWallet', lookup: '/DebitIncomeWallet', balance: 3 },
]

export function DebitPage({ cfg }: { cfg: DebitCfg }) {
  const { data, error } = usePage(cfg.path, NO_PARAMS, cfg.title)
  const m = useMember(`${cfg.lookup}/GetUsernameAndEmail`, cfg.balance)
  const [f, setF] = useState({ amount: '', remark: '', ga: '' })
  const [busy, run] = useBusy()
  const clear = () => { m.clear(); setF({ amount: '', remark: '', ga: '' }) }
  const submit = () => run(async () => {
    const shown = m.member
    if (!m.username.trim()) return showAlert('Please Enter Username.')
    if (!(Number(f.amount) > 0)) return showAlert('Please Enter Amount.')
    const member = await m.refresh()
    if (!member) return showAlert('Invalid Username !')
    if (shown && shown.regno !== member.regno) return showAlert('Some error occured.Try typing username again.')
    if (!confirm('Are you sure want to use this wallet?')) return
    const r = await call<string>(`${cfg.action}/DebitFunds`, { Username: m.username.trim(), Amount: f.amount, Id: member.regno, Remark: f.remark, GAKEY: f.ga })
    if (r !== 'success') return showAlert(failure(r))
    showSuccess('Fund debited successfully.')
    clear()
  })
  return (
    <div className="child-page-content panel"><div className="panel-body"><div className="form-txtmemberid"><div className="row"><div className="col-md-6">
      <div className="common-box" id="form-box">
        {error && <p className="text-danger">{error}</p>}
        <Field label="Username" req>
          <input type="text" id="txtUsername" className="form-control" autoComplete="off" style={m.invalid ? { borderColor: 'red' } : undefined} placeholder={m.invalid ? 'Invalid Username !' : ''}
            value={m.username} onChange={(e) => m.change(e.target.value.replace(/[^A-Za-z0-9 ]/g, ''))} onBlur={m.blur} />
        </Field>
        <Details m={m.member} />
        <Field label="Amount" req><input type="text" id="txtAmount" className="form-control" maxLength={18} value={f.amount} onChange={(e) => setF({ ...f, amount: decimal(e.target.value) })} /></Field>
        <Field label="Remark"><textarea id="txtRemarks" className="form-control" rows={4} cols={60} value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
        <div className="form-group">
          <input type="submit" id="btnSubmit" title="Debit the fund amount now." className="btn btn-info" value={busy ? 'Wait...' : 'Submit'} disabled={busy || !data} onClick={submit} />{' '}
          <a role="button" className="btn btn-danger" onClick={clear}>Reset</a>
        </div>
        {data && truthy(data, 'GaRequired') && <GaKey value={f.ga} set={(ga) => setF({ ...f, ga })} />}
      </div>
    </div></div></div></div></div>
  )
}

// ------------------------------------------------------------------------------------------------------ Ewallet-Request-List
const creditStatus = (r: Row) => (num(r, 'IsVerifiedByAdmin') === 2 ? 'Rejected' : num(r, 'IsVerifiedByAdmin') === 0 ? (num(r, 'GeneratedBy') === 1 ? 'Credited' : 'Pending') : 'Approved')

function FundRequest({ row, ctx }: { row: Row; ctx: Ctx }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ date: '', remark: '', ga: '' })
  const [busy, run] = useBusy()
  const v = num(row, 'IsVerifiedByAdmin')
  const mode = num(row, 'PAYMENTMODE')
  const done = v === 1 || v === 2
  const show = () => { setF({ date: '', remark: done ? str(row, 'Remark') : '', ga: '' }); setOpen(true) }
  const act = (what: 'approve' | 'reject') => run(async () => {
    if (!f.date) return showAlert('Please enter Date !')
    const Remarks = what === 'reject' ? f.remark + ' Request Rejected By Admin!' : f.remark || 'Approved by Admin'
    const r = await call<string>('/Fund_Management/ApproveReject', { GAKEY: f.ga, RegNo: str(row, 'RegNo'), ID: str(row, 'TFHID'), mode: what, Remarks, Date: f.date, Approvetransactionid: '' })
    if (r !== 'success') return showAlert(failure(r))
    showSuccess(`Fund request ${what === 'reject' ? 'rejected' : 'approved'} successfully.`)
    setOpen(false)
    ctx.reload()
  })
  const image = imageUrl(str(row, 'ChallanImage'))
  const own = [1, 9, 10].includes(mode)
  return (
    <>
      <Link className={`viewApprove ${v === 1 ? 'text-success' : v === 2 ? 'text-danger' : ''}`} onClick={show}>{creditStatus(row)}</Link>
      {open && (
        <Modal title="Deposit Details" size="modal-lg" onClose={() => setOpen(false)}>
          <div className="row text-dark">
            <div className="col-md-4">
              <h5 className="color1">General Details</h5>
              <Line label="UserName :">{str(row, 'Username')}</Line>
              <Line label="Name:">{str(row, 'FullName')}</Line>
              <Line label="Mobile No:">{str(row, 'Mobile')}</Line>
              <Line label="Email:">{str(row, 'EmailId')}</Line>
              {!done && <div className="mb-3"><span>Date:</span><DateBox name="txtdate" value={f.date} placeholder="DD-MM-YYYY" onChange={(d) => setF({ ...f, date: d })} /></div>}
              <div className="mb-3"><span>Admin Remark:</span><textarea id="txt_remarks" rows={3} className="form-control" readOnly={done} value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></div>
              {!done && truthy(ctx.vb, 'GaRequired') && <GaKey value={f.ga} set={(ga) => setF({ ...f, ga })} />}
              {!done && (
                <div>
                  <input id="btnvarify" className="btn btn-success btn-sm" type="button" value="Verify Payment" disabled={busy} onClick={() => act('approve')} />{' '}
                  <input id="btnrejected" className="btn btn-danger btn-sm" type="button" value="Reject Payment" disabled={busy} onClick={() => act('reject')} />
                </div>
              )}
            </div>
            <div className="col-md-4">
              <h5 className="color1">Payment Details</h5>
              {[11, 12, 13, 1019].includes(mode) && <><Line label="Bank Name. :">{str(row, 'BK')}</Line><Line label="Account No. :">{str(row, 'ANO')}</Line></>}
              <Line label="Payment Mode:">{str(row, 'PaymentModeName')}</Line>
              {mode === 1 && <Line label="IFSC Code:">{str(row, 'IFSCCode')}</Line>}
              {own && <Line label="Bank Name:">{str(row, 'BankName')}</Line>}
              {mode === 1 && <Line label="Branch Name:">{str(row, 'BranchName')}</Line>}
              {[2, 14].includes(mode) && <Line label="Transaction No. :">{str(row, 'TransactionId')}</Line>}
              {![7, 1019].includes(mode) && <Line label="Payment Transfer Date:">{str(row, 'ReferenceDate')}</Line>}
              <Line label="Amount:">{str(row, 'Amount')}</Line>
              <Line label="Remarks :">{str(row, 'RemarkByMember')}</Line>
            </div>
            {![7, 11, 13, 1019].includes(mode) && (
              <div className="col-md-4" id="divimage">
                <h5 className="color1">Uploaded Image</h5>
                {image ? <a href={image} target="_blank" rel="noreferrer"><img title="Show Original image" alt="Challan Image" className="ImageDiv" style={{ maxWidth: '100%' }} src={image} /></a> : 'NA'}
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

const payModes = (first: string) => (vb: Row): L.Option[] => [['', first], ...rowsOf(vb.PayModes).map((p): L.Option => [str(p, 'pmoid'), str(p, 'paymode')])]

const fundRequests: Report = {
  title: 'E-Wallet Topup', path: P + 'Ewallet-Request-List', live: ['fund-requests'], wrapper: 'Fund_Management_list', rowClass: 'white-space',
  excelParams: { DownloadProcessedExcelOpen: 'Export Excel' },
  filterOptions: (vb) => ({ PaymentMode: payModes('-Payment Mode-')(vb) }),
  filters: [
    { name: 'orderbydate', options: L.dateOrder }, { name: 'selectvalue', options: L.searchBy }, { name: 'Username', label: 'Value' },
    { name: 'IsVerifiedByAdmin', options: [['-1', '- Select All Status -'], ['0', 'Pending'], ['1', 'Approved'], ['2', 'Rejected']] },
    { name: 'fromdate', label: 'From Date', kind: 'date' }, { name: 'todate', label: 'To Date', kind: 'date' },
    { name: 'REFERENCENUMBER', label: 'Reference No.' }, { name: 'TransactionId', label: 'TransactionId' }, { name: 'PaymentMode', options: [['', '-Payment Mode-']] },
  ],
  columns: [
    running, col('Request Date', 'Date'), { head: 'Username', cell: (r) => `${str(r, 'Username')} (${str(r, 'FullName')})` }, col('Mobile No', 'Mobile'), amt(`Amount (${CURRENCY})`, 'Amount'),
    col('Reference No.', 'ReferenceNumber'), col('Transaction Id', 'TransactionId'), col('Payment Mode', 'PaymentModeName'),
    { head: 'Credit Status', cell: (r, c) => <FundRequest key={str(r, 'TFHID')} row={r} ctx={c} /> },
    { head: 'PayU Captured', cell: (r) => { const s = str(r, 'PaymentStatus'); return s === 'Not Captured' ? '--' : <span className={s === 'Success' ? 'text-success' : s === 'Declined' ? 'text-danger font-weight-bold' : ''}>{s}</span> } },
    col('Action By', 'ActivityByUserId'),
  ],
  footer: (c) => (c.rows.length ? <tr className="trtotal"><td colSpan={2} className="padding-left-0"><div className="tamount">Total : ({CURRENCY}) {money(c.vb, 'Totalamount')}</div></td></tr> : null),
}

// ------------------------------------------------------------------------------------------------------ cppointrequest
function CpStatus({ row, ctx }: { row: Row; ctx: Ctx }) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('1')
  const [remark, setRemark] = useState('')
  const [busy, run] = useBusy()
  const s = str(row, 'ApprovalStatus')
  if (s.toLowerCase() !== 'pending') {
    return <span title={`${str(row, 'AdminRemarks')} & ${s} By ${str(row, 'ACTIVITYBYADMINYUSER')}`} style={{ color: s.toLowerCase() === 'approved' ? 'green' : 'red' }}>{s}</span>
  }
  const submit = () => run(async () => {
    if (!confirm('Are you sure want to change status of withdrawal Request ?')) return
    const r = await call<string>('/MDWithdrawalRequest/ChangeWithdrawalStatus', { Status: status, Remark: remark, TMDWRID: str(row, 'TMDWRID') })
    if (r !== 'success') return showAlert(failure(r))
    showSuccess('Withdrawal Status Changed Successfully.')
    setOpen(false)
    ctx.reload()
  })
  return (
    <>
      <Link className="anchorchnagestatus" style={{ color: 'orange' }} onClick={() => { setStatus('1'); setRemark(''); setOpen(true) }}>{s}</Link>
      {open && (
        <Modal title="Update Withdrawal Status" size="modal-md" onClose={() => setOpen(false)}>
          <div className="name-wrp-field"><select id="ddlstatus" className="form-control" value={status} onChange={(e) => setStatus(e.target.value)}><option value="1">Approved</option><option value="2">Rejected</option></select></div>
          <div className="name-wrp-field" style={{ marginTop: 10 }}><textarea id="txtremark" className="form-control" placeholder="Enter Remark" maxLength={100} style={{ height: 90 }} value={remark} onChange={(e) => setRemark(e.target.value)} /></div>
          <button type="button" id="btnSubmit" className="btn btn-success" style={{ marginTop: 10 }} disabled={busy} onClick={submit}>Submit</button>
        </Modal>
      )}
    </>
  )
}

const cpRequests: Report = {
  title: 'CP Point Request', path: P + 'cppointrequest', live: ['cp-requests'], excel: 'none', pageSizePicker: false, empty: 'No record found.',
  filters: [{ name: 'fromDate', label: 'From Date', kind: 'date' }, { name: 'toDate', label: 'To Date', kind: 'date' }],
  columns: [col('S.No.', 'RowNumber'), col('Request Date', 'WithdrawalDateTime'), col('Merchant ID', 'MDID'), amt('Request Amount', 'WithdrawalAmount'),
    { head: 'Status', cell: (r, c) => <CpStatus key={str(r, 'TMDWRID')} row={r} ctx={c} /> }],
}

// ------------------------------------------------------------------------------------------------------ subscription-request
function Subscription({ row, ctx }: { row: Row; ctx: Ctx }) {
  const [d, setD] = useState<Row | null>(null)
  const [remarks, setRemarks] = useState('')
  const [busy, run] = useBusy()
  const id = str(row, 'TASMID')
  const pending = str(row, 'Status') === 'Pending'
  const open = () => run(async () => {
    const r = await call<Row[]>('/SubscriptionRequests/showdetails', { tasmid: id })
    if (!r[0]) return showAlert('failed')
    setRemarks('')
    setD(r[0])
  })
  const act = (verify: boolean) => run(async () => {
    if (!verify && !remarks.trim()) return showAlert('Please Enter Remarks !')
    if (!confirm('Are you sure ?')) return
    const r = String(await call(`/SubscriptionRequests/${verify ? 'verifyPayment' : 'rejectPayment'}`, { tasmid: id, remarks, email: str(d, 'email') }))
    if (r === '100') return showAlert('The Reference number is already used.')
    if (r !== '1') return showAlert('Some error occured.')
    showSuccess(`Payment ${verify ? 'Verified' : 'Rejected'} Successfully.`)
    setD(null)
    ctx.reload()
  })
  const images = str(d, 'imagename').split(',').map((x) => x.trim()).filter(Boolean).map((x) => imageUrl(x) || `/Challen_Image/${encodeURIComponent(x)}`)
  return (
    <>
      <Link style={{ color: '#ed4343' }} onClick={open}><i className="bx bxs-edit" aria-label="Details" /></Link>
      {d && (
        <Modal title="Subscription Details" size="modal-lg" onClose={() => setD(null)}>
          <div className="row text-dark">
            <div className="col-md-4">
              <h4 style={{ textDecoration: 'underline', marginBottom: 10 }}>General Details</h4>
              <Line label="UserName :">{str(d, 'name')}</Line><Line label="Name:">{str(d, 'FULLNAME')}</Line><Line label="Email:">{str(d, 'email')}</Line><Line label="Mobile:">{str(d, 'mobile')}</Line>
              {images.map((src) => <a key={src} href={src} target="_blank" rel="noreferrer"><img className="ImageDiv" alt="Challan Image" style={{ maxWidth: '100%' }} src={src} /></a>)}
            </div>
            <div className="col-md-4">
              <h4 style={{ textDecoration: 'underline', marginBottom: 10 }}>Payment Details</h4>
              <Line label="Payment Mode:">{str(d, 'paymode')}</Line><Line label="Bank Name:">{str(d, 'bankname')}</Line><Line label="Branch Name:">{str(d, 'branchname')}</Line>
              <Line label="Payment Transfer Date:">{str(d, 'refdate')}</Line><Line label="Transaction No. :">{str(d, 'refno')}</Line><Line label="Processing Fee:">{str(d, 'ProcessingFee')}</Line>
              <Line label="Total Payable Amount:">{str(d, 'totalpaybleamount')}</Line>
              {pending && (
                <>
                  <div style={{ fontSize: 13 }}><span className="Strong">Remarks :</span><textarea id="txt_remarks" className="form-control" rows={4} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></div>
                  <div style={{ marginTop: 10 }}>
                    <input id="btnvarify" className="btn btn-success btn-sm" type="button" value="Verify Payment" disabled={busy} onClick={() => act(true)} />{' '}
                    <input id="btnrejected" className="btn btn-danger btn-sm" type="button" value="Reject Payment" disabled={busy} onClick={() => act(false)} />
                  </div>
                </>
              )}
            </div>
            <div className="col-md-4">
              <h4 style={{ textDecoration: 'underline', marginBottom: 10 }}>Purchase Details</h4>
              <Line label="Package Name:">{str(d, 'allpackagename').split('~').join(',')}</Line><Line label="Purchase Date:">{str(d, 'date')}</Line><Line label="Remark:">{str(d, 'CommentORRemark')}</Line>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

const subscriptions: Report = {
  title: 'Sales Report', path: P + 'subscription-request', live: ['subscriptions'], empty: 'No Record Exists .....',
  filterOptions: (vb) => ({
    PaymentMode: payModes('-Payment Mode-')(vb),
    package: [['', '-Select Package-'], ...rowsOf(vb.Packages).map((p): L.Option => [str(p, 'subscriptionheading'), str(p, 'subscriptionheading')])],
  }),
  filters: [
    { name: 'orderbydate', options: L.dateOrder }, { name: 'PaymentMode', options: [['', '-Payment Mode-']] }, { name: 'package', options: [['', '-Select Package-']] },
    { name: 'SearchField', options: L.searchBy }, { name: 'SearchValue', label: 'Search Text' }, { name: 'Side', options: L.memberSide },
    { name: 'SelfToprPayIfForwward', options: [['', '--Select--'], ['PayItForward', 'Payit Forword'], ['SelfTopup', 'Self TopUp']] },
    { name: 'fromDate', label: 'From Date', kind: 'date' }, { name: 'toDate', label: 'To Date', kind: 'date' }, { name: 'UserDownlineSearch', label: 'Search Downline' },
  ],
  columns: [
    col('S.No.', 'Rownumber'), { head: 'Purchase Date', cell: (r) => date(r, 'PuchaseDate', 'dd-MM-yyyy') }, col('Expiry Date', 'ReferenceDate'), col('Order Id', 'Transaction_id'), col('Username', 'USERNAME'),
    col('ToUsername', 'TOUSERNAME'), col('Contact No.', 'MOBILE'), { head: 'Package', cell: (r) => <span title={str(r, 'AllPackageName')}>{str(r, 'ShortAllPackageName').split('~').join(',')}</span> },
    amt(CURRENCY, 'TotalPaidInYourCurrency'), col('Mode ', 'ModeName'), { head: 'Details', cell: (r, c) => <Subscription key={str(r, 'TASMID')} row={r} ctx={c} /> },
  ],
  footer: (c) => <tr className="trtotal"><td colSpan={7} /><td>Total Amount: {CURRENCY}</td><td style={{ textAlign: 'right' }}>{money(c.vb, 'TOTALUSD')}</td><td /><td /></tr>,
}

// ------------------------------------------------------------------------------------------------------ Bank-Withdrawal-Request
const PAID_MODES: L.Option[] = [['', '-- Select Mode --'], ['11', 'NEFT'], ['12', 'RTGS'], ['1', 'BANK']]
type Payout = { status: string; mode: string; trans: string; date: string; remarks: string }
const NO_PAYOUT: Payout = { status: '', mode: '', trans: '', date: '', remarks: '' }

/** Returns the request fields, or null after showing what is missing. */
const payoutFields = (f: Payout): Row | null => {
  if (!f.status) { showAlert('Please Select Status !'); return null }
  if (f.status === '1' && !f.mode) { showAlert('Please Select Mode !'); return null }
  if (f.status !== '1' && !f.remarks.trim()) { showAlert('Please enter Remarks !'); return null }
  return { status: f.status, remarks: f.remarks.trim(), PaidMode: f.status === '1' ? f.mode : '0', Transaction: f.trans.trim(), paiddate: f.date }
}

function PayoutForm({ f, set, hold, busy, submit, canEdit }: { f: Payout; set: (p: Partial<Payout>) => void; hold: boolean; busy: boolean; submit: () => void; canEdit: boolean }) {
  const sel = (o: L.Option[], v: string, id: string, k: keyof Payout) => (
    <select id={id} className="form-control" value={v} onChange={(e) => set({ [k]: e.target.value })}>{o.map(([a, t]) => <option key={a} value={a}>{t}</option>)}</select>
  )
  return (
    <>
      <Field label="Status :">{sel([['', '-- Select One --'], ['1', 'Paid'], ['2', 'Reject'], ...(hold ? [['3', 'Hold'] as L.Option] : [])], f.status, 'ddlStatus', 'status')}</Field>
      <Field label="Mode :">{sel(PAID_MODES, f.mode, 'ddlPaidmode', 'mode')}</Field>
      <Field label="Trans ID :"><input id="txtTransaction" type="text" className="form-control" value={f.trans} onChange={(e) => set({ trans: e.target.value })} /></Field>
      <Field label="Date :"><DateBox name="txt_paiddate" value={f.date} placeholder="DD-MM-YYYY" onChange={(d) => set({ date: d })} /></Field>
      <Field label="Remarks :"><textarea id="txtRemarks" className="form-control" rows={3} maxLength={100} value={f.remarks} onChange={(e) => set({ remarks: e.target.value })} /></Field>
      {canEdit && <input id="btnverify" type="button" className="btn btn-success btn-sm" value={busy ? 'Wait...' : 'Submit'} disabled={busy} onClick={submit} />}
    </>
  )
}

function Account({ row }: { row: Row }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {str(row, 'AccountNo')} <Link onClick={() => setOpen(true)}><i style={{ color: 'orange' }} title="View Details" className="bx bxs-info-circle" /></Link>
      {open && (
        <Modal title="Account Details" size="modal-md" onClose={() => setOpen(false)}>
          <div className="text-dark">
            <Line label="A/C Holder Name:">{str(row, 'AccountHolderName')}</Line><Line label="Account No.:">{str(row, 'AccountNo')}</Line><Line label="Bank Name:">{str(row, 'BankName')}</Line>
            <Line label="Branch Name:">{str(row, 'BranchName')}</Line><Line label="IFSC Code:">{str(row, 'IFSCCODE')}</Line>
          </div>
        </Modal>
      )}
    </>
  )
}

function Withdrawal({ row, ctx }: { row: Row; ctx: Ctx }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(NO_PAYOUT)
  const [last, setLast] = useState<Row[]>([])
  const [busy, run] = useBusy()
  const show = () => {
    setF({ ...NO_PAYOUT, remarks: str(row, 'ADMIN_REMARK') })
    setLast([])
    setOpen(true)
    call<Row[]>('/BankWithdrawalRequest/showdata', { wdid: str(row, 'WDID') }).then((r) => setLast(rowsOf(r)), (e) => showAlert(errorText(e)))
  }
  const submit = () => run(async () => {
    const body = payoutFields(f)
    if (!body) return
    const r = await call<string>('/BankWithdrawalRequest/Approve_Withdrawal', { wdid: str(row, 'WDID'), username: str(row, 'UserName'), ...body })
    if (r !== 'SUCCESS') { showAlert(r || 'Some Error Occurred.'); return }
    showSuccess(f.status === '1' ? 'Payment successfully paid.' : 'Payment successfully rejected.')
    setOpen(false)
    ctx.reload()
  })
  return (
    <>
      <Link onClick={show}>{str(row, 'Status')}</Link>
      {open && (
        <Modal title="General Details" size="modal-lg" onClose={() => setOpen(false)}>
          <div className="row text-dark">
            <div className="col-md-5">
              <Line label="UserName :">{str(row, 'UserName')}</Line><Line label="Contact No. :">{str(row, 'PHONE')}</Line>
              <PayoutForm f={f} set={(p) => setF((s) => ({ ...s, ...p }))} hold={false} busy={busy} submit={submit} canEdit={num(ctx.vb, 'isedit') > 0} />
            </div>
            <div className="col-md-6">
              <h4 style={{ textDecoration: 'underline', marginBottom: 10 }}>Payment Details</h4>
              <Line label="Date:">{str(row, 'Date')}</Line><Line label="Account No.:">{str(row, 'AccountNo')}</Line><Line label="Bank Name:">{str(row, 'BankName')}</Line>
              <Line label="Branch Name:">{str(row, 'BranchName')}</Line><Line label="IFSC Code:">{str(row, 'IFSCCODE')}</Line>
              {Math.trunc(num(row, 'TDS')) > 0 && <Line label="TDS :">{money(row, 'TDS')}</Line>}
              {Math.trunc(num(row, 'ADMINCHARGE')) > 0 && <Line label="Admin Charge :">{money(row, 'ADMINCHARGE')}</Line>}
              <Line label="Amount :">{money(row, 'PayableAmount')}</Line>
            </div>
            <div className="col-12 table-responsive mt-3">
              <table className="dataTables_wrapper table tbl-open-cls" id="grd1">
                <thead><tr>{['Date', 'Username', 'A/c Holder', 'Account No.', 'Bank Name', 'Branch Name', 'IFSC', 'Amount', 'Status'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {last.map((r, i) => <tr key={i}>{['DATE', 'USERNAME', 'ACCOUNTHOLDERNAME', 'ACCOUNTNO', 'BANKNAME', 'BRANCHNAME', 'IFSC'].map((k) => <td key={k}>{str(r, k)}</td>)}<td>{money(r, 'WithDrawlPoints')}</td><td>{str(r, 'STATUS')}</td></tr>)}
                  {!last.length && <tr><td colSpan={9}>No Record Found</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

export function BankWithdrawals() {
  const [picked, setPicked] = useState<string[]>([])
  const [bulk, setBulk] = useState<string[] | null>(null)
  const [f, setF] = useState(NO_PAYOUT)
  const [busy, run] = useBusy()
  const idOf = (r: Row) => str(r, 'WDID')
  const submit = (ctx: Ctx) => run(async () => {
    const body = payoutFields(f)
    if (!body || !bulk) return
    const r = await call<string>('/BankWithdrawalRequest/ApproveOrRejectWithdrawalInBulk', { wdid: bulk.map((x) => x + '^').join(''), ...body })
    setBulk(null)
    setPicked([])
    ctx.reload()
    if (r !== 'SUCCESS') { showAlert(r || 'Some Error Occured'); return }
    showSuccess(`Payment successfully ${{ 1: 'paid', 2: 'Rejected', 3: 'Hold' }[f.status]}.`)
  })
  const report: Report = {
    title: 'Bank Withdrawal Request Report', path: P + 'Bank-Withdrawal-Request', live: ['withdrawals'], wrapper: 'panel-body',
    filters: [
      { name: 'orderbydate', options: L.dateAscDesc }, { name: 'Side', options: [['0', '--Select Side--'], ['1', 'Left'], ['2', 'Right']] },
      { name: 'SearchField', options: [['', '- Search By -'], ['username', 'Username'], ['Name', 'Name'], ['mobile', 'Contact No.'], ['AccountHolderName', 'A/c HolderName'], ['BankName', 'Bank Name'], ['AccountNo', 'A/c Number'], ['IFSCCODE', 'IFSC']] },
      { name: 'SearchValue', label: 'Search Value' }, { name: 'fromDate', label: 'From Date', kind: 'date' }, { name: 'toDate', label: 'To Date', kind: 'date' },
      { name: 'Userdownlinemember', label: 'Search Downline Member' },
    ],
    extra: (c) => (
      <div className="col-md-5">
        <span style={{ color: 'green', fontSize: 15 }}>Total Amount:<span>{money(c.vb, 'totalWithdrawal')}</span></span>{' '}
        {num(c.vb, 'isedit') > 0 && (
          <button type="button" className="btn btn-primary" id="btnbulkprocess" onClick={() => {
            const ids = c.rows.map(idOf).filter((x) => picked.includes(x)) // only rows that are on the screen now
            if (!ids.length) return showAlert('Please select atleast one row.')
            setF(NO_PAYOUT)
            setBulk(ids)
          }}>Processed Selected</button>
        )}
        {bulk && (
          <Modal title={`Processed Selected (${bulk.length})`} size="modal-md" onClose={() => setBulk(null)}>
            <div className="text-dark" id="divMessageForbulk"><PayoutForm f={f} set={(p) => setF((s) => ({ ...s, ...p }))} hold busy={busy} submit={() => submit(c)} canEdit /></div>
          </Modal>
        )}
      </div>
    ),
    columns: (c) => [
      { head: <><input type="checkbox" id="chkbulkRejectOrPaid" aria-label="Select all" checked={c.rows.length > 0 && c.rows.every((r) => picked.includes(idOf(r)))} onChange={(e) => setPicked(e.target.checked ? c.rows.map(idOf) : [])} /> S.No.</>,
        cell: (r, x, i) => <><input type="checkbox" className="chkbulkRejectPaid" aria-label="Select" checked={picked.includes(idOf(r))} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, idOf(r)] : s.filter((y) => y !== idOf(r))))} /> {running.cell(r, x, i)}</> },
      col('Date', 'Date'), { head: 'Username', cell: (r) => `${str(r, 'UserName')} (${str(r, 'FullName')})` }, col('Mobile No.', 'PHONE'),
      { head: 'Account No.', cell: (r) => <Account key={idOf(r)} row={r} /> }, amt('Payable Amount', 'PayableAmount'),
      { head: 'Status', cell: (r, x) => <Withdrawal key={idOf(r)} row={r} ctx={x} /> }, col('Activity By', 'ActivityByUserId'),
    ],
    footer: (c) => (c.rows.length ? <tr><td /><td /><td /><td /><td>Total:</td><td>{money(c.vb, 'totalWithdrawal')}</td><td /><td /></tr> : null),
  }
  return <ReportPage report={report} />
}

export const moneyReports: Report[] = [fundRequests, cpRequests, subscriptions]
