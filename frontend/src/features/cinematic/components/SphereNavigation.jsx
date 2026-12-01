import { ArrowUpRight, ChevronLeft, Compass, Crosshair, Fingerprint, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function SphereNavigation({ user, healthStatus, selectedWindow, direction, onReset, onClearSelection }) {
  const dashboardPath = user ? '/dashboard' : '/login'
  return <>
    <header className="sphere-topbar sphere-ui">
      <Link to="/" className="sphere-brand" aria-label="Travel Rule Gateway home">
        <span className="sphere-brand-mark"><Fingerprint size={19}/></span>
        <span><strong>TRAVEL RULE</strong><small>COMPLIANCE GATEWAY</small></span>
      </Link>
      <div className="sphere-top-context"><span className="sphere-live-dot"/><span>INTEROPERABILITY NETWORK</span><i>·</i><span>INFORMATION EXCHANGE ONLY</span></div>
      <nav className="sphere-top-actions" aria-label="Primary navigation">
        <Link to="/login" className="sphere-signin">{user ? user.email || 'WORKSPACE' : 'SIGN IN'}</Link>
        <Link to={dashboardPath} state={!user ? { from: '/dashboard' } : undefined} className="sphere-dashboard-link">OPEN DASHBOARD <ArrowUpRight size={14}/></Link>
      </nav>
    </header>

    <div className="sphere-overline sphere-ui"><span>LIVE SPHERICAL CONTROL SURFACE</span><i> / </i><span>08 ATTACHED WINDOWS</span></div>

    <div className="sphere-core-copy sphere-ui" aria-hidden="true">
      <span>TRAVEL RULE GATEWAY</span>
      <strong>COMPLIANCE<br/>INTELLIGENCE CORE</strong>
      <small><i className={healthStatus === 'ONLINE' ? 'is-online' : ''}/>{healthStatus === 'CHECKING' ? 'CHECKING API' : healthStatus === 'ONLINE' ? 'GATEWAY API ONLINE' : 'API UNAVAILABLE'}</small>
    </div>

    <div className="sphere-bottom-bar sphere-ui">
      <div className="sphere-direction"><Compass size={16}/><span><small>ORIENTATION</small><strong>{direction.pitch > 0 ? '+' : ''}{direction.pitch}° <i>PITCH</i> · {direction.yaw}° <i>YAW</i></strong></span></div>
      <div className="sphere-interaction-hint"><span className="sphere-drag-icon"><i/><i/><i/><i/></span><span><strong>DRAG TO EXPLORE THE NETWORK</strong><small>Scroll vertically · Shift + scroll horizontally · Swipe on touch</small></span></div>
      <div className="sphere-view-actions">
        {selectedWindow && <button type="button" className="sphere-control sphere-back" onClick={onClearSelection}><ChevronLeft size={15}/> FULL SPHERE</button>}
        <button type="button" className="sphere-control" onClick={onReset}><RotateCcw size={14}/> RESET VIEW</button>
        <Link to={dashboardPath} state={!user ? { from: '/dashboard' } : undefined} className="sphere-control sphere-control-primary"><Crosshair size={14}/> DASHBOARD</Link>
      </div>
    </div>

    {selectedWindow && <div className="sphere-selected-label sphere-ui"><span>FOCUSED WINDOW</span><strong>{selectedWindow.title}</strong><button type="button" onClick={onClearSelection} aria-label="Return to full sphere">×</button></div>}
  </>
}
