import { useState } from 'react'

/** Particular + "View Remark" icon of the wallet statements. */
export function Remark({ particular, remark }: { particular: string; remark: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {particular}
      {remark !== '' && <> <a role="button" style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}><i style={{ color: 'orange' }} title="View Remark" className="bx bxs-info-circle" /></a></>}
      {open && <div><span className="Strong">Remark : </span><label>{remark}</label></div>}
    </>
  )
}
