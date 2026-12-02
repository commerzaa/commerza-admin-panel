// Create_Ticket, Change_Password_by_Admin, Visitor_news, Manage_kits, add_Admin_Role, New_Employee. Texts follow the .cshtml files.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { call, errorText, exportExcel, loadPage, type Row } from '../lib/api'
import { num, str, truthy } from '../lib/format'
import { cleanHtml, imageUrl, newsHtml } from '../lib/html'
import { showAlert, showSuccess } from '../lib/popup'
import { useStylesheets } from '../lib/useStylesheets'

const P = '/AdminPanel/'
const rowsOf = (d: Row | null, f = 'Model') => (Array.isArray(d?.[f]) ? d[f] : []) as Row[]
export const Field = ({ label, req, children }: { label: ReactNode; req?: boolean; children: ReactNode }) => (
  <div className="form-group"><label className="control-label">{label} {req && <span className="required text-danger">*</span>}</label>{children}</div>
)
const digits = (s: string) => s.replace(/\D/g, '')
export const decimal = (s: string) => s.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')

export function usePage(path: string, params: Row, title: string) {
  const [data, setData] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  const key = JSON.stringify(params)
  useEffect(() => {
    let alive = true
    document.title = title
    setError('')
    setData(null)
    loadPage(path, JSON.parse(key)).then((d) => { if (alive) setData(d) }, (e) => { if (alive) setError(errorText(e)) })
    return () => { alive = false }
  }, [path, key, title, tick])
  return { data, error, reload: () => setTick((t) => t + 1) }
}

/** Runs a submit handler once at a time and shows its error. */
export function useBusy() {
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try { await fn() } catch (e) { showAlert(errorText(e)) } finally { setBusy(false) }
  }
  return [busy, run] as const
}

const MAX_IMAGE = 5 * 1024 * 1024
export const readImage = (f: File) => new Promise<string>((ok, fail) => {
  if (!/^image\/(jpeg|png|gif)$/.test(f.type)) return fail(new Error('Please Select Only Image File !'))
  if (f.size > MAX_IMAGE) return fail(new Error('Image must be smaller than 5 MB.'))
  const r = new FileReader()
  r.onload = () => ok(String(r.result))
  r.onerror = () => fail(new Error('The image could not be read.'))
  r.readAsDataURL(f)
})

// ------------------------------------------------------------------------------------------------------ Create Ticket
const SLOTS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eightth', 'Nineth', 'Tenth']
const NO_PARAMS: Row = {}

export function CreateTicket() {
  const ready = useStylesheets(['/Design/views/Create_Ticket.css'])
  const { data, error } = usePage(P + 'Create-Ticket', NO_PARAMS, 'Create Ticket')
  const navigate = useNavigate()
  const empty = { category: '', memberid: '', subject: '', message: '' }
  const [f, setF] = useState(empty)
  const [memberName, setMemberName] = useState('')
  const [badMember, setBadMember] = useState(false)
  const [images, setImages] = useState<string[]>([])
  const [busy, run] = useBusy()
  const checked = useRef('')
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const check = async () => {
    const id = f.memberid.trim()
    if (!id || checked.current === id) return
    try {
      const [flag, name = ''] = (await call<string>('/Common/ValidateMemberID', { MemberID: id })).split('^')
      if (flag.trim() === 'valid|') { checked.current = id; setMemberName(name.trim()); setBadMember(false) }
      else { setMemberName(''); setBadMember(true); setF((s) => ({ ...s, memberid: '' })); showAlert('Enter valid Member ID') }
    } catch (e) { showAlert(errorText(e)) }
  }
  const reset = () => { setF(empty); setMemberName(''); setImages([]); setBadMember(false); checked.current = '' }
  const submit = () => run(async () => {
    if (!f.category) return showAlert('Please Select Category !')
    if (!f.memberid.trim()) { setBadMember(true); return showAlert('Please Enter Username') }
    if (!f.subject.trim()) return showAlert('Please Enter Subject')
    if (!f.message.trim()) return showAlert('Please Enter Message')
    if (!confirm('Are you sure?')) return
    const cat = rowsOf(data, 'categories').find((c) => str(c, 'catid') === f.category)
    const r = await call<string>('/Create_Ticket/CreateTicket', {
      category: f.category, memberid: f.memberid.trim(), subject: f.subject.trim(), message: f.message.trim(), popupimg: '', CategoryName: str(cat, 'categoryname'),
      ...Object.fromEntries(SLOTS.map((s, i) => [`ImgPreview${s}`, images[i] ?? ''])),
    })
    if (r !== 'ok') return showAlert('Some error occured !')
    showSuccess('Ticket successfully created !')
    navigate(P + 'All-Ticket')
  })
  if (!ready) return null
  return (
    <div id="divcategory" className="form-box-product panel display-block"><div className="panel-body"><div className="row"><div className="col-md-6"><div className="common-box">
      {error && <p className="text-danger">{error}</p>}
      <Field label="Category" req>
        <select id="ddlCategory" className="form-control" value={f.category} onChange={set('category')}>
          <option value="">----- Select Category -----</option>
          {rowsOf(data, 'categories').map((c) => <option key={str(c, 'catid')} value={str(c, 'catid')}>{str(c, 'categoryname')}</option>)}
        </select>
      </Field>
      <Field label="Username" req>
        <input type="text" id="txtMemberID" className="form-control" style={badMember ? { border: '1px solid red' } : undefined} value={f.memberid}
          onChange={(e) => { checked.current = ''; setMemberName(''); setBadMember(false); set('memberid')(e) }} onBlur={check} />
        <span id="spmember">{memberName}</span>
      </Field>
      <Field label="Subject" req><input type="text" id="txtSubject" className="form-control" value={f.subject} onChange={set('subject')} /></Field>
      <Field label="Upload Image (if any)">
        {images.length < SLOTS.length && (
          <div className="file-uploader">
            <input key={images.length} type="file" accept="image/*" className="imagefile-input form-control"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) readImage(file).then((d) => setImages((s) => [...s, d]), (x) => showAlert(errorText(x))) }} />
          </div>
        )}
        {images.length > 0 && (
          <div className="upload-image-container">
            {images.map((src, i) => (
              <div className="preview-img" key={i}>
                <img className="imgpreview" alt={`Attachment ${i + 1}`} src={src} />
                <div className="addmore lessmore" role="button" aria-label="Remove image" onClick={() => setImages((s) => s.filter((_, n) => n !== i))}><i className="bx bx-x" /></div>
              </div>
            ))}
          </div>
        )}
      </Field>
      <Field label="Message"><textarea id="txtmsgbox" rows={3} className="form-control" value={f.message} onChange={set('message')} /></Field>
      <div className="form-group mt-3">
        <input type="button" id="btntransferFund" value="Submit Ticket" className="btn btn-info" disabled={busy} onClick={submit} />{' '}
        <input type="button" id="btnReset" value="Reset" className="btn btn-warning" onClick={reset} />
      </div>
    </div></div></div></div></div>
  )
}

// --------------------------------------------------------------------------------------------------- Change Password
export function ChangePassword() {
  const [user, setUser] = useState('')
  const [member, setMember] = useState<string[] | null>(null)
  const [type, setType] = useState('0')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [bad, setBad] = useState('')
  const [busy, run] = useBusy()
  const found = useRef('')
  useEffect(() => { document.title = 'Change Password' }, [])
  const reset = () => { setUser(''); setMember(null); setType('0'); setPass(''); setBad(''); found.current = '' }
  const lookup = async () => {
    const id = user.trim()
    if (!id || found.current === id) return
    setMember(null)
    try {
      const r = (await call<string>('/Change_Password_by_Admin/Getusernamepassword', { memberid: id, Type: type })).trim()
      if (!r || r.startsWith('Invalid')) { setBad('user'); setUser(''); return showAlert('Invalid User ID !') }
      found.current = id
      setBad('')
      setMember(r.split('^'))
    } catch (e) { showAlert(errorText(e)) }
  }
  const submit = () => run(async () => {
    if (!member || !num({ r: member[0] }, 'r')) return setBad('user')
    if (type === '0') return setBad('type')
    if (!pass.trim()) { setBad('pass'); return showAlert('Please Enter New Password.') }
    if (pass.trim() === member[2]?.trim()) { setBad('pass'); return showAlert('New Password And Old Password is Same !') }
    const r = await call<string>('/Change_Password_by_Admin/ChangePassword', { getRegNo: member[0], getselectedval: type, newpass: pass.trim(), username: user.trim() })
    if (r !== 'ok') return showAlert('Some Error Occurred Please Try Later !')
    showSuccess('Login Password changed Successfully !')
    reset()
  })
  const cls = (k: string) => `mendatory form-control${bad === k ? ' txtErroHover' : ''}`
  return (
    <div className="child-page-content"><div className="row"><div className="col-md-6"><div className="common-box" id="form-box">
      <Field label="Username" req>
        <input type="text" id="txtmemberid" className={cls('user')} style={bad === 'user' ? { border: '1px solid red' } : undefined} autoComplete="off" value={user}
          onChange={(e) => { found.current = ''; setMember(null); setUser(e.target.value) }} onBlur={lookup} />
        {member && (
          <div id="showdetail">
            <label><i className="bx bxs-user" /> Name : <span id="lblname">{member[1]}</span></label>{' '}
            <label><i className="bx bx-mail-send" /> EmailID : <span>{member[4]}</span></label>{' '}
            <label><i className="bx bx-mobile" /> Mobile : <span>{member[5]}</span></label>
          </div>
        )}
      </Field>
      <Field label="Password Type" req>
        <select id="ddlpasswordtype" className={cls('type')} style={bad === 'type' ? { border: '1px solid red' } : undefined} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="0">Select Type</option><option value="1">Login Password</option>
        </select>
        <a title="Type of password for member panel choose according to requirement"><img src="/Images/question-mark.png" alt="Help" /></a>
      </Field>
      <Field label="New Password" req>
        <input type={show ? 'text' : 'password'} id="txtNewpass" className={cls('pass')} autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
        <a id="ViewPassword" role="button" aria-label="Show password" onClick={() => setShow(!show)}><i className={`bx ${show ? 'bx-hide' : 'bx-show'}`} /></a>
      </Field>
      <input type="button" id="btnSubmit" className="btn btn-info" value="Submit" disabled={busy} onClick={submit} />{' '}
      <input type="button" id="btnReset" value="Reset" className="btn btn-warning" onClick={reset} />
    </div></div></div></div>
  )
}

// ------------------------------------------------------------------------------------------------------- Visitor News
export function VisitorNews() {
  const [query] = useSearchParams()
  const type = query.get('type') ?? 'v'
  const nid = query.get('NID') ?? ''
  const navigate = useNavigate()
  const { data, error, reload } = usePage(P + 'Visitor-news', nid ? { type, NID: nid } : { type }, 'Visitor News')
  const [title, setTitle] = useState('')
  const [newsType, setNewsType] = useState('Member')
  const editor = useRef<HTMLDivElement>(null)
  const [busy, run] = useBusy()
  const newsId = str(data, 'NewID')
  useEffect(() => {
    if (!data) return
    setTitle(str(data, 'NewsTitle'))
    setNewsType(str(data, 'type') === 'Website' ? 'Website' : 'Member')
    if (editor.current) editor.current.innerHTML = newsHtml(str(data, 'Desc'))
  }, [data])
  const list = `${P}Visitor-news?type=${encodeURIComponent(type)}`
  const submit = () => run(async () => {
    if (!title.trim()) return showAlert('Enter News Title !')
    const html = cleanHtml(editor.current?.innerHTML ?? '')
    if (!editor.current?.textContent?.trim()) return showAlert('Enter News description !')
    const r = await call<string>('/Visitor_news/addnews', { getnid: newsId || '0', type: newsType, getTitles: title.trim(), message: html.replaceAll('<', '+#!#+').replaceAll('>', '+!#!+') })
    if (r !== 'new entry' && r !== 'update') return showAlert('Some error occured !')
    showSuccess(r === 'update' ? 'News updated successfully !' : 'News added successfully !')
    if (nid) navigate(list)
    else reload()
  })
  const remove = (id: string) => run(async () => {
    if (!confirm('Are you sure to delete ?')) return
    await loadPage(P + 'Visitor-news', { type, NID: id, mode: 'delete' })
    showSuccess('News deleted successfully !')
    if (nid) navigate(list)
    else reload()
  })
  const cmd = (c: string) => (e: React.MouseEvent) => { e.preventDefault(); document.execCommand(c) }
  const rows = rowsOf(data)
  return (
    <div className="Visitor-news"><div className="panel-body">
      <div className="row">
        <div className="col-md-6"><div className="common-box">
          <Field label="News Title"><input type="text" className="form-control" placeholder="News Title" id="txttitle" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="News Type">
            <select id="ddlnewstype" className="form-control" value={newsType} onChange={(e) => setNewsType(e.target.value)}><option>Member</option><option>Website</option></select>
          </Field>
          <input className="btn btn-success mr-1" type="button" value={newsId ? 'Update' : 'Submit'} disabled={busy || !data} onClick={submit} />
          <input className="btn btn-danger" type="button" value="Cancel" onClick={() => { if (nid) navigate(list); else reload() }} />
        </div></div>
        <div className="col-md-12 mt-4 mb-4">
          <div className="btn-group mb-1">
            {[['bold', 'bx-bold'], ['italic', 'bx-italic'], ['underline', 'bx-underline'], ['insertUnorderedList', 'bx-list-ul'], ['insertOrderedList', 'bx-list-ol']].map(([c, i]) => (
              <button type="button" key={c} className="btn btn-sm btn-light" aria-label={c} onMouseDown={cmd(c)}><i className={`bx ${i}`} /></button>
            ))}
          </div>
          <div ref={editor} id="editor1" role="textbox" aria-multiline="true" aria-label="News description" contentEditable suppressContentEditableWarning
            style={{ minHeight: 180, background: '#fff', color: '#000', padding: 10, border: '1px solid #ccc' }}
            onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')) }} onDrop={(e) => e.preventDefault()} />
        </div>
      </div>
      <div className="common-box-2"><div className="table-responsive"><table className="table-new" id="maintable">
        <thead><tr>{['S.No.', 'Title', 'News Type', 'Description', 'Date', 'Edit', 'Delete'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {error && <tr><td colSpan={7} className="text-danger">{error}</td></tr>}
          {rows.map((r) => (
            <tr key={str(r, 'nid')}>
              <td>{str(r, 'rowNumber')}</td><td>{str(r, 'title')}</td><td>{str(r, 'type')}</td>
              <td dangerouslySetInnerHTML={{ __html: newsHtml(str(r, 'descriptions')) }} />
              <td>{str(r, 'date')}</td>
              <td><a role="button" aria-label="Edit" className="ancEdit bx bxs-edit" onClick={() => navigate(`${list}&NID=${str(r, 'nid')}`)} /></td>
              <td><a role="button" aria-label="Delete" className="ancDelete bx bx-trash" onClick={() => remove(str(r, 'nid'))} /></td>
            </tr>
          ))}
          {data && rows.length === 0 && <tr><td colSpan={7}>No Record Found.!!</td></tr>}
        </tbody>
      </table></div></div>
    </div></div>
  )
}

// -------------------------------------------------------------------------------------------------------- Manage Kits
const KIT = { KID: '0', PAUTOCODE: '', TITLE: '', PURCHASEPRICETYPE: '', PACKAGEYPE: '', MRP: '0', MIN: '', MAX: '', GST: '0', DETAILS: '', PackageColor: '#000000', AmountColor: '#000000', DIRECT: '', ISACTIVE: '1', TYPE: '', IMAGE: '', OLD: '' }
const KIT_TYPES = ['Seller', 'Professional', 'Service', 'Business Consultant', 'Promoter']
const plain = (n: string) => (n === '' ? '' : String(Number(n)))

export function ManageKits() {
  const path = P + 'Manage-Kits'
  const { data, error, reload } = usePage(path, NO_PARAMS, 'Package (Kit) Master')
  const [k, setK] = useState<typeof KIT | null>(null)
  const [busy, run] = useBusy()
  const set = (n: keyof typeof KIT, clean: (s: string) => string = (s) => s) => (e: { target: { value: string } }) => { const v = clean(e.target.value); setK((s) => s && { ...s, [n]: v }) }
  const gst = (e: { target: { value: string } }) => {
    if (Number(e.target.value) > 100) { showAlert("GST % can't be greater than 100 !"); e.target.value = '' }
    set('GST', decimal)(e)
  }
  const edit = (id: string) => run(async () => {
    const d = await call<Row | null>('/manage_kits/Getkitdetils', { Kid: id })
    if (!d) return showAlert('Some Error Occured !')
    setK({ KID: str(d, 'KID'), PAUTOCODE: str(d, 'PCODE'), TITLE: str(d, 'TITLE'), PURCHASEPRICETYPE: ['1', '2'].includes(str(d, 'PURCHASEPRICETYPE')) ? str(d, 'PURCHASEPRICETYPE') : '',
      PACKAGEYPE: ['0', '1'].includes(str(d, 'ISTRAILSUBSCRIPTION')) ? str(d, 'ISTRAILSUBSCRIPTION') : '', MRP: plain(str(d, 'MRP')), MIN: plain(str(d, 'MININVESTMENT')), MAX: plain(str(d, 'MAXINVESTMENT')),
      GST: plain(str(d, 'SERVICE_TAX_PER')), DETAILS: str(d, 'SUBSCRIPTIONDETAILS'), PackageColor: str(d, 'PackageColor') || '#000000', AmountColor: str(d, 'AmountColor') || '#000000',
      DIRECT: plain(str(d, 'DirectIncome')), ISACTIVE: str(d, 'ISACTIVE'), TYPE: str(d, 'TYPE'), IMAGE: '', OLD: str(d, 'IMAGE') })
  })
  const submit = () => run(async () => {
    if (!k) return
    const range = k.PURCHASEPRICETYPE === '2'
    if (!k.PAUTOCODE) return showAlert('Enter Auto Package Code !')
    if (!k.TITLE.trim()) return showAlert('Enter Package Name !')
    if (!k.PURCHASEPRICETYPE) return showAlert('Select Purchase Price Type !')
    if (range && !k.MIN) return showAlert('Enter Min Investment !')
    if (range && !k.MAX) return showAlert('Enter Max Investment !')
    if (!range && !k.MRP) return showAlert('Enter MRP !')
    if (!k.PACKAGEYPE) return showAlert('Select Package Type !')
    if (!k.DIRECT) return showAlert('Set Direct Income!')
    if (!k.TYPE) return showAlert('choose Package Type!')
    const add = k.KID === '0'
    const r = await call<string>('/manage_kits/UpdateKit', {
      Mode: add ? 'Add' : 'Update', KID: k.KID, PCODE: '', PAUTOCODE: k.PAUTOCODE, TITLE: k.TITLE.trim(), MININVESTMENT: range ? k.MIN : '0', MAXINVESTMENT: range ? k.MAX : '0',
      SUBSCRIPTIONDETAILS: k.DETAILS, ISACTIVE: k.ISACTIVE, PackageColor: k.PackageColor, AmountColor: k.AmountColor, MRP: range ? '0' : k.MRP, IMAGE: k.IMAGE, GST: k.GST || '0',
      PACKAGEYPE: k.PACKAGEYPE, PURCHASEPRICETYPE: k.PURCHASEPRICETYPE, Directincome: k.DIRECT, Type: k.TYPE,
    })
    if (String(r).toLowerCase() !== 'success') return showAlert('Some Error Occurred !')
    showSuccess(add ? 'Pack Created Successfully !' : 'Pack Updated Successfully !')
    setK(null)
    reload()
  })
  const rows = rowsOf(data)
  const canEdit = num(data, 'isedit') > 0
  const opts = (list: string[][], first: string) => [<option key="" value="">{first}</option>, ...list.map(([v, t]) => <option key={v} value={v}>{t}</option>)]
  return (
    <div className="panel"><div className="panel-body">
      {!k && (
        <div className="d-flex">
          <input type="button" value="Add New Pack" className="mr-3 btn btn-success" disabled={!data}
            onClick={() => setK({ ...KIT, PAUTOCODE: str(data, 'ClubCode') + String(1 + Math.floor(Math.random() * 99999998)) })} />
          {num(data, 'excelactive') > 0 && num(data, 'isactive') === 1 && (
            <input type="button" value="Export Excel" className="btn btn-success" onClick={() => run(() => exportExcel(path, {}))} />
          )}
        </div>
      )}
      {k && (
        <div className="row"><div className="col-md-6 mt-2"><div className="common-box" id="form-box">
          <Field label="Package Code"><input type="text" id="txtpackageautocode" value={k.PAUTOCODE} disabled className="form-control" /></Field>
          <Field label="Package Name" req><input type="text" id="txtpackagename" className="form-control" value={k.TITLE} onChange={set('TITLE')} /></Field>
          <Field label="Purchase Price Type" req>
            <select id="ddlpurchasepricetype" className="form-control" value={k.PURCHASEPRICETYPE} onChange={set('PURCHASEPRICETYPE')}>{opts([['1', 'Fixed Value'], ['2', 'Range']], '-------Select Purchase Type------')}</select>
          </Field>
          <Field label="Package Type" req>
            <select id="ddlpackageype" className="form-control" value={k.PACKAGEYPE} onChange={set('PACKAGEYPE')}>{opts([['1', 'Power Package'], ['0', 'Purchase Package']], '-------Select Package Type------')}</select>
          </Field>
          {k.PURCHASEPRICETYPE === '1' && <Field label="MRP"><input id="txtMRP" className="form-control" inputMode="decimal" value={k.MRP} onChange={set('MRP', decimal)} /></Field>}
          {k.PURCHASEPRICETYPE === '2' && (
            <>
              <Field label="Min Purchase"><input id="txtmininvestments" className="form-control" inputMode="decimal" value={k.MIN} onChange={set('MIN', decimal)} /></Field>
              <Field label="Max Purchase"><input id="txtmaxinvestments" className="form-control" inputMode="decimal" value={k.MAX} onChange={set('MAX', decimal)} /></Field>
            </>
          )}
          {k.PURCHASEPRICETYPE && <Field label="GST %"><input id="txt_gst" className="form-control" inputMode="decimal" value={k.GST} onChange={gst} /></Field>}
          <Field label="Image">
            <input type="file" accept="image/*" id="imagefile1" className="form-control"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) readImage(f).then((d) => setK((s) => s && { ...s, IMAGE: d }), (x) => showAlert(errorText(x))) }} />
            {(k.IMAGE || k.OLD) && <img alt="Package" style={{ maxWidth: 160 }} src={k.IMAGE || imageUrl(`/PackageImage/${k.OLD}`)} />}
          </Field>
          <Field label="Description"><textarea id="txtdescription" className="form-control" value={k.DETAILS} onChange={set('DETAILS')} /></Field>
          <Field label="Package Background Color (#Code)"><input type="color" className="form-control" value={k.PackageColor} onChange={set('PackageColor')} /></Field>
          <Field label="Amount Color (#Code)"><input type="color" className="form-control" value={k.AmountColor} onChange={set('AmountColor')} /></Field>
          <Field label="Direct Income"><input id="txtDirectIncome" className="form-control" inputMode="decimal" value={k.DIRECT} onChange={set('DIRECT', decimal)} /></Field>
          <Field label="Status"><select id="ddlstatus" className="form-control" value={k.ISACTIVE} onChange={set('ISACTIVE')}><option value="1">Active</option><option value="0">Deactive</option></select></Field>
          <Field label="Type"><select id="ddltype" className="form-control" value={k.TYPE} onChange={set('TYPE')}>{opts(KIT_TYPES.map((t) => [t, t]), '---Select---')}</select></Field>
          <input type="button" value="Submit" id="btnsubmit" className="btn btn-info" disabled={busy} onClick={submit} />{' '}
          <input type="button" value="Cancel" id="btnback" className="btn btn-danger" onClick={() => setK(null)} />
        </div></div></div>
      )}
      {!k && (
        <div className="common-box mt-3"><div className="table-responsive"><table className="table-new" id="maintable">
          <thead><tr>{['Name', 'Min', 'Max', 'MRP', 'Description', 'Type', 'Status', ...(canEdit ? ['Action'] : [])].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {error && <tr><td colSpan={8} className="text-danger">{error}</td></tr>}
            {rows.map((r) => (
              <tr key={str(r, 'KID')}>
                <td>{str(r, 'TITLE')}</td><td>{num(r, 'MININVESTMENT').toFixed(2)}</td><td>{num(r, 'MAXINVESTMENT').toFixed(2)}</td><td>{num(r, 'MRP').toFixed(2)}</td>
                <td dangerouslySetInnerHTML={{ __html: cleanHtml(str(r, 'SUBSCRIPTIONDETAILS')) }} /><td>{str(r, 'TYPE')}</td><td>{num(r, 'ISACTIVE') === 0 ? 'Deactivated' : 'Active'}</td>
                {canEdit && <td><a role="button" className="editkit btn btn-danger" onClick={() => edit(str(r, 'KID'))}>Edit</a></td>}
              </tr>
            ))}
            {data && rows.length === 0 && <tr><td colSpan={8}>No Record Found!!</td></tr>}
          </tbody>
        </table></div></div>
      )}
    </div></div>
  )
}

// ----------------------------------------------------------------------------------------------------- Add Admin Role
type Right = { mid: string; sid: string; title: string; view: boolean; down: boolean; canDown: boolean }

export function AddAdminRole() {
  const ready = useStylesheets(['/Design/views/add_Admin_Role.css'])
  const [query] = useSearchParams()
  const roll = query.get('RollNumber') ?? ''
  const navigate = useNavigate()
  const { data, error, reload } = usePage(P + 'add-Admin-Role', roll ? { RollNumber: roll } : NO_PARAMS, 'Add Role')
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [rights, setRights] = useState<Right[]>([])
  const [busy, run] = useBusy()
  const rid = str(data, 'rid')
  useEffect(() => {
    if (!data) return
    setName(str(data, 'rollName'))
    setDesc(str(data, 'discription'))
    setRights(rowsOf(data).filter((r) => num(r, 'sid') > 0).map((r) => ({
      mid: str(r, 'mid'), sid: str(r, 'sid'), title: str(r, 'subMenuTitle'), view: num(r, 'submenuChecked') > 0 ? truthy(r, 'active') : truthy(r, 'subMenuView'),
      down: num(r, 'ISDOWANLOAD') > 0 && num(r, 'ISEXCELVISIBLE') > 0, canDown: num(r, 'ISEXCELVISIBLE') > 0,
    })))
  }, [data])
  const groups = [...new Map(rowsOf(data).map((r) => [str(r, 'mid'), str(r, 'mainMenuTitle')]))]
  const change = (test: (r: Right) => boolean, patch: (r: Right) => Partial<Right>) => setRights((s) => s.map((r) => (test(r) ? { ...r, ...patch(r) } : r)))
  const submit = () => run(async () => {
    if (!name.trim()) return showAlert('Enter Roll Name.')
    const chosen = rights.filter((r) => r.view)
    if (!chosen.length) return showAlert('Select minimum one main menu.')
    const res = await call<string>('/add_Admin_Role/AddNewRolls', {
      rid: rid || '0', RollName: name.trim(), description: desc.trim(), getIdColletions: chosen.map((r) => [r.mid, r.sid, 0, r.down ? 1 : 0].join(',')).join('|'),
    })
    const state = res.split('^')[1]?.trim()
    if (state === 'Add') { showSuccess('Role created successfully'); reload() }
    else if (state === 'Update') showSuccess('Role update successfully')
    else if (state === 'Duplicate') showAlert(`${name.trim()} is already exists.`)
    else showAlert('Some Error Occurred Please Try Later')
  })
  if (!ready) return null
  return (
    <div className="panel" id="divAdminUsers"><div className="panel-body">
      <div className="row"><div className="col-md-6"><div className="common-box"><div className="tableAddEdm frm-cls-sty panel create-role-panel">
        <div className="heading-cls-sty"><h5 className="text-white">Create Role</h5></div>
        <div className="panel-body">
          {error && <p className="text-danger">{error}</p>}
          <Field label="Role Name" req><input type="text" className="form-control" id="txtRollName" placeholder="Enter Role Name" value={name} disabled={!!rid} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Description :"><textarea className="form-control" rows={3} id="txtRoleDesc" value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
          <input type="button" id="btnSubmitRights" value="Submit" className="btn btn-info" disabled={busy || !data} onClick={submit} />{' '}
          {rid && <a role="button" className="btn btn-danger" onClick={() => navigate(P + 'List-Admin-Role')}>Back</a>}
        </div>
      </div></div></div></div>
      <div className="common-box mt-3"><div className="table-responsive"><table id="tblMainMenuSubMenu" className="table-new"><tbody>
        <tr><th>Main Menu</th><th><div className="divsubmain"><div className="divTitle">Sub Menu</div><div className="divview">View</div><div className="divExcel">Download</div></div></th></tr>
        {groups.map(([mid, title]) => {
          const subs = rights.filter((r) => r.mid === mid)
          const on = subs.some((r) => r.view)
          return (
            <tr key={mid}>
              <td className="text-left">
                <label><input type="checkbox" className="clschkMain" checked={on} disabled={!subs.length} onChange={() => change((r) => r.mid === mid, (r) => ({ view: !on, down: !on && r.canDown }))} /> {title}</label>
              </td>
              <td>
                {subs.map((s) => (
                  <div key={s.sid}><div className="divsubmain">
                    <div className="divTitle"><label>{s.title}</label></div>
                    <div className="divview"><input type="checkbox" className="clschkSub" aria-label={`View ${s.title}`} checked={s.view} onChange={() => change((r) => r.sid === s.sid, (r) => ({ view: !r.view, down: r.view ? false : r.down }))} /></div>
                    <div className="divExcel">{s.canDown && <input type="checkbox" className="clsisDelete" aria-label={`Download ${s.title}`} checked={s.down} onChange={() => change((r) => r.sid === s.sid, (r) => ({ down: !r.down, view: r.down ? r.view : true }))} />}</div>
                  </div><div className="clear" /></div>
                ))}
              </td>
            </tr>
          )
        })}
      </tbody></table></div></div>
    </div></div>
  )
}

// ------------------------------------------------------------------------------------------------------- New Employee
type Role = { id: string; name: string; desc: string }
const EMP = { code: '', name: '', email: '', mobile: '', ip: '', pass: '', from: '', to: '', status: '1' }
const roleRow = (id: string, name: string, desc: string) => (r: Row): Role => ({ id: str(r, id), name: str(r, name), desc: str(r, desc) })
/** "h:i A" <-> <input type="time"> */
const to24 = (s: string) => { const m = /^(\d{1,2}):(\d\d)\s*([AP]M)$/i.exec(s.trim()); return m ? `${String((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)).padStart(2, '0')}:${m[2]}` : s }
const to12 = (s: string) => { const m = /^(\d\d):(\d\d)/.exec(s); return m ? `${String(+m[1] % 12 || 12).padStart(2, '0')}:${m[2]} ${+m[1] < 12 ? 'AM' : 'PM'}` : '' }

export function NewEmployee() {
  const ready = useStylesheets(['/Design/inner.css', '/Design/views/New_Employee.css'])
  const [query] = useSearchParams()
  const code = query.get('Emp_Code') ?? ''
  const navigate = useNavigate()
  const { data, error, reload } = usePage(P + 'new-employee', code ? { Emp_Code: code } : NO_PARAMS, 'Add New Employee')
  const [e, setE] = useState(EMP)
  const [roles, setRoles] = useState<Role[]>([])
  const [dash, setDash] = useState<Role[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [dashPicked, setDashPicked] = useState<string[]>([])
  const [always, setAlways] = useState(true)
  const [show, setShow] = useState(false)
  const [busy, run] = useBusy()
  const update = str(data, 'Type') === 'Update'
  const model = (data?.Model ?? null) as Row | null

  useEffect(() => {
    if (!data) return
    let alive = true
    const R = roleRow('rid', 'roleName', 'description')
    const D = roleRow('DBRID', 'ROLENAME', 'DESCRIPTION')
    if (!update) {
      setE({ ...EMP, code: str(data, 'AutoEmpCode') })
      setRoles(rowsOf(data, 'RoleList').map(R)); setDash(rowsOf(data, 'dashboardrole').map(D)); setPicked([]); setDashPicked([]); setAlways(true)
      return
    }
    const split = (f: string) => str(model, f).split('^').filter(Boolean)
    setE({ code: str(model, 'Emp_Code'), name: str(model, 'Emp_Name'), email: str(model, 'Emp_Email'), mobile: str(model, 'Emp_Mobile'), ip: str(model, 'WHITELIST_IP').replaceAll('^', ','), pass: '',
      from: to24(str(model, 'LOGINAVALIABLE_FROMTIME')), to: to24(str(model, 'LOGINAVALIABLE_TOTIME')), status: model && truthy(model, 'Active') ? '1' : '0' })
    setAlways(num(model, 'LOGINAVALIABLE_ALLWAYS') === 1)
    Promise.all([call<Row[]>('/Employee_List/GetempRoles'), call<Row[]>('/Employee_List/GetDashboardRoles')]).then(([r, d]) => {
      if (!alive) return
      setRoles(r.map(R)); setDash(d.map(D))
      const names = split('TotalRoles'), dn = split('Dashboard_Role')
      setPicked(r.map(R).filter((x) => names.includes(x.name)).map((x) => x.id))
      setDashPicked(d.map(D).filter((x) => dn.includes(x.name)).map((x) => x.id))
    }, (x) => showAlert(errorText(x)))
    return () => { alive = false }
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof EMP) => (ev: { target: { value: string } }) => { const v = k === 'mobile' ? digits(ev.target.value) : ev.target.value; setE((s) => ({ ...s, [k]: v })) }
  const generate = () => run(async () => { const pass = await call<string>('/New_Employee/GetRandomPassword'); setE((s) => ({ ...s, pass })) })
  /** First problem in on-screen order, with the field to focus; null when the form is valid. */
  const invalid = (): [string, string?] | null => {
    const name = e.name.trim(), email = e.email.trim(), pass = e.pass.trim()
    const ips = e.ip.split(',').map((s) => s.trim()).filter(Boolean)
    const ipv4 = /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/
    if (!picked.length) return ['Please Select at Least One Menu Role !']
    if (dash.length && !dashPicked.length) return ['Please Select at Least One Dashboard Role !']
    if (!name) return ['Please Enter Employee Name !', 'txtempname']
    if (name.length < 3) return ['Employee Name must be at least 3 characters !', 'txtempname']
    if (!/^[A-Za-z][A-Za-z .'-]*$/.test(name)) return ['Employee Name can contain only letters, spaces, dot, hyphen and apostrophe !', 'txtempname']
    if (!email) return ['Please Enter Employee Email !', 'txtEmail']
    if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email)) return ['Please Enter Valid Email ID !', 'txtEmail']
    if (!e.mobile) return ['Please Enter Employee Mobile No !', 'txtfirstMobile']
    if (!/^[6-9]\d{9}$/.test(e.mobile)) return ['Please Enter Valid 10 Digit Mobile No !', 'txtfirstMobile']
    if (ips.some((ip) => !ipv4.test(ip))) return [`Invalid Whitelist IP : ${ips.find((ip) => !ipv4.test(ip))}`, 'txtWhitelistip']
    if (!pass && !update) return ['Please Enter Password !', 'txtPassword']
    if (pass && pass.length < 6) return ['Password must be at least 6 characters !', 'txtPassword']
    if (!always && !e.from) return ['Please Enter Login From Time !', 'txtfromtime']
    if (!always && !e.to) return ['Please Enter Login To Time !', 'txttotime']
    if (!always && e.from >= e.to) return ['Login To Time must be after From Time !', 'txttotime']
    return null
  }
  const submit = () => run(async () => {
    const bad = invalid()
    if (bad) { if (bad[1]) document.getElementById(bad[1])?.focus(); return showAlert(bad[0]) }
    // Add sends role ids, Update sends role names (as the C# page did)
    const join = (all: Role[], ids: string[]) => all.filter((r) => ids.includes(r.id)).map((r) => (update ? r.name : r.id)).join('^')
    const res = await call<string>(`/New_Employee/${update ? 'UpdateEmployeeDetails' : 'AddEmployeeDetails'}`, {
      TotalRoles: join(roles, picked), Emp_ID: update ? str(model, 'Emp_ID') : '0', Emp_LoginID: '', Emp_Password: e.pass.trim(), Emp_Name: e.name.trim(), Emp_Email: e.email.trim(), Emp_Mobile: e.mobile,
      Emp_PanNo: '', Emp_Image: '', ext: '', Maxlimit: '', TotalDashboardRoles: join(dash, dashPicked), Emp_IP: e.ip.trim(), Emp_FromTime: always ? '' : to12(e.from), Emp_ToTime: always ? '' : to12(e.to),
      LoginAllways: always ? '1' : '0', Emp_Code: e.code, ...(update ? { Status: e.status } : {}),
    })
    const [state, what = ''] = res.split('^')
    if (state.trim() === 'Duplicate') return showAlert(`${e.code} is Already Exists .`)
    if (state.trim() !== 'success') return showAlert(what || res)
    showSuccess(`Employee ${what.trim()} Successfully .`)
    if (update) navigate(P + 'employee-list')
    else reload()
  })
  const list = (id: string, all: Role[], on: string[], setOn: (f: (s: string[]) => string[]) => void) => (
    <div id={id}><ul>{all.map((r) => (
      <li key={r.id} title={r.desc || r.name}>
        <a role="button" className={on.includes(r.id) ? 'checked' : 'not_checked'} aria-pressed={on.includes(r.id)} onClick={() => setOn((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))}>{r.name}</a>
      </li>
    ))}</ul></div>
  )
  if (!ready) return null
  return (
    <div className="child-page-content"><div className="common-box" id="form-box"><div className="panel-body new-employee-panel">
      {error && <p className="text-danger">{error}</p>}
      <div className="divUserRole"><div className="dbmt15">Employee Menu Roles</div>{list('user-role', roles, picked, setPicked)}<div className="clear" /></div>
      <div className="divDashbordRole"><div className="dbmt15">Dashboard</div>{list('dashboarduser-role', dash, dashPicked, setDashPicked)}</div>
      <div className="clear" />
      <div className="row mt-3">
        <div className="col-md-6"><Field label="Employee Code"><input type="text" id="txtempcode" className="form-control" readOnly value={e.code} /></Field></div>
        <div className="col-md-6"><Field label="Employee Name" req><input type="text" id="txtempname" className="form-control" maxLength={50} value={e.name} onChange={set('name')} /></Field></div>
        <div className="col-md-6"><Field label="Email ID" req><input type="text" id="txtEmail" className="form-control" maxLength={100} value={e.email} onChange={set('email')} /></Field></div>
        <div className="col-md-6"><Field label="Mobile No." req><input type="text" id="txtfirstMobile" className="form-control" inputMode="numeric" maxLength={10} value={e.mobile} onChange={set('mobile')} /></Field></div>
        <div className="col-md-6"><Field label="Whitelist IP"><input type="text" id="txtWhitelistip" className="form-control" title="You can enter multiple IP separated with comma" value={e.ip} onChange={set('ip')} /></Field></div>
        <div className="col-md-6"><Field label="Password" req={!update}>
          <div className="password-wrapper">
            <input type={show ? 'text' : 'password'} id="txtPassword" className="form-control" autoComplete="new-password" maxLength={50} placeholder={update ? 'Leave blank to keep the current password' : undefined} value={e.pass} onChange={set('pass')} />
            <label className="checkbox-label"><input type="checkbox" aria-label="Show password" checked={show} onChange={() => setShow(!show)} /></label>
            &nbsp;<a id="generatepass" role="button" className="btnAddNew" onClick={generate}>Generate</a>
          </div>
        </Field></div>
        <div className="col-md-12"><label className="control-label"><span className="text-primary">Note : </span>You can enter multiple IP separated with comma</label></div>
        <div className="col-md-6 mt-4">
          <Field label="Login Avaliable Timeing" req>
            <div className="login-avl-time"><label><input type="checkbox" id="chkAllways" checked={always} onChange={() => { setAlways(true); setE((s) => ({ ...s, from: '', to: '' })) }} /> Allways</label></div>
            <div className="login-avl-time"><label><input type="checkbox" id="chkbetween" checked={!always} onChange={() => setAlways(false)} /> Between</label></div>
          </Field>
          {!always && (
            <div className="from-to-time-container">
              <Field label="From Time" req><input type="time" id="txtfromtime" className="form-control" value={e.from} onChange={set('from')} /></Field>
              <Field label="To Time" req><input type="time" id="txttotime" className="form-control" value={e.to} onChange={set('to')} /></Field>
            </div>
          )}
        </div>
        {update && (
          <div className="col-md-6"><Field label="Status" req>
            <select id="ddlstatus" className="form-control" value={e.status} onChange={set('status')}><option value="1">Un-Block</option><option value="0">Block</option></select>
          </Field></div>
        )}
      </div>
      <input type="button" id={update ? 'btnUpdate' : 'btnSubmit'} className="btn btn-info" value={busy ? 'Wait...' : update ? 'Update' : 'Submit'} disabled={busy || !data} onClick={submit} />{' '}
      <a role="button" className="text-dark btn bg-primary" onClick={() => { if (update) navigate(P + 'employee-list'); else reload() }}>Reset</a>
    </div></div></div>
  )
}
