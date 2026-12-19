import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ReportPage } from './components/ReportPage'
import { AdminLayout } from './layout/AdminLayout'
import { Dashboard } from './pages/Dashboard'
import { AddAdminRole, ChangePassword, CreateTicket, ManageKits, NewEmployee, VisitorNews } from './pages/forms'
import { kycReport } from './pages/kyc'
import { BankWithdrawals, CreditPage, creditPages, DebitPage, debitPages, moneyReports } from './pages/money'
import { Login } from './pages/Login'
import { CashbackMemberDetail, CashbackMemberReport, CashbackTransferDetail, CashbackTransferReport } from './pages/CashbackReports'
import { reports } from './pages/reports'
import { TreePage, trees } from './pages/Trees'

const NotConverted = () => <div className="common-box-2"><p className="p-3 mb-0">This page has not been converted to React yet.</p></div>
const P = '/AdminPanel/'

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/aminlogin" element={<Login />} />
      <Route element={<AdminLayout />}>
        <Route path={P + 'Dashboard'} element={<Dashboard />} />
        <Route path={P + 'Cashback-Transfer-Report'} element={<CashbackTransferReport />} />
        <Route path={P + 'Cashback-Transfer-Detail/:id'} element={<CashbackTransferDetail />} />
        <Route path={P + 'Cashback-Member-Report'} element={<CashbackMemberReport />} />
        <Route path={P + 'Cashback-Member-Detail/:regno'} element={<CashbackMemberDetail />} />
        {[...reports, kycReport, ...moneyReports].map((r) => <Route key={r.path} path={r.path} element={<ReportPage key={r.path} report={r} />} />)}
        {trees.map((t) => <Route key={t.path} path={t.path} element={<TreePage key={t.path} cfg={t} />} />)}
        <Route path={P + 'Create-Ticket'} element={<CreateTicket />} />
        <Route path={P + 'Change-Password-by-Admin'} element={<ChangePassword />} />
        <Route path={P + 'Visitor-news'} element={<VisitorNews />} />
        <Route path={P + 'Manage-Kits'} element={<ManageKits />} />
        <Route path={P + 'add-Admin-Role'} element={<AddAdminRole />} />
        <Route path={P + 'new-employee'} element={<NewEmployee />} />
        {creditPages.map((c) => <Route key={c.path} path={c.path} element={<CreditPage key={c.path} cfg={c} />} />)}
        {debitPages.map((c) => <Route key={c.path} path={c.path} element={<DebitPage key={c.path} cfg={c} />} />)}
        <Route path={P + 'Bank-Withdrawal-Request'} element={<BankWithdrawals />} />
        <Route path={P + '*'} element={<NotConverted />} />
      </Route>
      <Route path="*" element={<Navigate to="/AdminPanel/Dashboard" replace />} />
    </Routes>
  </BrowserRouter>,
)
