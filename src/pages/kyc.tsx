// Views/AdminPanel/Member_KYC_List/Index.cshtml
import { useState } from 'react'
import { Modal } from '../components/Modal'
import type { Column, Report } from '../components/ReportPage'
import { call, errorText, type Row } from '../lib/api'
import { date, isMinDate, num, str } from '../lib/format'
import { imageUrl } from '../lib/html'
import * as L from '../lib/lists'
import { showAlert } from '../lib/popup'

const COLORS: Record<string, string> = { APPROVED: 'text-success', REJECTED: 'text-danger', INPROCESS: 'text-info' }
// TBL_KYCTYPE.TITLE -> status field, image fields, image action, popup title
const DOCS: Record<string, { status: string; images: string[]; action: string; title: string }> = {
  'ID Proof': { status: 'PHOTOSTATUS', images: ['PHOTOIMAGE'], action: 'GetPhotoStatusIMG', title: 'Id Proof' },
  'Residential Proof': { status: 'IDFRUNTIMGSTATUS', images: ['FRUNTIMG', 'BACKIMG'], action: 'GetFruntBackIMG', title: 'Residential Proof' },
  'Taxation Document': { status: 'PANSTATUS', images: ['PANCARDIMG'], action: 'GetPanCradIMG', title: 'Taxation Document' },
  Bank: { status: 'BANKSTATUS', images: ['BANKIMG'], action: 'GetBankIMG', title: 'Bank' },
}

// Titles differ between databases; the C# view only knew the ones on the right.
const ALIAS: Record<string, string> = { Photo: 'ID Proof', 'Bank Details': 'Bank', 'Profile Verification': 'Profile' }

function Doc({ row, title: rawTitle }: { row: Row; title: string }) {
  const title = ALIAS[rawTitle] ?? rawTitle
  const [images, setImages] = useState<string[] | null>(null)
  if (title === 'Profile') return <span className={COLORS[str(row, 'ISPROFILESTATUS')] === 'text-success' ? 'text-success' : ''}>{str(row, 'ISPROFILESTATUS')}</span>
  const d = DOCS[title]
  if (!d) return null
  const status = str(row, d.status)
  if (!d.images.some((i) => str(row, i))) return <>{status}</>
  // The view links only these three; with an image and any other status it writes no cell.
  if (!COLORS[status]) return null
  const open = async () => {
    try {
      const r = await call<string | null>(`/Member_KYC_List/${d.action}`, { Regno: str(row, 'REGNO') })
      if (r === null || r === 'some error occurred') return showAlert('some error occurred')
      setImages(d.images.length > 1 ? r.split('^') : [r])
    } catch (e) { showAlert(errorText(e)) }
  }
  return (
    <>
      <a role="button" className={COLORS[status]} onClick={open}>{status}</a>
      {images && (
        <Modal title={d.title} size={d.images.length > 1 ? 'modal-lg' : 'modal-md'} onClose={() => setImages(null)} locked>
          {d.images.length > 1 ? (
            <div className="row">
              {d.images.map((_, i) => (
                <div key={i} className="col-md-6">
                  <p className="text-dark">{i ? 'Back Image' : 'Front Image'}</p>
                  <div className="bank-name-wrp img-pop"><img alt="NA" src={imageUrl(images[i] ?? '') || undefined} /></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="modal-body-row"><div className="bank-name-wrp img-pop"><img alt="NA" src={imageUrl(images[0] ?? '') || undefined} /></div></div>
          )}
        </Modal>
      )}
    </>
  )
}

const day = (head: string, field: string): Column => ({
  head, cell: (r) => (!str(r, field) || isMinDate(r, field) || date(r, field, 'dd-MM-yyyy') === '01-01-2000' ? 'N/A' : date(r, field, 'dd-MMM-yyyy')),
})

export const kycReport: Report = {
  title: 'Member KYC List', path: '/AdminPanel/Member-KYC-List', live: ['kyc'], rowClass: 'white-space', empty: 'No Record Found',
  filters: [
    { name: 'SearchAllStatus', options: [['', 'Search All Status'], ['0', 'Pending'], ['1', 'Inprocess'], ['2', 'Approved'], ['3', 'Rejected']] },
    { name: 'KYCAttempt', options: [['0', '--KYC Type--'], ['1', 'Re-Attempt KYC'], ['2', 'Fresh KYC']] },
    { name: 'SearchField', options: L.searchBy1 }, { name: 'SearchValue', label: 'Enter Search Text' },
    { name: 'FromDate', label: 'Select From Date', kind: 'date' }, { name: 'ToDate', label: 'Select To Date', kind: 'date' },
  ],
  columns: (c) => [
    { head: 'Sr.No.', cell: (r) => str(r, 'ROWNUMBER') }, { head: 'User Name', cell: (r) => str(r, 'USERNAME') }, { head: 'Mobile No', cell: (r) => str(r, 'MOBILE') },
    { head: 'Email', cell: (r) => str(r, 'EMAILID') }, day('Created Date', 'CREATEDATE'), { head: 'KYC Mode', cell: (r) => ['', 'Offline', 'Online'][num(r, 'KYCMODE')] || 'NA' },
    ...((Array.isArray(c.vb.ListKycType) ? c.vb.ListKycType : []) as Row[]).map((t): Column => ({ head: str(t, 'title'), cell: (r) => <Doc row={r} title={str(t, 'title')} /> })),
    { head: 'All Status', cell: (r) => <span className={COLORS[str(r, 'ALLSTATUS')] ?? ''}>{str(r, 'ALLSTATUS')}</span> }, day('All Approved Date', 'ALLAPPROVEDDATE'),
  ],
}
