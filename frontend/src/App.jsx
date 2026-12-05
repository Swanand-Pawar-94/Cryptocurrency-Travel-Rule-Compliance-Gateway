import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Shell from './components/layout/Shell'
import LoginPage from './features/auth/LoginPage'
import RegisterPage from './features/auth/RegisterPage'
import UnauthorizedPage from './features/auth/UnauthorizedPage'
import { Loading } from './components/ui'
import PublicLandingPage from './features/public/PublicLandingPage'

const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'))
const TransactionsPage = lazy(() => import('./features/transactions/TransactionsPage'))
const ExchangeVisualizerPage = lazy(() => import('./features/transactions/ExchangeVisualizerPage'))
const ReceivedRequestsPage = lazy(() => import('./features/transactions/ReceivedRequestsPage'))
const TransactionDetailPage = lazy(() => import('./features/transactions/TransactionDetailPage'))
const NewTransactionPage = lazy(() => import('./features/transactions/NewTransactionPage'))
const VaspsPage = lazy(() => import('./features/vasp/VaspsPage'))
const VaspDetailPage = lazy(() => import('./features/vasp/VaspDetailPage'))
const CompliancePage = lazy(() => import('./features/compliance/CompliancePage'))
const IdentityPage = lazy(() => import('./features/identity/IdentityPage'))
const RiskPage = lazy(() => import('./features/risk/RiskPage'))
const AuditPage = lazy(() => import('./features/audit/AuditPage'))
const AnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPage'))
const SettingsPage = lazy(() => import('./features/profile/SettingsPage'))
const UsersPage = lazy(() => import('./features/admin/UsersPage'))

function Guard({ children }) {
  const { user, ready } = useAuth(); const location = useLocation()
  if (!ready) return <div className="fullscreen-loading"><Loading/></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }}/>
  return children
}

function AdminGuard({ children }) {
  const { user } = useAuth()
  return user?.role === 'ADMIN' ? children : <Navigate to="/unauthorized" replace/>
}

export default function App() {
  const { user } = useAuth()
  return <Routes>
    <Route path="/" element={user ? <Navigate to="/dashboard" replace/> : <PublicLandingPage/>}/>
    <Route path="/login" element={user ? <Navigate to="/dashboard" replace/> : <LoginPage/>}/>
    <Route path="/register" element={user ? <Navigate to="/dashboard" replace/> : <RegisterPage/>}/>
    <Route path="/unauthorized" element={<UnauthorizedPage/>}/>
    <Route path="/exchange-visualizer" element={<Guard><Suspense fallback={<div className="fullscreen-loading"><Loading label="Loading exchange visualizer"/></div>}><ExchangeVisualizerPage/></Suspense></Guard>}/>
    <Route element={<Guard><Shell/></Guard>}>
      <Route path="/dashboard" element={<DashboardPage/>}/>
      <Route path="transactions" element={<TransactionsPage/>}/>
      <Route path="received" element={<ReceivedRequestsPage/>}/>
      <Route path="transactions/new" element={<NewTransactionPage/>}/>
      <Route path="transactions/:requestId" element={<TransactionDetailPage/>}/>
      <Route path="vasps" element={<VaspsPage/>}/>
      <Route path="vasps/:identifier" element={<VaspDetailPage/>}/>
      <Route path="compliance" element={<CompliancePage/>}/>
      <Route path="identity" element={<IdentityPage/>}/>
      <Route path="risk" element={<RiskPage/>}/>
      <Route path="audit" element={<AuditPage/>}/>
      <Route path="analytics" element={<AnalyticsPage/>}/>
      <Route path="settings" element={<SettingsPage/>}/>
      <Route path="admin/users" element={<AdminGuard><UsersPage/></AdminGuard>}/>
    </Route>
    <Route path="/app/*" element={<Guard><AppRouteAlias/></Guard>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>
}

function AppRouteAlias() {
  const { pathname, search } = useLocation()
  const route = pathname.replace(/^\/app(?:\/|$)/, '')
  return <Navigate to={route ? `/${route}${search}` : '/dashboard'} replace/>
}
