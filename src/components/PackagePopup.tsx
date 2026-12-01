// "Package Details For" popup of All_Member_List_Paid and All_Member_Gernation
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { call, errorText, type Row } from '../lib/api'
import { num, str } from '../lib/format'
import { showAlert } from '../lib/popup'

export function PackageLink({ regno, user, count, extraColumn }: { regno: string; user: string; count: string; extraColumn?: boolean }) {
  const [list, setList] = useState<Row[] | null>(null)
  const open = async () => {
    try { setList(await call<Row[]>('/All_Member_List_Paid/GetPackageDetail', { regno })) } catch (e) { showAlert(errorText(e)) }
  }
  useEffect(() => {
    if (!list) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setList(null) }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [list])
  return (
    <>
      <a className="CountPackage" role="button" onClick={open}>{count}</a>
      {list && createPortal(
        <div id="confirmBox" className="showpopup2 panel" style={{ display: 'block', position: 'fixed', top: '20%', left: '50%', transform: 'translateX(-50%)', zIndex: 9999, minWidth: 600 }}>
          <div className="common-box mb-3">
            <div className="pop-header-cls">
              <span id="headMess" className="text-white">Package Details For <span className="spusername">{user}</span></span>
              <span className="float-right cursor-pointer">
                <a className="closepopup" title="Close Window" onClick={() => setList(null)}><i className="bx bx-window-close" /></a>
              </span>
            </div>
            <div className="mt-3 table-responsive verticalScroll">
              <table className="table-new">
                <thead>
                  <tr><th className="b1">S.No</th><th className="b2">Package Name</th><th className="b1">Purchase Date</th><th className="b2">Package Amount</th>{extraColumn && <th className="b2">CP Points</th>}</tr>
                </thead>
                <tbody className="tblbody">
                  {list.map((p, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td><td>{str(p, 'AllPackageName')}</td><td>{str(p, 'PuchaseDate')}</td><td>{str(p, 'TotalPayableAmount')}</td>
                      {extraColumn && <td>{str(p, 'KITPRICE')}</td>}
                    </tr>
                  ))}
                  <tr><td className="padding-left-0" colSpan={5}><div className="tamount">Total : {list.reduce((t, p) => t + num(p, 'TotalPayableAmount'), 0)}</div></td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>, document.body)}
    </>
  )
}
