import { Link, NavLink, useLocation } from 'react-router-dom'
import { Activity, ArrowLeftRight, BadgeCheck, BarChart3, Building2, Box, ChevronLeft, ClipboardList, Command, Fingerprint, Inbox, LayoutDashboard, Network, PanelLeftClose, PanelLeftOpen, ShieldAlert, Settings2, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { endpoints } from '../../services/api'
import { EXCHANGE_VISUALIZER_PATH } from '../../features/transactions/visualizerNavigation'

const links = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Transactions', to: '/transactions', icon: ArrowLeftRight },
  { label: 'Received Requests', to: '/received', icon: Inbox, vaspOnly: true },
  { label: 'VASP Network', to: '/vasps', icon: Network },
  { label: 'Compliance', to: '/compliance', icon: BadgeCheck },
  { label: 'Identity Information', to: '/identity', icon: Fingerprint },
  { label: 'Risk Intelligence', to: '/risk', icon: ShieldAlert },
  { label: 'Audit Trail', to: '/audit', icon: ClipboardList, admin: true },
  { label: 'Users', to: '/admin/users', icon: Users, admin: true },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  { label: 'Settings', to: '/settings', icon: Settings2 },
]
export default function Sidebar({ mobileOpen, onClose }) {
  const [collapsed, setCollapsed] = useState(false); const { user } = useAuth(); const location = useLocation()
  const [apiState, setApiState] = useState('checking')
  useEffect(() => { let live = true; endpoints.health().then(() => live && setApiState('connected')).catch(() => live && setApiState('offline')); return () => { live = false } }, [])
  return <><div className={`sidebar-backdrop ${mobileOpen ? 'show' : ''}`} onClick={onClose}/><aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${mobileOpen ? 'sidebar-mobile-open' : ''}`}>
    <div className="brand-row"><div className="brand-mark"><Command size={19}/><span/></div>{!collapsed && <div className="brand-text"><strong>NORTHSTAR</strong><small>TRAVEL RULE GATEWAY</small></div>}<button className="mobile-close icon-button" onClick={onClose} aria-label="Close menu"><X size={18}/></button></div>
    <div className="workspace-chip"><span className="workspace-orb"/><div><strong>Gateway workspace</strong><small>{user?.role === 'ADMIN' ? 'ADMINISTRATOR' : user?.vasp_id ? `VASP MEMBER · ${user.vasp_id}` : 'MEMBERSHIP PENDING'}</small></div></div>
    <div className="nav-caption">OPERATIONS</div><nav className="side-nav" aria-label="Primary navigation">{links.filter((item) => (!item.admin || user?.role === 'ADMIN') && (!item.vaspOnly || (user?.role === 'VASP' && user?.vasp_id))).map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} end={to === '/dashboard'} title={collapsed ? label : undefined} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose}><Icon size={18}/><span>{label}</span>{location.pathname === to && <i className="nav-active-indicator"/>}</NavLink>)}</nav>
    <div className="sidebar-bottom"><Link className="visualizer-sidebar-link" to={EXCHANGE_VISUALIZER_PATH} state={{ from: `${location.pathname}${location.search}` }} title={collapsed ? '3D Exchange Visualizer' : undefined} onClick={onClose}><Box size={17}/><span>3D EXCHANGE VISUALIZER</span></Link><div className="api-status"><span className={`live-pulse api-pulse-${apiState}`}/><span>API CONNECTION</span><strong>{apiState === 'connected' ? 'Connected' : apiState === 'offline' ? 'Offline' : 'Checking'}</strong></div><button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen size={17}/> : <><PanelLeftClose size={17}/><span>Collapse sidebar</span><ChevronLeft size={14}/></>}</button><small className="version-label">GATEWAY CONSOLE · 1.0.0</small></div>
  </aside></>
}
