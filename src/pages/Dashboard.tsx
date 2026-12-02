// Views/AdminPanel/Dashboard/Index.cshtml. The view's chart script stops on an undefined variable ("dsaf") right after the three
// radial charts, so in the C# source only those charts can render; the other chart containers stay empty here too,
// except Sales Reports, which the theme script widgets.min.js draws (see OrderActivityChart).
import ApexCharts from 'apexcharts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { errorText, loadPage, type Row } from '../lib/api'
import { get, money, num, str } from '../lib/format'

const P = '/AdminPanel/'
const list = (vb: Row, name: string) => (Array.isArray(get(vb, name)) ? get(vb, name) : []) as Row[]

function Radial({ value, color }: { value: number; color: string }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const chart = new ApexCharts(el.current, {
      chart: { height: 40, width: 40, type: 'radialBar' }, grid: { show: false, padding: { left: -30, right: -30, top: 0 } }, series: [value], colors: [color],
      plotOptions: { radialBar: { hollow: { size: '30%' }, dataLabels: { show: true, name: { show: false }, value: { show: false } } } },
      fill: { type: 'gradient', gradient: { shade: 'light', type: 'horizontal', gradientToColors: [color], opacityFrom: 1, opacityTo: 0.8, stops: [0, 70, 100] } },
      stroke: { lineCap: 'round' },
    })
    chart.render()
    return () => chart.destroy()
  }, [value, color])
  return <div ref={el} />
}

// Sales Reports: the view only has the empty box; Dashboard-JS/widgets.min.js (theme demo script loaded by the view) draws
// this chart with fixed numbers, exactly as below. The Monthly / Annually buttons have no handler there either.
function OrderActivityChart() {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const e = '#5A8DEE'
    const s = '#828D99'
    const chart = new ApexCharts(el.current, {
      chart: { height: 350, type: 'line', toolbar: { show: false } }, colors: [e], dataLabels: { enabled: false },
      series: [{ data: [40, 60, 120, 100, 140, 80, 180, 180, 280, 190, 210, 190, 290, 290] }],
      markers: { size: 5, hover: { size: 7, sizeOffset: 7 } },
      xaxis: {
        categories: [10.12, 10.12, 11.12, 11.12, 12.12, 12.12, 13.12, 13.12, 14.12, 14.12, 15.12, 15.12, 16.12, 16.12],
        axisTicks: { show: false }, axisBorder: { show: false }, labels: { style: { colors: s }, offsetX: 3 },
      },
      yaxis: { min: 0, max: 300, tickAmount: 3, labels: { style: { color: s } } }, grid: { padding: { left: 15 } },
    })
    chart.render()
    return () => chart.destroy()
  }, [])
  return <div id="order-activity-line-chart" ref={el} />
}

const Bar = ({ kind, pct }: { kind: string; pct: string }) => (
  <div className={`progress progress-bar-${kind} progress-sm mb-0`}><div className="progress-bar" role="progressbar" style={{ width: `${pct || 0}%` }} /></div>
)
const Line = ({ bullet, label, value, pct, last }: { bullet: string; label: ReactNode; value: string; pct: string; last?: boolean }) => (
  <li className={`d-flex justify-content-between ${last ? '' : 'mb-2'}`}>
    <div className="d-flex align-items-center"><i className={`bullet-circle bullet-${bullet} `} />{label}</div>
    <div className="Kyc-Summary-value"><span className="kyc-sm-value-numeric">{value}</span> <small className="kyc-sm-value-percentage">/ {pct}%</small></div>
  </li>
)

// label, total, percent, colour, icon, icon background, tab icon, top members, member amount
const WALLETS = [
  ['Ewallet', 'Ewallet', 'PerEwallet', 'primary', 'bx-bar-chart-alt-2', 'bg-rgba-primary', 'bx-check-shield', 'Ewallet_Member', 'Available_Fund'],
  ['Growth Wallet', 'GrowthWallet', 'PerGrowthWallet', 'success', 'bx-dollar', 'bg-rgba-success', 'bx-sitemap', 'GrowthWa_Member', 'AvailableCoinWallet'],
  ['Shopping Wallet', 'ShoppingWallet', 'PerShoppingWallet', 'warning', 'bx-stats', 'bg-rgba-warning', 'bx-pyramid', 'ShoppingWa_Member', 'TotalAvailableShoppingPoints'],
  ['Commission Wallet', 'CommissionWallet', 'PerCommissionWallet', 'danger', 'bx-check', 'bg-rgba-warning', 'bx-devices', 'CommissionWa_Member', 'AvailableCommissionWallet'],
] as const
const EARNERS = [
  ['Direct Income', 'bx-pyramid', 'Direct_IncomeEarner', 'DIRECTINCOME'],
  ['Binary Income', 'bx-sitemap', '', ''], // the view has no data block for this tab
  ['ROI Income', 'bx-check-shield', 'Roi_IncomeEarner', 'ROI'],
  ['Level Income', 'bx-devices', 'Levle_IncomeEarner', 'LEVELINCOME'],
] as const
const MEMBERS = [
  ['user-analytics', 'paid', 'Paid', 'ActiveMember', 'All-Member-List-Paid', '#39DA8A'],
  ['sessions-analytics', 'free', 'Free', 'InactiveMember', 'All-Member-List', '#FDAC41'],
  ['bounce-rate-analytics', 'free', 'Blocked', 'BlockMember', 'Blocked-Member-List', '#FF5B5C'],
] as const
const LOGINS = [['Max Login', 'bx-up-arrow-circle text-primary', 'Max'], ['minimum login', 'bx-down-arrow-circle icon-light', 'Min']] as const

export function Dashboard() {
  const [vb, setVb] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [wallet, setWallet] = useState(0)
  const [earner, setEarner] = useState(0)
  useEffect(() => {
    let alive = true
    document.title = 'Dashboard'
    loadPage(`${P}Dashboard`, {}).then((d) => { if (alive) setVb(d) }, (e) => { if (alive) setError(errorText(e)) })
    return () => { alive = false }
  }, [])
  if (!vb) return <section className="panel"><div className="panel-body"><p className={`p-3 ${error ? 'text-danger' : ''}`}>{error || 'Loading...'}</p></div></section>

  const ws = get(vb, 'Wallet_Summary') as Row | null
  const w = WALLETS[wallet]
  const e = EARNERS[earner]
  const kyc = (id: number, label: string, cls: string) => <Link to={`${P}Member-KYC-List?SearchAllStatus=${id}`}><span className={cls}>{label}</span></Link>

  return (
    <section className="panel"><div className="panel-body"><div className="container-fluid"><div className="row"><div className="col-md-12"><div className="row margin-top-30">
      <div className="col-lg-9">
        <div className="row margin-bottom-30" id="divMemberSummary"><div className="col-lg-12">
          <div className="common-box1 Website-Analytics">
            <div className="d-flex common-box-header pb-0"><h5>Member Summary</h5></div>
            <div className="new-card-content">
              <div className="d-flex justify-content-around align-items-center flex-wrap">
                {MEMBERS.map(([cls, img, label, field, to, color]) => (
                  <div className={cls} key={field}>
                    <div className="Member-Summary-img"><img src={`/Images/${img}.svg`} alt="" /></div>
                    <span className="align-middle text-muted">{label}</span>
                    <div className="d-flex"><Radial value={num(vb, field)} color={color} /><Link to={P + to}><h4 className="color-light mt-3 ml-2">{str(vb, field)}</h4></Link></div>
                  </div>
                ))}
              </div>
              <div id="analytics-bar-chart" />
            </div>
          </div>
        </div></div>

        <div className="row margin-bottom-30" id="divFinancialSummary"><div className="col-md-12">
          <div className="common-box1 compnay-profile-wrp p-3">
            <div className="d-flex common-box-header">
              {/* Images/logo.png returns 404 on the live site, so there is no logo file to carry over */}
              <div className="company-logo-wrp" />
              <div className="ml-3"><h5 className="mb-0">Financial Summary</h5><small className="color-dark-light">Awesome App for Project Management</small></div>
            </div>
            <div className="new-card-content mt-3 pt-2">
              <div className="table-responsive ps">
                <table className="table table-borderless">
                  <thead><tr className="text-center">{['Total Sales', 'Income Generated', 'On Hold', 'Process', 'Pending'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                  <tbody><tr>
                    <td><div className="badge badge-light-primary text-center mt-3">{str(vb, 'TotalSales')}</div></td>
                    <td className="pl-0"><div className="badge badge-light-warning text-center mt-3">0</div></td>
                    {[1, 2, 3].map((n) => <td key={n}><div className="text-center mt-3">0</div></td>)}
                  </tr></tbody>
                </table>
              </div>
              <div className="process-bar mt-3">
                <div className="d-flex justify-content-between"><span>Distributed Income %</span><span>Reserved Pool %</span></div>
                <div className="progress progress-bar-primary progress-sm mb-3 mt-2"><div className="progress-bar progress-label" style={{ width: '0%' }} /></div>
              </div>
            </div>
          </div>
        </div></div>

        <div className="row margin-bottom-30" id="divWalletSummary"><div className="col-md-12">
          <div className="common-box1 Wallet-Summery-wrp">
            <div className="waller-left-con">
              <div className="common-box-header d-flex justify-content-between align-items-center"><h5>Wallet Summary</h5></div>
              <div className="new-card-content Wallet-Summary-bar pt-0">
                {WALLETS.map(([label, field, per, kind, icon, bg]) => (
                  <div className="d-flex activity-content" key={field}>
                    <div className="width-wrp"><div className={`Wallet-sm-wrp ${bg} m-0 mr-75`}><i className={`bx ${icon} text-${kind}`} /></div></div>
                    <div className="Wallet-sm-wrp-content activity-progress flex-grow-1">
                      <small className="text-muted d-inline-block mb-50">{label}</small><small className="float-right">{money(ws, field)}</small>
                      <Bar kind={kind} pct={str(ws, per)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="waller-right-con border-left-new pl-3 mt-3 pb-3 pr-3">
              <div className="e-wallet-history-wrp pt-3"><div className="swiper-container" id="pk"><div className="swiper-wrapper list-wallet-data" style={{ display: 'flex' }}>
                {WALLETS.map((x, i) => (
                  <div key={x[1]} title={x[0]} role="button" className={`swiper-slide1 ${i === wallet ? 'active' : ''}`} onClick={() => setWallet(i)}><div><i className={`bx ${x[6]}`} /></div></div>
                ))}
              </div></div></div>
              <div className="e-wallet-history mt-3" style={{ display: 'block' }}><div className="table-responsive">
                {list(vb, w[7]).map((r, i) => <table className="w-100" key={i}><tbody><tr><td>{str(r, 'USERNAME')}</td><td className="text-right">{money(r, w[8])}</td></tr></tbody></table>)}
              </div></div>
            </div>
          </div>
        </div></div>

        <div className="row margin-bottom-30" id="divSalesReports"><div className="col-md-12">
          <div className="common-box1 sale-reports-wrp">
            <div className="common-box-header d-flex justify-content-between align-items-center">
              <h5>Sales Reports</h5>
              <div className="btn-group" role="group"><input type="button" className="btn-monthly" value="Monthly" /><input type="button" className="btn-annually" value="Annually" /></div>
            </div>
            <div className="new-card-content"><OrderActivityChart /></div>
          </div>
        </div></div>

        <div className="row margin-bottom-30" id="divTopEarners"><div className="col-md-12" id="widget-earnings">
          <div className="common-box1 top-earners">
            <div className="common-box-header d-flex align-items-center"><h5>Top Earners</h5></div>
            <div className="new-card-content"><div className="widget-earnings-swiper swiper-container p-1"><div className="swiper-wrapper" style={{ display: 'flex' }}>
              {EARNERS.map(([label, icon], i) => (
                <div key={label} role="button" onClick={() => setEarner(i)} className={`swiper-slide rounded swiper-shadow py-75 px-2 d-flex align-items-center ${i === earner ? 'swiper-slide-active' : ''}`}>
                  <i className={`bx ${icon} mr-50 font-large-1`} /><div className="swiper-text">{label}</div>
                </div>
              ))}
            </div></div></div>
            <div className="new-card-content"><div className="wrapper-content" style={{ display: 'block' }}><div className="widget-earnings-scroll table-responsive">
              <table className="table table-borderless"><tbody>
                {list(vb, e[2]).map((r, i) => (
                  <tr key={i}>
                    <td><div className="eareners-content-wrp d-flex"><div className="earners-name"><h6 className="color-light mb-0">{str(r, 'USERNAME')}</h6></div></div></td>
                    <td className="px-0 w-50"><Bar kind="primary" pct={str(r, 'PERCENTAGE')} /></td>
                    <td className="text-center"><span className="badge badge-light-primary">{money(r, e[3])}</span></td>
                  </tr>
                ))}
              </tbody></table>
            </div></div></div>
          </div>
        </div></div>
      </div>

      <div className="col-lg-3">
        <div className="common-box1 e-wallet-requerst margin-bottom-30" id="divE-wallletRequest">
          <div className="d-flex common-box-header"><h5>E-walllet Request</h5></div>
          <div className="new-card-content pt-0 d-flex align-items-center justify-content-between"><div className="d-flex align-items-center">
            <div className="m-0 mr-2"><div className="bg-rgba-primary e-wallet-requerst-icons"><i className="bx bx-wallet-alt text-primary" /></div></div>
            <div className="total-amount"><h5 className="m-0 color-light">{str(vb, 'EWalletRequestPending')}</h5><small className="color-dark-light">Pending Request</small></div>
          </div></div>
        </div>
        <div className="common-box1 kyc-Summary margin-bottom-30" id="divIncomeSummary">
          <div className="d-flex flex-column common-box-header"><h5>Income Summary</h5><small className="color-dark-light">Last payout executed on {str(vb, 'LastRunPayout')}</small></div>
          <div className="new-card-content pt-0">
            <h5 className="mb-1 color-light">Income Amount</h5>
            <ul className="Income-Amount-list d-flex justify-content-between flex-column pl-0 mb-0">
              <Line bullet="warning" label={<span>Direct </span>} value={str(vb, 'DirectIncome')} pct={str(vb, 'DirectIncomePer')} />
              <Line bullet="aproved" label={<span>Binary </span>} value={str(vb, 'BinaryIncome')} pct={str(vb, 'BinaryIncomePer')} />
              <Line bullet="aproved" label={<span>ROI </span>} value={str(vb, 'ROI')} pct={str(vb, 'ROIPer')} />
              <Line bullet="danger" label={<span>Level </span>} value={str(vb, 'LevelIncome')} pct={str(vb, 'LevelIncomePer')} last />
            </ul>
          </div>
        </div>
        <div className="common-box1 login-Summary margin-bottom-30" id="divLoginSummary">
          <div className="d-flex flex-column common-box-header"><h5>Login Summary</h5><small className="color-dark-light">Calculated in last 7 days</small></div>
          <div className="new-card-content pt-0">
            {LOGINS.map(([label, icon, k]) => (
              <div className="d-flex justify-content-between mb-3" key={k}>
                <div className="login-info d-flex align-items-center">
                  <i className={`bx ${icon} mr-2`} />
                  <div className="login-info-content"><h6 className="m-0 color-light">{label}</h6><small className="text-muted">{str(vb, `${k}LoginDate`)}</small></div>
                </div>
                <h6 className="mb-0 color-light">{str(vb, `${k}LoginCount`)}</h6>
              </div>
            ))}
          </div>
        </div>
        <div className="common-box1 kyc-Summary margin-bottom-30" id="divKYCSummary">
          <div className="d-flex common-box-header"><h5>KYC Summary</h5></div>
          <div className="new-card-content pt-0"><div className="new-card-body">
            <ul className="d-flex justify-content-between flex-column pl-0 mb-0">
              <Line bullet="warning" label={kyc(1, 'Pending', 'text-white')} value={str(vb, 'PendingKYC')} pct={str(vb, 'PerPendingKYC')} />
              <Line bullet="aproved" label={kyc(2, 'Approved', 'text-success')} value={str(vb, 'ApprovedKYC')} pct={str(vb, 'PerApprovedKYC')} />
              <Line bullet="aproved" label={kyc(3, 'Rejected', 'text-danger')} value={str(vb, 'RejectedKYC')} pct={str(vb, 'PerRejectedKYC')} />
              <Line bullet="danger" label={kyc(0, 'Non KYC ', '')} value={str(vb, 'NonKYC')} pct={str(vb, 'PerNonKYC')} last />
            </ul>
          </div></div>
        </div>
      </div>
    </div></div></div></div></div></section>
  )
}
