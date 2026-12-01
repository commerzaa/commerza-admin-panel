// ShowSuccessPopup / ShowAlertPopup / ShowProgressOnBody from Script-File/MyCustom.js
import { useSyncExternalStore } from 'react'

type State = { kind: 'success' | 'error'; text: string } | null
let state: State = null
const subs = new Set<() => void>()
const set = (s: State) => { state = s; subs.forEach((f) => f()) }
export const showSuccess = (text: string) => set({ kind: 'success', text })
export const showAlert = (text: string) => set({ kind: 'error', text })

export function PopupHost() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)
  if (!s) return null
  return (
    <div id="divAlertPopup" className="alert-box-massege" role="alert">
      <div className={`alert-massage ${s.kind}-message`}>
        <div className="alert-left">
          <div className="alert-shape">
            <svg className="MuiSvgIcon-root jss2150 jss2151" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" /></svg>
          </div>
          <span className={`span${s.kind}message`}>{s.text}</span>
        </div>
        <div className="close-shape" style={{ cursor: 'pointer' }} onClick={() => set(null)}>
          <svg className="MuiSvgIcon-root jss2150" viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg>
        </div>
      </div>
    </div>
  )
}
