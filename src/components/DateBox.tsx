// jquery.datetimepicker replacement: same markup classes, format d-m-Y, week starts on Monday, no time picker.
import { useEffect, useRef, useState } from 'react'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const p2 = (n: number) => String(n).padStart(2, '0')

export function DateBox({ name, value, placeholder, onChange }: { name: string; value: string; placeholder: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => new Date())
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const show = () => {
    const m = /^(\d\d)-(\d\d)-(\d{4})$/.exec(value)
    setView(m ? new Date(+m[3], +m[2] - 1, 1) : new Date())
    setOpen(true)
  }
  const y = view.getFullYear()
  const mo = view.getMonth()
  const first = new Date(y, mo, 1)
  const offset = (first.getDay() + 6) % 7
  const days = Array.from({ length: 42 }, (_, i) => new Date(y, mo, 1 - offset + i))
  const fmt = (d: Date) => `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()}`
  const today = fmt(new Date())

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <input name={name} className="form-control" readOnly placeholder={placeholder} value={value} autoComplete="off" onClick={show} onFocus={show} />
      {open && (
        <div className="xdsoft_datetimepicker xdsoft_noselect" style={{ display: 'block', position: 'absolute', top: '100%', left: 0, zIndex: 9999 }}>
          <div className="xdsoft_datepicker active">
            <div className="xdsoft_mounthpicker">
              <button type="button" className="xdsoft_prev" aria-label="Previous month" onClick={() => setView(new Date(y, mo - 1, 1))} />
              <div className="xdsoft_label xdsoft_month"><span>{MONTHS[mo]}</span></div>
              <div className="xdsoft_label xdsoft_year"><span>{y}</span></div>
              <button type="button" className="xdsoft_next" aria-label="Next month" onClick={() => setView(new Date(y, mo + 1, 1))} />
            </div>
            <div className="xdsoft_calendar">
              <table>
                <thead><tr>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <th key={d}>{d}</th>)}</tr></thead>
                <tbody>
                  {[0, 1, 2, 3, 4, 5].map((w) => (
                    <tr key={w}>
                      {days.slice(w * 7, w * 7 + 7).map((d) => (
                        <td key={d.getTime()} onClick={() => { onChange(fmt(d)); setOpen(false) }}
                          className={`xdsoft_date${d.getMonth() !== mo ? ' xdsoft_other_month' : ''}${fmt(d) === value ? ' xdsoft_current' : ''}${fmt(d) === today ? ' xdsoft_today' : ''}`}>
                          <div>{d.getDate()}</div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
