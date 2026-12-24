// One entry per list view of MLM_Adminpanel/Common/Views/AdminPanel. Columns, filters and texts follow the .cshtml files.
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '../components/Modal'
import { PackageLink } from '../components/PackagePopup'
import { Remark } from '../components/Remark'
import { amt, col, has, type Column, type Ctx, type Filter, type Report } from '../components/ReportPage'
import { call, errorText, type Row } from '../lib/api'
import { date, get, isMinDate, money, num, str, truthy } from '../lib/format'
import * as L from '../lib/lists'
import { showAlert, showSuccess } from '../lib/popup'

const P = '/AdminPanel/'
const CURRENCY = 'INR'
const MEMBER_PORTAL_URL =
  (import.meta.env.VITE_MEMBER_PORTAL_URL as string | undefined)?.replace(/\/+$/, '') ||
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5174'
    : 'https://partners.commerzaa.com')

function MemberLoginLink({ loginId }: { loginId: string }) {
  const [busy, setBusy] = useState(false)
  if (!loginId) return null
  const handleClick = async () => {
    if (busy) return
    const tab = window.open('about:blank', '_blank')
    setBusy(true)
    try {
      const res = await call<{ token?: string }>('/All_Member_List/LoginAsMember', { loginId })
      if (!res?.token) throw new Error('Unable to generate member login session.')
      const url = `${MEMBER_PORTAL_URL}/member/login#impersonate=${encodeURIComponent(res.token)}`
      if (tab) tab.location.href = url
      else window.open(url, '_blank', 'noopener')
    } catch (e) {
      if (tab) tab.close()
      showAlert(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <a
      role="button"
      className="text-primary font-weight-bold"
      title={`Login to Member Portal as ${loginId}`}
      onClick={handleClick}
    >
      {busy ? `${loginId}...` : loginId}
    </a>
  )
}

type PartnerPassword = { plid: number; pmid: number; loginId: string; businessType: string; password: string }
type MemberDetail = { regno: number; loginId: string; memberPassword: string; partners: PartnerPassword[] }

function PasswordEditor({ label, account, password, onSave }: {
  label: string
  account: string
  password: string
  onSave: (password: string) => Promise<void>
}) {
  const [visible, setVisible] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const save = async () => {
    if (!newPassword) return showAlert('New password cannot be blank.')
    if (newPassword.length < 6) return showAlert('Password must contain at least 6 characters.')
    if (newPassword !== confirmPassword) return showAlert('New password and confirmation do not match.')
    if (!confirm(`Change the ${label.toLowerCase()} password for ${account}?`)) return
    setSaving(true)
    try {
      await onSave(newPassword)
      setNewPassword('')
      setConfirmPassword('')
      showSuccess(`${label} password changed successfully.`)
    } catch (e) {
      showAlert(errorText(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="card border-0 shadow-sm mb-3" style={{ background: '#f8fafc' }}>
      <div className="card-body p-3 p-md-4">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div>
            <div className="fw-bold text-dark">{label} login</div>
            <div className="small text-muted">{account}</div>
          </div>
          <span className="badge badge-light-primary px-3 py-2">{label}</span>
        </div>
        <label className="small fw-bold text-muted mb-1">Current password</label>
        <div className="input-group mb-3">
          <input className="form-control" type={visible ? 'text' : 'password'} value={password} readOnly aria-label={`${label} password`} />
          <button type="button" className="btn btn-outline-primary" onClick={() => setVisible(!visible)}>
            <i className={`bx ${visible ? 'bx-hide' : 'bx-show'} mr-1`} /> {visible ? 'Hide' : 'Show'}
          </button>
        </div>
        <div className="border-top pt-3">
          <div className="small fw-bold text-dark mb-2">Set a new password</div>
          <div className="row">
            <div className="col-md-6 mb-2 mb-md-0">
              <input className="form-control" type="password" autoComplete="new-password" placeholder="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="col-md-6">
              <input className="form-control" type="password" autoComplete="new-password" placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>
          <div className="d-flex align-items-center justify-content-between mt-3">
            <span className="small text-muted">Use at least 6 characters.</span>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>
              {saving ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function MemberPassword({ row }: { row: Row }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [detail, setDetail] = useState<MemberDetail | null>(null)
  const regno = str(row, 'Regno')
  const username = str(row, 'Username')

  const load = async () => {
    if (loading) return
    setOpen(true)
    setLoading(true)
    try {
      const detail = await call<MemberDetail>('/All_Member_List/GetMemberDetail', { regno })
      setDetail(detail)
    } catch (e) {
      setOpen(false)
      showAlert(errorText(e))
    } finally {
      setLoading(false)
    }
  }

  const close = () => {
    setOpen(false)
    setDetail(null)
  }

  const saveMember = async (newPassword: string) => {
      const result = String(await call('/Change_Password_by_Admin/ChangePassword', {
        getRegNo: regno,
        getselectedval: '1',
        newpass: newPassword,
        username,
      }))
      if (result.toLowerCase() !== 'ok') throw new Error(result || 'Password could not be changed.')
      setDetail((current) => current ? { ...current, memberPassword: newPassword } : current)
  }

  const savePartner = async (partner: PartnerPassword, newPassword: string) => {
    const result = await call<{ status?: string; message?: string }>('/All_Member_List/ChangePartnerPassword', {
      regno,
      plid: partner.plid,
      newPassword,
    })
    if (String(result?.status) !== 'true') throw new Error(result?.message || 'Partner password could not be changed.')
    setDetail((current) => current ? {
      ...current,
      partners: current.partners.map((item) => item.plid === partner.plid ? { ...item, password: newPassword } : item),
    } : current)
  }

  return (
    <>
      <button type="button" className="btn btn-sm btn-outline-primary" disabled={loading} onClick={load}>
        <i className="bx bx-key mr-1" /> Manage Passwords
      </button>
      {open && (
        <Modal title={<>Manage passwords <span className="text-muted font-weight-normal">— {username}</span></>} size="modal-lg" onClose={close} locked={loading}>
          {loading && <div className="text-center py-5"><div className="spinner-border text-primary" role="status" /><div className="text-muted mt-2">Loading accounts...</div></div>}
          {!loading && detail && (
            <>
              <div className="alert alert-info mb-3">
                <i className="bx bx-info-circle mr-1" /> View or update the member login and each linked partner-shop login separately.
              </div>
              <PasswordEditor label="Member" account={detail.loginId || username} password={detail.memberPassword} onSave={saveMember} />
              {detail.partners.map((partner) => (
                <PasswordEditor key={partner.plid} label={partner.businessType || 'Partner'} account={partner.loginId || `Partner #${partner.pmid}`} password={partner.password} onSave={(password) => savePartner(partner, password)} />
              ))}
              {!detail.partners.length && <div className="alert alert-light border mb-0"><i className="bx bx-store mr-1" /> No linked partner account.</div>}
            </>
          )}
        </Modal>
      )}
    </>
  )
}
const text = (name: string, label: string): Filter => ({ name, label })
const pick = (name: string, options: L.Option[]): Filter => ({ name, options })
const day = (name: string, label: string): Filter => ({ name, label, kind: 'date' })
const digits = (name: string, label: string): Filter => ({ name, label, numeric: true })
const dates = [day('fromDate', 'From Date'), day('toDate', 'To Date')]
const search = (label = 'Enter Search Text', options = L.searchBy) => [pick('SearchField', options), text('SearchValue', label)]
const main = text('MainSearch', 'Search')

const serial = (head = 'S.No.') => col(head, 'ROWNUMBER')
const counter = (head: string): Column => ({ head, cell: (_r, _c, i) => i + 1 })
const running = (head = 'S.No.'): Column => ({ head, cell: (_r, c, i) => ((num(c.vb, 'CurrentPage') || 1) - 1) * num(c.vb, 'dynamicpagging') + 1 + i })
const dateCol = (head: string, field: string, format = 'dd-MMM-yyyy'): Column => ({ head, cell: (r) => date(r, field, format) })
const orNA = (head: string, field: string): Column => ({ head, cell: (r) => (isMinDate(r, field) ? 'N/A' : date(r, field, 'dd-MMM-yyyy HH:mm tt')) })
const clip = (head: string, field: string): Column => ({ head, cell: (r) => <span title={str(r, field)}>{str(r, field).slice(0, 20)}</span> })
const joinDate = (head: string): Column => ({ head, cell: (r) => (str(r, 'RegDate').trim() === 'Jan 1 1900 12:00AM' ? 'N/A' : str(r, 'RegDate')) })
const remarkCol = (head: string): Column => ({ head, cell: (r) => <Remark particular={str(r, 'Particular')} remark={str(r, 'Remark')} /> })
const packageCol = (extra = false): Column => ({
  head: 'Package', cell: (r) => <PackageLink regno={str(r, 'Regno')} user={str(r, 'LoginId')} count={str(r, 'PackageCount')} extraColumn={extra} />,
})

const cells = (...v: ReactNode[]) => <tr className="trtotal">{v.map((x, i) => <td key={i}>{x}</td>)}</tr>
/** Totals row shown only when there are rows. */
const some = (fn: (c: Ctx) => ReactNode) => (c: Ctx) => (c.rows.length ? fn(c) : null)
const totalInr = some((c) => <tr className="trtotal"><td colSpan={3} className="padding-left-0">Total : (INR) <span>{money(c.vb, 'TOTALAVAILABLES')}</span></td></tr>)
const total = `Total Amount:(${CURRENCY})`

const shield = (r: Row) => (str(r, 'Activestatus') === 'DEACTIVE'
  ? <i title="Freezed/blocked account" style={{ color: '#f33030fa' }} className="bx bxs-check-shield" />
  : <i title="Active account" className="text-success bx bxs-check-shield" />)
const isDr = (field: string) => (r: Row) => str(r, field).toUpperCase() === 'DR'
const crdr = (dr: (r: Row) => boolean, crField: string, drField: string): Column[] => [
  { head: 'Type', cell: (r) => <span className={dr(r) ? 'text-danger' : 'text-success'}>{dr(r) ? 'Dr' : 'Cr'}</span> },
  { head: `Amount (${CURRENCY})`, cell: (r) => <>{money(r, dr(r) ? drField : crField)} <i className={dr(r) ? 'bx bx-down-arrow-alt text-danger' : 'bx bx-up-arrow-alt text-success'} /></> },
]

const ranks: L.Option[] = [['0', 'Select Rank'], ['1', 'Associate'], ['2', 'Bronze'], ['3', 'Silver'], ['4', 'Gold'], ['5', 'Platinum'], ['6', 'Diamond']]
const activated: L.Option[] = [['0', 'All'], ['1', 'Activated'], ['2', 'Not Activated']]
const memberFilters = [pick('activationdate', L.dateType), ...dates, ...search(), text('UserDownlineSearch', 'Search Downline'), pick('Side', L.memberSide), pick('orderbydate', L.dateOrder)]
const walletFilters = (first: Filter, second: Filter, remark: string) => [first, second, day('FromDate', 'From Date'), day('ToDate', 'To Date'),
  pick('SearchFields', L.searchBy), text('SearchValue', 'Enter Username For Search'), text('Remark', remark)]
const roles = (v: string) => v.replaceAll('^', ',').replace(/^,/, '')
const held = (r: Row) => (num(r, 'ISHOLD') === 1 ? { backgroundColor: '#b94e4e' } : undefined)

function Unblock({ row, ctx }: { row: Row; ctx: Ctx }) {
  const [busy, setBusy] = useState(false)
  const click = async () => {
    if (busy || !confirm('Are you sure to UNBLOCK this member?')) return
    setBusy(true)
    try {
      const n = await call('/Blocked_Member_List/UpdateStatus', { regno: str(row, 'regNo') })
      if (parseFloat(String(n)) > 0) { showSuccess('Update Member Status Successfully'); ctx.reload() } else showAlert('Error occured. Please try later')
    } catch (e) { showAlert(errorText(e)) } finally { setBusy(false) }
  }
  return <a role="button" className="updatestatus cursor-pointer text-primary" onClick={click}>{str(row, 'status')}</a>
}

/** Activate / deactivate an admin role (List_Admin_Role/UpdateStatus toggles it; live had this button commented out). */
function RoleStatus({ row, ctx }: { row: Row; ctx: Ctx }) {
  const [busy, setBusy] = useState(false)
  const active = num(row, 'status') > 0
  const click = async () => {
    if (busy || !confirm(active ? 'Are you sure, You want to deactivate this role ?' : 'Are you sure, You want to activate this role ?')) return
    setBusy(true)
    try {
      const [, what = '', state = ''] = String(await call('/List_Admin_Role/UpdateStatus', { strrid: str(row, 'EncRid') })).split('^')
      if (what.trim() === 'Update') { showSuccess(`Role successfully ${state.trim() === 'Active' ? 'activated' : 'deactivated'}`); ctx.reload() } else showAlert('Error occurred. Please try later')
    } catch (e) { showAlert(errorText(e)) } finally { setBusy(false) }
  }
  return (
    <a role="button" className="cursor-pointer" title={active ? 'Deactivate Role' : 'Activate Role'} onClick={click}>
      <i className={`bx ${active ? 'bxs-x-circle red-cl' : 'bxs-check-circle green-cl'}`} />
    </a>
  )
}

function Account({ row }: { row: Row }) {
  const [open, setOpen] = useState(false)
  const line = (label: string, f: string) => <div style={{ fontSize: 13, color: '#666666' }}><span className="Strong">{label}</span> <span>{str(row, f)}</span></div>
  return (
    <>
      {str(row, 'ACCOUNTNO')} <a role="button" style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}><i style={{ color: 'orange' }} title="View Details" className="bx bxs-info-circle" /></a>
      {open && (
        <div style={{ textAlign: 'left' }}>
          <h4 style={{ textDecoration: 'underline', marginBottom: 10, color: '#666666' }}>Account Details</h4>
          {line('A/C Holder Name:', 'ACCOUNTHOLDERNAME')}{line('Account No.:', 'ACCOUNTNO')}{line('Bank Name:', 'BANKNAME')}{line('Branch Name:', 'BRANCHNAME')}{line('IFSC Code:', 'IFSC')}
        </div>
      )}
    </>
  )
}

const memberIcons = (r: Row) => (
  <>
    {truthy(r, 'Active') ? <i title="Paid account" className="text-success bx bxs-circle" /> : <i title="Free account" className="bx bxs-circle gray-cl" />}{' '}
    {truthy(r, 'Kycstatus') ? <i title="KYC has been approved" className="bx bxs-bookmark-star green-cl" /> : <i title="KYC not approve yet" className="bx bx-error gray-cl" />}{' '}
    <i title={str(r, 'Activestatus') === 'DEACTIVE' ? 'Freezed/blocked account' : 'Active account'} className={`bx bxs-check-shield ${str(r, 'Activestatus') === 'DEACTIVE' ? 'red-cl' : 'green-cl'}`} />
  </>
)

const incomeColumns = (toFirst: boolean, sn: string, dash: string) => (c: Ctx): Column[] => {
  const top = c.rows[0]
  const pct = (label: string, f: string) => (top ? `${label} ${money(top, f)} %` : `${label}${dash}`)
  const parties = [col('From', 'FROMUSERNAME'), col('To', 'TOUSERNAME')]
  return [running(sn), dateCol('Date', 'DATE'), ...(toFirst ? parties.reverse() : parties), amt('Investment', 'AMOUNT'),
    amt(pct('Comm.', 'COMM_PER'), 'COMM_PER', { title: 'COMMISSION %' }), amt('Total Income', 'TOTALAMOUNT', { title: 'COMMISSION INCOME' }),
    amt(pct('Admin', 'ADMIN_PER'), 'ADMIN_AMT'), amt(pct('TDS', 'TDS_PER'), 'TDS_AMT'), amt('Payble', 'INCOME')]
}
const matchIncome = (title: string, page: string): Report => ({
  title, path: P + page, filters: [...search(), ...dates],
  columns: [serial('S.no.'), col('UserName', 'USERNAME'), col('Name', 'Name'), col('Mobile No', 'MOBILE'), dateCol('Date', 'DATE'), amt('Match Count', 'MatchCount'),
    amt('Total Income', 'TotalIncome'), amt('Admin Charge', 'ADMINCHARGE'), amt('TDS', 'TDS'), amt('Net Income', 'NetIncome')],
  footer: some((c) => cells('', '', '', '', '', total, money(c.vb, 'TOTALINCOMES'), '', '', money(c.vb, 'TOTALNETINCOMES'))),
})
const levelReport = (title: string, page: string, global: boolean): Report => ({
  title, path: P + page, excel: 'excelOnly', empty: 'No record found.... ',
  filters: [pick('RANKID', ranks), ...(global ? [text('MainSearch', 'Global Username')] : []), ...search('Search Text'), ...dates,
    digits('LEVENUMBERto', 'Level To'), digits('LEVENUMBERfrom', 'Level from'), pick('ActivationStatus', activated)],
  columns: [col('S.no.', 'rownumber'), col('Name', 'Name'), col('Username', 'userName'), col('Sponsor', 'spounser_userName'), col('Parent', 'PARENTID'), joinDate('Join Date'),
    ...(global ? [] : [col('Rank', 'RANKNAME')]), col('Level', 'EmpLevel', { align: 'center' })],
})
const merchantReport = (title: string, page: string, mid: Column[]): Report => ({
  title, path: P + page, excel: 'none', pageSizePicker: false, empty: 'No Record Exists .....', filters: [...search('Search Text'), ...dates],
  columns: [col('S.No', 'ROWNUMBER'), dateCol('DATE', 'DATE', 'dd/MM/yyyy hh:mm:tt'), col('Username', 'USERNAME'), col('Name', 'NAME'), ...mid,
    col('Merchant Name ', 'MERCHANTNAME'), col('Merchant Mobile No ', 'MERCHANTMOBILE')],
})

export const reports: Report[] = [
  {
    title: 'All Members List', path: P + 'All-Member-List', live: ['members'], wrapper: 'All_Member_List', rowClass: 'white-space', main,
    filters: [pick('activationdate', L.dateType), ...dates, ...search(), text('downlinesearch', "Member's Downline"), pick('Side', L.memberSide),
      pick('ddlStatus', L.activationStatus), pick('ddlIDStatus', L.memberStatus)],
    columns: [serial(), { head: 'Userid', cell: (r) => <MemberLoginLink loginId={str(r, 'LoginId')} /> },
      { head: 'Username', tdClass: 'wpx-80', cell: (r) => (
        <>{str(r, 'Username')}<br />{memberIcons(r)}{' '}
          <a href={`/AdminPanel/MyDownlineList?plid=${encodeURIComponent(str(r, 'Username'))}`} target="_blank" rel="noopener"><i className="bx bx-sitemap" title="My down line" /></a></>
      ) },
      col('Name', 'Membername', { tdClass: 'memstatus' }), col('Sponsor', 'sponsername'), col('Parent', 'PARENTID'), col('Mobile No', 'mobile', { tdClass: 'white-space' }),
      col('Join Date', 'Regdate', { tdClass: 'white-space' }), { head: 'Activation Date', cell: (r) => (str(r, 'DOC') === '01 Jan 1900' ? 'N/A' : str(r, 'DOC')) },
      { head: 'Password', cell: (r) => <MemberPassword row={r} /> }],
  },
  {
    title: 'Paid Member List', path: P + 'All-Member-List-Paid', live: ['members'], wrapper: 'All_Member_List_paid', rowClass: 'white-space', main, filters: memberFilters, footer: totalInr,
    columns: [serial(), { head: 'Userid', cell: (r) => <MemberLoginLink loginId={str(r, 'LoginId')} /> }, col('Username', 'Username'), { head: 'Name', cell: (r) => <>{str(r, 'Membername')} {shield(r)}</> },
      dateCol('Join Date', 'Regdate', 'dd-MMM-yyyy HH:mm tt'), orNA('Activation Date', 'DOC'), packageCol(), amt('Total ', 'TOTALAMTBYID')],
  },
  {
    title: 'Blocked Member List', path: P + 'Blocked-Member-List', live: ['members'], rowClass: 'white-space',
    filters: [pick('orderbydate', L.dateAscDesc), pick('ddlsearchDownline', [['', '- Search Blocked by Username -'], ['Indivisual', 'Indivisual'], ['Downline', 'Downline']]),
      pick('LeftRight', [['', '- Search Blocked -'], ['1', 'Left'], ['2', 'Right']]),
      ...search('Search text', [['', '- Search Option -'], ['loginid', 'Username'], ['membername', 'Name'], ['MOBILE', 'Mobile'], ['Emailid', 'Email ID']]), ...dates],
    columns: [serial(), col('Reg. Date', 'Regdate'), col('Username', 'userName'), col('Name', 'Membername'), col('Mobile', 'mobile'), col('Email Id', 'emailid'),
      clip('Remark', 'remark'), { head: 'Status', cell: (r, c) => <Unblock row={r} ctx={c} /> }],
  },
  {
    title: 'My Downline list', path: P + 'MyDownlineList', live: ['members'], main: text('plid', 'Search'), filters: memberFilters, empty: 'No record exists !',
    columns: [serial(), col('Name', 'Name'), col('Username', 'userName', { width: '10%' }), amt('Amount', 'PaidBV'), col('Statename', 'status'), col('Cityname', 'CityName'), col('Mobile No.', 'Mobile'),
      col('Joining Date', 'RegDate', { width: '15%' }), { head: 'Activation Date', cell: (r) => (has(r, 'DOC') ? str(r, 'DOC') : 'Not Activated') },
      { head: 'C Points', cell: (r) => num(r, 'kitprice').toFixed(0) }],
    footer: (c) => cells('', '', '', '', '', '', '', '', 'Total BV', str(c.vb, 'totalBV')),
  },
  {
    title: 'Gernation Member List', path: P + 'All-gernation-List', live: ['members'], rowClass: 'white-space', main, filters: memberFilters, footer: totalInr,
    columns: [serial(), { head: 'Userid', cell: (r) => <MemberLoginLink loginId={str(r, 'LoginId')} /> }, col('Username', 'Username'), { head: 'Name', cell: (r) => <>{str(r, 'Membername')} {shield(r)}</> }, col('Parent Username', 'PARENTUSERNAME'),
      dateCol('Join Date', 'Regdate', 'dd-MMM-yyyy HH:mm tt'), orNA('Activation Date', 'DOC'), packageCol(true), amt('CP Points ', 'KITPRICE')],
  },
  {
    title: 'Binary Downline', path: P + 'all-downline-member-list', live: ['members'], empty: 'No record exists !',
    filters: [pick('Side', L.memberSide), pick('orderbylevel', L.levelOrder), ...search('Search text'), text('FromLevel', 'Level from'), text('ToLevel', 'Level To')],
    columns: [serial(), col('Name', 'Name'), col('Username', 'userName'), col('Sponsor', 'sponser_username'), col('Parent', 'PARENTID'),
      { head: 'Side', cell: (r) => ['', 'Left', 'Right'][num(r, 'side')] ?? '' }, col('Level', 'EmpLevel'), amt('Purchase', 'kitprice'), col('Status', 'status')],
    footer: (c) => cells('', '', '', '', '', '', 'Total', money(c.vb, 'TotalInvesments'), ''),
  },
  levelReport('My Level Downline List', 'Level_DownLine', false),
  levelReport('Global Upline List', 'global-upline', true),
  {
    title: 'BlockUnblock History', path: P + 'BlockUnblock-History', live: ['members'], filters: [pick('orderbydate', L.dateOrder), ...search('Search text'), ...dates],
    columns: [serial(), col('Username', 'USERNAME'), col('Mobile', 'MOBILE'), col('Email Id', 'EMAILID'), col('Blocked ', 'Blocked_date'), col('Registration', 'REGDATE'), col('Activation', 'DOC'), col('Remark', 'REMARK')],
  },
  {
    title: 'Direct Referral List', path: P + 'direct-referral-list', live: ['members'], inlineFilters: true, empty: 'No record exists !',
    filters: [pick('orderbydate', L.dateAscDesc), day('fromDate', 'Join From Date'), day('toDate', 'Join To Date')],
    columns: [serial(), col('Username', 'UserName'), col('Name', 'Name'), col('Join Date', 'Regdate'), col('Activation Date', 'DOC'), col('Mobile No.', 'mobile'), col('Email ID', 'Emailid'),
      { head: 'Status', cell: (r) => (truthy(r, 'Active') ? <span style={{ color: '#66d203' }}>Active</span> : <span style={{ color: 'red' }}>In-Active</span>) }],
  },
  {
    title: 'Member Wise INR Wallet Statements', path: P + 'Ewallet-statements', live: ['wallet'],
    filters: walletFilters(pick('SearchField', L.crDr), pick('orderbydate', L.dateOrder), 'Enter Particular For Search'),
    columns: [serial(), col('Date', 'Date'), col('Username', 'Username'), col('Name', 'MemberName'), col('Mobile', 'Mobile'), ...crdr(isDr('type'), 'Amount', 'DRAMOUNT'), remarkCol('Particulars')],
    footer: some((c) => (
      <tr className="trtotal">
        <td colSpan={3}>Total <span className="text-danger">DR</span> Amount [INR] : <span>{money(c.vb, 'TotalDR')}</span></td>
        <td colSpan={3}>Total <span className="text-success">CR</span> Amount [INR] : <span>{money(c.vb, 'TotalCR')}</span></td><td /><td />
      </tr>
    )),
  },
  {
    title: 'E-Wallet Statement', path: P + 'E-Wallet-Cr-Dr', live: ['wallet'], filters: walletFilters(pick('orderbydate', L.dateOrder), pick('SearchField', L.crDr), 'Enter Remark For Search'),
    columns: [serial(), col('Process Date', 'Date'), col('Username', 'Username'), col('Name', 'MemberName'), col('Paymode', 'PAYMODE'), ...crdr(isDr('type'), 'Amount', 'DRAMOUNT'),
      { head: 'Remarks', cell: (r) => <span title={str(r, 'Particular')}>{str(r, 'Remark')}</span> }],
  },
  {
    title: 'Commission Statement', path: P + 'Working-Statement', empty: ' No record found.... ',
    filters: [pick('orderbydate', L.dateOrder), pick('CrDrType', L.crDr), ...search(), ...dates, text('username', 'Enter Username'), text('Particular', 'Enter Particular')],
    columns: [serial(), col('Date', 'ProcessDate'), col('Username', 'USERNAME'), col('Name', 'Name'), ...crdr((r) => num(r, 'Dr_Amount') > 0, 'Cr_Amount', 'Dr_Amount'),
      amt(`Balance (${CURRENCY})`, 'Balance'), remarkCol('Particulars')],
  },
  {
    title: 'Debit Shopping History', path: P + 'Shopping-Wallet-Statement', excel: 'excelOnly', empty: 'No record found.... ', main: text('MainSearch', 'Enter Search Text'),
    filters: [pick('CrDrType', [['', '-- Select--'], ['DR', 'Dr'], ['CR', 'Cr']]), ...dates, ...search('Search Text', L.searchBy1), text('username', 'Enter Username'), text('Particular', 'Enter Particular')],
    columns: [counter('S.NO.'), dateCol('Date', 'ProcessDate', 'dd/MM/yyyy'), col('Username', 'USERNAME'), col('Name', 'Name'),
      ...crdr((r) => str(r, 'CrDrType').toUpperCase() !== 'CR', 'Cr_Amount', 'Dr_Amount'), amt(`Balance (${CURRENCY})`, 'Balance'), { ...remarkCol('Particular'), width: '30%' }],
  },
  merchantReport('Sales Report ', 'member-all_cp-point', [col('Order No', 'ORDERNO'), amt('C Points', 'TOTALAMOUNT'), amt('Distribution points', 'CPOINT'), amt('Income Wallet ', 'AMOUNT')]),
  merchantReport('Merchant Transfer Distribute ', 'merchant-transfer-distribute', [amt('C Points', 'TOTALPOINT'), amt('Distribution points', 'CPOINT'), amt('Income Wallet ', 'INCOME'),
    amt('Gernation', 'GERNATION'), amt('Purchase ', 'PURCHASE'), amt('Repurchase ', 'REPURCHASE'), amt('Admin ', 'ADMIN')]),
  {
    title: 'Referral Bonus', path: P + 'referral-bonus-report', wrapper: 'ReferralBonus',
    filters: [pick('orderbydate', L.dateOrder), ...search('Enter Search Text', L.searchFromTo), { ...pick('IsHold', L.isHold), hidden: true }, ...dates],
    columns: incomeColumns(false, 'S.No.', ''),
    // The C# total row leaves the Admin total out, so TDS and Payble totals sit one column early. Kept as it was.
    footer: some((c) => cells('', '', '', total, money(c.vb, 'TOTALAMOUNT'), '', money(c.vb, 'TOTALAmounts'), money(c.vb, 'TOTALTDSCharge'), money(c.vb, 'TOTALINCOMES'), '')),
  },
  {
    title: 'Rollup Bonus', path: P + 'Rollup-bonus-report', filters: [pick('orderbydate', L.dateOrder), ...search(), ...dates], columns: incomeColumns(true, 'Sr.No.', ' %'),
    footer: some((c) => cells('', '', '', total, money(c.vb, 'TOTALAMOUNT'), '', money(c.vb, 'TOTALAmounts'), money(c.vb, 'TOTALAdminCharge'), money(c.vb, 'TOTALTDSCharge'), money(c.vb, 'TOTALINCOMES'))),
  },
  matchIncome('Smart Work Income', 'smart-work-income'),
  {
    title: 'Leadership Bonus', path: P + 'leadership-bonus-report', filters: [...search(), pick('IsHold', L.isHold), ...dates], rowStyle: held,
    columns: [serial(), col('Date ', 'DATE'), col('From Username', 'FROMUSERNAME'), col('To Username', 'TOUSERNAME'), amt('Investment', 'AMOUNT'), amt('Comm.', 'COMM_PER'),
      { head: 'Total Income', cell: (r) => (num(r, 'INCOME') + num(r, 'TDS_AMT') + num(r, 'ADMIN_AMT')).toFixed(2) },
      amt('Admin Ch.', 'ADMIN_AMT'), amt('TDS', 'TDS_AMT'), amt('Net Income', 'INCOME'), col('LEVEL', 'LEVEL')],
    footer: some((c) => cells('', '', '', '', '', '', '', '', total, money(c.vb, 'TOTALINCOMES'), '')),
  },
  {
    title: 'Binary Level Income', path: P + 'binary-level-income', filters: [...search(), pick('IsHold', L.isHold), ...dates], rowStyle: held,
    columns: (c) => {
      const top = c.rows[0]
      // C# hid these cells row by row while the header followed row 1, which shifted columns. Here both follow row 1.
      const tax = (label: string, per: string, f: string) => (!top ? [amt(`${label} %`, f)] : num(top, per) > 0 ? [amt(`${label} ${money(top, per)} %`, f)] : [])
      return [serial('Sr.No.'), dateCol('Date ', 'DATE'), col('From', 'FROMUSERNAME'), col('To', 'TOUSERNAME'), amt('Investment', 'AMOUNT'), amt('Comm. %', 'COMM_PER', { title: 'COMMISSION %' }),
        amt('Earned', 'TOTALAMOUNT', { title: 'COMMISSION INCOME' }), ...tax('Admin', 'ADMIN_PER', 'ADMIN_AMT'), ...tax('TDS', 'TDS_PER', 'TDS_AMT'), amt('Payble Amount', 'INCOME'), col('Level', 'LEVEL')]
    },
    footer: some((c) => cells('', '', '', total, money(c.vb, 'TOTALINCOMES'), '')),
  },
  matchIncome('Auto Purchase Income', 'auto-purchase-income'),
  {
    title: 'Upgrade Member List', path: P + 'Upgrade-package-List', live: ['subscriptions', 'members'], empty: 'No Record Found...', filters: [pick('orderbydate', L.dateOrder), ...search('Search Text'), ...dates],
    columns: [col('Sr. No.', 'rownumber', { align: 'center' }), col('Username', 'username', { align: 'center' }), col(' Date', 'Date', { align: 'center' }),
      { head: 'Old Package ', align: 'center', cell: (r) => <>{str(r, 'OldTitle')} <span>({money(r, 'OldPrice')})</span></> },
      { head: 'New Package', align: 'center', cell: (r) => <>{str(r, 'NewTitle')} <span>({money(r, 'NewPrice')})</span></> }, col('PayMode', 'Paymode', { align: 'center' })],
  },
  {
    title: 'Payout History', path: P + 'withdrawal-history', live: ['withdrawals'], filters: [...search('Search Value'), pick('ListStatus', L.processPaid), pick('orderbydate', L.dateOrder), ...dates],
    columns: [running(), col('Date', 'DATE'), { head: 'Username', cell: (r) => `${str(r, 'USERNAME')} (${str(r, 'NAME')})` }, { head: 'Account No.', cell: (r) => <Account row={r} /> },
      amt('Withdrawal Amt', 'WITHDRAWALAMT'),
      { head: 'Status', cell: (r) => { const s = str(r, 'STATUS'); return s === 'Processed' || s === 'PAID' ? <span style={{ color: s === 'PAID' ? 'green' : 'pink' }}>{s.toUpperCase()}</span> : '' } }],
    footer: some((c) => cells('', '', '', 'Total Amount:', money(c.vb, 'totalw'), '')),
  },
  {
    title: 'Member Role List', path: P + 'List-Member-Role', pager: false, empty: ' No Data Exists.... ',
    columns: [counter('Sr No'), col('Role Name', 'roleName'), col('Description', 'description'), { head: 'Status', cell: (r) => (num(r, 'status') > 0 ? 'Active' : 'Deactive') }],
  },
  {
    title: 'Role List', path: P + 'List-Admin-Role', pager: false, empty: 'No Data Exists.... ',
    filters: [...search('Search Value'), pick('orderbydate', L.dateOrder), pick('Side', L.memberSide), ...dates, text('Userdownlinemember', 'Search Downline Member')],
    columns: [counter('Sr No'), col('Role Name', 'roleName'), col('Description', 'description'), col('Employee ID', 'Emp_LoginID'), dateCol('CreatedOn', 'date', 'dd-MMM-yyyy hh:mm tt'),
      { head: 'UpdatedOn', cell: (r) => (isMinDate(r, 'Updatedate') ? 'NA' : date(r, 'Updatedate', 'dd-MMM-yyyy hh:mm tt')) },
      { head: 'Status', cell: (r) => (num(r, 'status') > 0 ? 'Active' : 'Deactive') },
      { head: 'Action', cell: (r, c) => (has(r, 'EncRid') ? <><Link title="Edit Role" to={`${P}add-Admin-Role?RollNumber=${encodeURIComponent(str(r, 'EncRid'))}`}><i className="bx bxs-edit" /></Link> <RoleStatus key={str(r, 'rid')} row={r} ctx={c} /></> : '') }],
  },
  {
    title: 'Employee List', path: P + 'employee-list', empty: 'No Record Found.!!',
    filters: [pick('status', [['', '-Status-'], ['1', 'Active'], ['0', 'Deactive']]),
      ...search('Search Value', [['', '- Search By -'], ['Emp_LoginID', 'Emp Id'], ['Emp_Name', 'Name'], ['Emp_Email', 'E-Mail'], ['Emp_Mobile', 'Mobile']])],
    columns: [serial('Sr No'),
      { head: 'Emp. Id', cell: (r) => <>{str(r, 'EMP_CODE')}<br />{has(r, 'EncCode') && <Link title="Edit Employee" to={`${P}new-employee?Emp_Code=${encodeURIComponent(str(r, 'EncCode'))}`}><i className="bx bxs-info-circle orange-cl" /></Link>} <i title={str(r, 'STATUS') === 'Active' ? 'Active Account' : 'Blocked Account'} className={`bx bxs-check-shield ${str(r, 'STATUS') === 'Active' ? 'green-cl' : 'red-cl'}`} /></> },
      col('Name', 'EMP_NAME'), col('Email', 'EMP_EMAIL'), col('Contact', 'EMP_MOBILE'), { head: 'Admin Roles', cell: (r) => roles(str(r, 'TOTALROLES')) },
      { head: 'Dashboard Roles', cell: (r) => roles(str(r, 'dashboard_role')) },
      { head: 'GA Key Status', cell: (r) => (get(r, 'QRCODEISACTIVE') == null ? '' : truthy(r, 'QRCODEISACTIVE') ? 'Enable' : 'Disable') }],
  },
  {
    title: 'All Ticket List', path: P + 'All-Ticket', live: ['tickets'],
    filters: [pick('orderbydate', L.dateAscDesc), pick('status', [['0', '-Select Status-'], ['1', 'Unattended'], ['2', 'Pending'], ['3', 'Inprocess'], ['4', 'Solved']]),
      ...search('Search Text', [['', '- Search Option -'], ['1', 'Ticket No.'], ['2', 'Name'], ['3', 'Username'], ['4', 'Category'], ['5', 'Mobile']]), ...dates],
    columns: [serial(), col('Date', 'date'), col('Ticket No.', 'ticketno'), col('Username', 'username'), col('Name', 'name'), col('Mobile', 'PHONE'), col('Category', 'categoryname'),
      clip('Subject', 'subject'), clip('Message', 'message'),
      { head: 'Reply Date', cell: (r) => <span title={`${str(r, 'fulllastUpdate')} ${str(r, 'lastAdminReply')}`.trim()}>{str(r, 'lastupdate')}</span> }, col('Status', 'status')],
  },
]
