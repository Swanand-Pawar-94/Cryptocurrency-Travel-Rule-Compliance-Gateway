import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, LoaderCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { endpoints } from '../../services/api'
import SphereNavigation from './components/SphereNavigation'
import useSphereControls from './hooks/useSphereControls'
import { sphereWindows } from './sphereConfig'
import './sphere.css'

const ComplianceSphere = lazy(() => import('./three/ComplianceSphere'))

const asArray = (value) => Array.isArray(value) ? value : null
const responseData = (result) => result?.status === 'fulfilled' ? result.value.data : null

function SceneLoading() {
  return <div className="sphere-loading sphere-ui"><LoaderCircle size={25}/><span>INITIALIZING SPHERICAL NETWORK</span></div>
}

function ApiNotice({ healthStatus }) {
  if (healthStatus !== 'OFFLINE') return null
  return <div className="sphere-api-notice sphere-ui" role="status"><AlertTriangle size={14}/><span>Gateway API is unavailable. API panels use clearly marked demonstration data.</span><Link to="/login">Sign in <span>↗</span></Link></div>
}

export default function CinematicPage() {
  const { user, ready } = useAuth()
  const [selectedWindow, setSelectedWindow] = useState(null)
  const [snapshot, setSnapshot] = useState({ healthStatus: 'CHECKING', analytics: null, requests: null, vasps: null, audit: null, user: null, loading: true })
  const [compact, setCompact] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  const clearSelection = useCallback(() => setSelectedWindow(null), [])
  const selectWindow = useCallback((id) => setSelectedWindow(id), [])
  const controls = useSphereControls({ selectedWindow, onSelectWindow: selectWindow, onClearSelection: clearSelection })
  const selectedDefinition = useMemo(() => sphereWindows.find((item) => item.id === selectedWindow) || null, [selectedWindow])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const updateCompact = () => setCompact(media.matches || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || Boolean(navigator.connection?.saveData))
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotion = () => setReducedMotion(motion.matches)
    updateCompact(); updateMotion()
    media.addEventListener?.('change', updateCompact)
    motion.addEventListener?.('change', updateMotion)
    return () => { media.removeEventListener?.('change', updateCompact); motion.removeEventListener?.('change', updateMotion) }
  }, [])

  useEffect(() => {
    if (!ready) return undefined
    let active = true
    setSnapshot({ healthStatus: 'CHECKING', analytics: null, requests: null, vasps: null, audit: null, user, loading: true })
    const requests = [endpoints.health()]
    if (user) requests.push(endpoints.analytics(), endpoints.requests(), endpoints.vasps())
    if (user?.role === 'ADMIN') requests.push(endpoints.audit())

    Promise.allSettled(requests).then((results) => {
      if (!active) return
      const health = responseData(results[0])
      let cursor = 1
      const analytics = user ? responseData(results[cursor++]) : null
      const requestRows = user ? asArray(responseData(results[cursor++])) : null
      const vaspRows = user ? asArray(responseData(results[cursor++])) : null
      const auditRows = user?.role === 'ADMIN' ? asArray(responseData(results[cursor])) : null
      setSnapshot({
        healthStatus: health ? 'ONLINE' : 'OFFLINE',
        analytics,
        requests: requestRows,
        vasps: vaspRows,
        audit: auditRows,
        user,
        loading: false,
      })
    })

    return () => { active = false }
  }, [ready, user?.id, user?.role, user?.email])

  return <main
    ref={controls.viewportRef}
    className={`sphere-experience${controls.isDragging ? ' is-dragging' : ''}${compact ? ' is-compact' : ''}${reducedMotion ? ' is-reduced-motion' : ''}`}
    aria-label="Interactive Travel Rule compliance sphere"
    tabIndex={0}
    {...controls.viewportHandlers}
  >
    <div className="sphere-atmosphere" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div>
    <div className="sphere-canvas-wrap" aria-label="3D network with eight information windows">
      <Suspense fallback={<SceneLoading/>}>
        <ComplianceSphere
          snapshot={snapshot}
          selectedWindow={selectedWindow}
          sphereRotation={controls.targetRotation}
          inertia={controls.inertia}
          isDragging={controls.isDragging}
          compact={compact}
          motion={!reducedMotion}
          onSelectWindow={controls.focusWindow}
        />
      </Suspense>
    </div>

    <div className="sphere-vignette" aria-hidden="true"/>
    <SphereNavigation
      user={user}
      healthStatus={snapshot.healthStatus}
      selectedWindow={selectedDefinition}
      direction={controls.direction}
      onReset={controls.resetView}
      onClearSelection={clearSelection}
    />
    <ApiNotice healthStatus={snapshot.healthStatus}/>
    <div className="sphere-corner-stamp sphere-ui"><span>TRG / INTERACTIVE CONTROL ENVIRONMENT</span><span>NO ASSET SETTLEMENT</span></div>
  </main>
}
