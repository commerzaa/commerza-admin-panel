// Bootstrap modal markup without jQuery.
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** locked: data-backdrop="static" data-keyboard="false" (only the close button closes it). */
export function Modal({ title, size = '', onClose, children, locked }: { title?: ReactNode; size?: string; onClose: () => void; children: ReactNode; locked?: boolean }) {
  useEffect(() => {
    if (locked) return undefined
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose, locked])
  return createPortal(
    <>
      <div className="modal Bank-Information show" role="dialog" aria-modal="true" style={{ display: 'block', overflowY: 'auto', zIndex: 10000 }} onClick={locked ? undefined : onClose}>
        <div className={`modal-dialog ${size}`} onClick={(e) => e.stopPropagation()}>
          <div className="modal-content">
            <div className="modal-header">
              <h4 className="modal-title">{title}</h4>
              <button type="button" className="close" aria-label="Close" onClick={onClose}>&times;</button>
            </div>
            <div className="modal-body">{children}</div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" style={{ zIndex: 9999 }} />
    </>, document.body)
}
