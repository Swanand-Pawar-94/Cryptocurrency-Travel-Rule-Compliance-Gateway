import { Bell, Menu, Search, ShieldCheck } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { resolveTopbarTitle } from './topbarTitles'
import { isDemoMode } from './demoMode'
export default function Topbar({ onMenu }) {
  const { user } = useAuth(); const location = useLocation(); const navigate = useNavigate(); const [title, section] = resolveTopbarTitle(location.pathname)
  const demoMode = isDemoMode(import.meta.env.VITE_DEMO_MODE)
  return <header className="topbar"><button className="mobile-menu icon-button" onClick={onMenu} aria-label="Open menu"><Menu size={19}/></button><div className="crumb"><span>{section}</span><b>/</b><strong>{title}</strong></div><div className="topbar-actions">{demoMode && <span className="demo-mode-badge" role="status" aria-label="Isolated demo environment">DEMO MODE</span>}<label className="global-search"><Search size={15}/><input aria-label="Search transactions" placeholder="Search transactions…" onKeyDown={(e) => e.key === 'Enter' && navigate(`/transactions?q=${encodeURIComponent(e.currentTarget.value)}`)}/><kbd>↵</kbd></label><div className="secure-label"><ShieldCheck size={15}/><span>SECURE SESSION</span></div><button className="top-icon" aria-label="Open compliance center" onClick={() => navigate('/compliance')}><Bell size={17}/></button><div className="top-user"><div className="avatar">{(user?.email?.[0] || 'U').toUpperCase()}</div><div><strong>{user?.email?.split('@')[0]}</strong><span>{user?.role === 'ADMIN' ? 'Administrator' : 'VASP user'}</span></div></div></div></header>
}
