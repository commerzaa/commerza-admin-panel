// UtilityClass.CreateCustomPagging_ServerSide
export function Pager({ total, pageSize, perBlock, current, go }: {
  total: number; pageSize: number; perBlock: number; current: number; go: (page: number) => void
}) {
  const size = pageSize || 10
  const block = perBlock || 10
  const pages = Math.ceil(total / size)
  const start = Math.floor((Math.max(current, 1) - 1) / block) * block + 1
  const numbers: number[] = []
  for (let n = start; n < start + block && (n === start || n <= pages); n++) numbers.push(n)
  const next = numbers[numbers.length - 1] + 1
  const link = (label: string, page: number, cls = '') => (
    <a key={label} className={cls} href={`?page=${page}`} onClick={(e) => { e.preventDefault(); go(page) }}>{label}</a>
  )
  return (
    <div className="pagination-container">
      <ul className="pagination">
        {current > block
          ? <li className="enabledPrev">{link('First', 1)}{link('«', start - 1)}</li>
          : <li className="disabledPrev"><a>«</a></li>}
        {numbers.map((n) => <li key={n} className={n === current ? 'pageActive' : ''}>{link(String(n), n, n === current ? 'pageActive' : '')}</li>)}
        {next <= pages
          ? <li className="enabledNext">{link('»', next)}{link('Last', pages)}</li>
          : <li className="disabledNext"><a>»</a></li>}
      </ul>
      <div className="ReecordMsg"> Page {current} of {pages} ({total} Items)</div>
    </div>
  )
}
