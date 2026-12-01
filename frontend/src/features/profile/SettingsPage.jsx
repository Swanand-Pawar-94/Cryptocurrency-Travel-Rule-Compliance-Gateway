import { useNavigate } from 'react-router-dom'
import { AtSign, Building2, KeyRound, LogOut, ShieldCheck, Smartphone, UserRound } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { Card, PageHeading, StatusBadge } from '../../components/ui'

export default function SettingsPage() {
  const { user, logout } = useAuth(); const navigate = useNavigate()
  function signOut() { logout(); navigate('/login', { replace: true }) }
  return <div className="page-wrap"><PageHeading eyebrow="ACCOUNT / SESSION" title="Settings" description="Profile details and session controls available from the current API."/>
    <div className="settings-grid"><Card className="settings-card"><div className="settings-heading"><div className="profile-avatar"><UserRound size={20}/></div><div><span className="section-kicker">SIGNED-IN USER</span><h2>Account profile</h2></div></div><div className="settings-line"><span><AtSign size={15}/> Email</span><strong>{user?.email}</strong></div><div className="settings-line"><span><Smartphone size={15}/> Mobile number</span><strong>{user?.mobile_number || 'Not provided'}</strong></div><div className="settings-line"><span><ShieldCheck size={15}/> Role</span><StatusBadge status={user?.role}/></div><div className="settings-line"><span><Building2 size={15}/> Organization</span><strong>{user?.vasp_name || user?.vasp_identifier || 'Unassigned'}</strong></div><div className="settings-line"><span><KeyRound size={15}/> Authentication</span><strong>Bearer token · current tab session</strong></div><p className="settings-help">Review thresholds and asset/network catalogs are deployment configuration. Runtime editing is unavailable in this console.</p></Card>
      <Card className="settings-card preferences-card"><span className="section-kicker">SESSION</span><h2>Sign out of this device</h2><p>Signing out removes the access token from this browser tab. The API does not currently provide token revocation.</p><button className="btn btn-danger" onClick={signOut}><LogOut size={16}/> Sign out</button><div className="settings-help">The access token is held in session storage and removed when this session ends or expires.</div></Card></div>
    <div className="dashboard-note"><ShieldCheck size={15}/><span>Role and VASP permissions shown here are informational; authorization is enforced by the backend.</span></div>
  </div>
}
