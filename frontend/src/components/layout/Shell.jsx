import { Suspense, useEffect, useState } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import AuthenticatedSphere from '../../features/cinematic/AuthenticatedSphere'

function DashboardLoading() {
  return <div className="sphere-page-loading"><i/><span>LOADING DASHBOARD WINDOW</span></div>
}

export default function Shell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const outlet = useOutlet()
  const [reducedMotion, setReducedMotion] = useState(false)
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(preference.matches)
    update()
    preference.addEventListener?.('change', update)
    return () => preference.removeEventListener?.('change', update)
  }, [])
  return <div className="app-shell sphere-app-shell"><Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)}/><div className="main-column"><Topbar onMenu={() => setMobileOpen(true)}/><main className="main-content sphere-main-content" key={location.pathname}><AuthenticatedSphere reducedMotion={reducedMotion}><Suspense fallback={<DashboardLoading/>}>{outlet}</Suspense></AuthenticatedSphere></main><footer className="app-footer"><span>Northstar Travel Rule Gateway</span><span><i className="footer-dot"/>Information exchange only · No blockchain execution</span></footer></div></div>
}
