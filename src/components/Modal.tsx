// Bootstrap modal markup without jQuery.
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export function Modal({ title, size = '', onClose, children }: { title?: ReactNode; size?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])
  return createPortal(
    <>
      <div className="modal Bank-Information show" role="dialog" aria-modal="true" style={{ display: 'block', overflowY: 'auto', zIndex: 10000 }} onClick={onClose}>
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
