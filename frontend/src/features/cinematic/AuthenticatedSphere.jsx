import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useContext } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Compass, RotateCcw } from 'lucide-react'
import { useLocation, useNavigate, UNSAFE_LocationContext, UNSAFE_NavigationContext, UNSAFE_RouteContext } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useSphereControls from './hooks/useSphereControls'
import { AUTH_CAMERA_FOV, AUTH_CAMERA_Z, AUTH_SPHERE_RADIUS, AUTH_WINDOW_RADIUS, authenticatedWindows, resolveDashboardWindow } from './authenticatedSphereConfig'
import { SPHERE_ROTATION_ORDER, sphereFocusRotation, sphereWindowPosition } from './sphereConfig'
import SphereContextBridge from './components/SphereContextBridge'
import AdaptiveCanvas from './AdaptiveCanvas'
import GatewayVisualFallback from './GatewayVisualFallback'
import { getSphereBridgeRouteContext } from './routeContext'
import { dashboardPanelDistanceFactor, dashboardPanelSize } from './sphereInteraction'
import './authenticatedSphere.css'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const rad = (degrees) => degrees * Math.PI / 180

function makeGrid() {
  const lines = []
  const segments = 144
  for (const latitude of [-72, -54, -36, -18, 0, 18, 36, 54, 72]) {
    const points = Array.from({ length: segments + 1 }, (_, index) => {
      const longitude = index / segments * Math.PI * 2
      const latitudeRadians = rad(latitude)
      return [
        Math.sin(longitude) * Math.cos(latitudeRadians) * (AUTH_SPHERE_RADIUS + 0.012),
        Math.sin(latitudeRadians) * (AUTH_SPHERE_RADIUS + 0.012),
        Math.cos(longitude) * Math.cos(latitudeRadians) * (AUTH_SPHERE_RADIUS + 0.012),
      ]
    })
    lines.push({ id: `lat-${latitude}`, points, color: latitude === 0 ? '#5cecff' : '#2681ae', opacity: latitude === 0 ? 0.42 : 0.2 })
  }
  for (let index = 0; index < 24; index += 1) {
    const longitude = index / 24 * Math.PI * 2
    const points = Array.from({ length: segments + 1 }, (_, step) => {
      const latitude = -Math.PI / 2 + step / segments * Math.PI
      return [
        Math.sin(longitude) * Math.cos(latitude) * (AUTH_SPHERE_RADIUS + 0.014),
        Math.sin(latitude) * (AUTH_SPHERE_RADIUS + 0.014),
        Math.cos(longitude) * Math.cos(latitude) * (AUTH_SPHERE_RADIUS + 0.014),
      ]
    })
    lines.push({ id: `lon-${index}`, points, color: index % 4 === 0 ? '#51dff2' : '#246b98', opacity: index % 4 === 0 ? 0.3 : 0.14 })
  }
  return lines
}

function SphericalMesh({ sphereRef, motion }) {
  const grid = useMemo(makeGrid, [])
  const nodes = useMemo(() => Array.from({ length: 92 }, (_, index) => {
    const y = 1 - index / 91 * 2
    const ringRadius = Math.sqrt(1 - y * y)
    const angle = index * Math.PI * (3 - Math.sqrt(5))
    return {
      position: [Math.cos(angle) * ringRadius * (AUTH_SPHERE_RADIUS + 0.045), y * (AUTH_SPHERE_RADIUS + 0.045), Math.sin(angle) * ringRadius * (AUTH_SPHERE_RADIUS + 0.045)],
      color: index % 13 === 0 ? '#b49aff' : index % 4 === 0 ? '#50baff' : '#86f2ff',
      size: index % 5 === 0 ? 0.07 : 0.043,
      phase: index * 0.37,
    }
  }), [])
  return <group>
    <mesh ref={sphereRef}>
      <sphereGeometry args={[AUTH_SPHERE_RADIUS, 72, 56]}/>
      <meshPhysicalMaterial color="#061827" metalness={0.54} roughness={0.3} clearcoat={0.9} clearcoatRoughness={0.2} transparent opacity={0.24} emissive="#07263a" emissiveIntensity={0.3} side={THREE.DoubleSide} depthWrite={false}/>
    </mesh>
    <mesh>
      <sphereGeometry args={[AUTH_SPHERE_RADIUS - 0.2, 48, 36]}/>
      <meshBasicMaterial color="#06111e" transparent opacity={0.2} side={THREE.BackSide} depthWrite={false}/>
    </mesh>
    {grid.map((line) => <Line key={line.id} points={line.points} color={line.color} lineWidth={line.id === 'lat-0' ? 1.4 : 0.68} transparent opacity={line.opacity}/>) }
    {nodes.map((node, index) => <NetworkNode key={index} {...node} motion={motion}/>) }
    <DataStream motion={motion}/>
  </group>
}

function NetworkNode({ position, color, size, phase, motion }) {
  const node = useRef()
  useFrame(({ clock }) => {
    if (!motion || !node.current) return
    node.current.scale.setScalar(1 + 0.17 * (Math.sin(clock.elapsedTime * 1.35 + phase) + 1) / 2)
  })
  return <mesh ref={node} position={position}>
    <sphereGeometry args={[size, 10, 10]}/>
    <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} roughness={0.28}/>
  </mesh>
}

function DataStream({ motion }) {
  const particles = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const count = 72
  useFrame(({ clock }) => {
    if (!motion || !particles.current) return
    for (let index = 0; index < count; index += 1) {
      const longitude = (index / count * Math.PI * 2) + clock.elapsedTime * (index % 2 ? -0.045 : 0.045)
      const latitude = Math.sin(index * 2.399) * 0.82
      dummy.position.set(...sphereWindowPosition({ latitude: latitude * 180 / Math.PI, longitude: longitude * 180 / Math.PI }, AUTH_SPHERE_RADIUS + 0.08))
      dummy.scale.setScalar(index % 8 === 0 ? 0.043 : 0.024)
      dummy.updateMatrix()
      particles.current.setMatrixAt(index, dummy.matrix)
    }
    particles.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={particles} args={[undefined, undefined, count]}>
    <sphereGeometry args={[1, 7, 7]}/>
    <meshBasicMaterial color="#b7f9ff" toneMapped={false} transparent opacity={0.9} depthWrite={false}/>
  </instancedMesh>
}

function OrbitalRing({ radius, rotation, color, speed, motion }) {
  const orbit = useRef()
  useFrame((_, delta) => { if (motion && orbit.current) orbit.current.rotation.y += delta * speed })
  return <group ref={orbit} rotation={rotation}>
    <mesh>
      <torusGeometry args={[radius, 0.025, 8, 220]}/>
      <meshBasicMaterial color={color} transparent opacity={0.28} depthWrite={false}/>
    </mesh>
    <mesh position={[radius, 0, 0]}>
      <sphereGeometry args={[0.11, 14, 14]}/>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2}/>
    </mesh>
  </group>
}

function IntelligenceCore({ focused, motion }) {
  const core = useRef()
  const ring = useRef()
  const color = focused === 'compliance' ? '#8ef2ca' : focused === 'risk' ? '#f0bc7a' : focused === 'analytics' ? '#b7a3ff' : '#5ceaff'
  useFrame(({ clock }, delta) => {
    if (!motion) return
    if (core.current) {
      core.current.rotation.y += delta * 0.22
      core.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.4) * 0.035)
    }
    if (ring.current) ring.current.rotation.z += delta * 0.28
  })
  return <group>
    <pointLight color={color} intensity={3.2} distance={8}/>
    <mesh ref={core}><icosahedronGeometry args={[0.82, 2]}/><meshPhysicalMaterial color="#0a3146" emissive={color} emissiveIntensity={1.6} roughness={0.2} metalness={0.54} clearcoat={1}/></mesh>
    <mesh><sphereGeometry args={[0.38, 28, 28]}/><meshBasicMaterial color="#e0ffff" toneMapped={false}/></mesh>
    <mesh ref={ring} rotation={[0.5, 0.3, 0.1]}><torusGeometry args={[1.2, 0.026, 10, 120]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} metalness={0.5}/></mesh>
    <mesh rotation={[0.7, 0.8, 0.5]}><torusGeometry args={[1.48, 0.012, 8, 120]}/><meshBasicMaterial color="#a891ff" transparent opacity={0.62}/></mesh>
    <mesh><icosahedronGeometry args={[1.7, 1]}/><meshBasicMaterial color={color} wireframe transparent opacity={0.16}/></mesh>
  </group>
}

function AttachedNavigationWindow({ definition, distanceFactor, onNavigate }) {
  const Icon = definition.icon
  const normal = useMemo(() => new THREE.Vector3(...sphereWindowPosition(definition, 1)), [definition])
  const placement = useMemo(() => ({
    position: sphereWindowPosition(definition, AUTH_WINDOW_RADIUS),
    orientation: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal),
  }), [definition, normal])
  return <group position={placement.position} quaternion={placement.orientation}>
    <Html transform center distanceFactor={distanceFactor} sprite occlude pointerEvents="auto" className="sphere-navigation-anchor" zIndexRange={[9, 1]}>
      <button className="sphere-nav-window" type="button" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onNavigate(definition.to) }} aria-label={`Open ${definition.title}`}>
        <span className="sphere-nav-window-icon"><Icon size={16}/></span>
        <span><small>{definition.eyebrow}</small><strong>{definition.title}</strong></span>
        <i>OPEN</i>
      </button>
    </Html>
  </group>
}

function ActiveDashboardWindow({ definition, sphereRef, distanceFactor, panelSize, bridge, children }) {
  const normal = useMemo(() => new THREE.Vector3(...sphereWindowPosition(definition, 1)), [definition])
  const placement = useMemo(() => ({
    position: sphereWindowPosition(definition, AUTH_WINDOW_RADIUS),
    orientation: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal),
  }), [definition, normal])
  return <group position={placement.position} quaternion={placement.orientation}>
    <Html center distanceFactor={distanceFactor} occlude={[sphereRef]} pointerEvents="auto" className="sphere-active-html" zIndexRange={[24, 10]}>
      <SphereContextBridge {...bridge}>
        <section className="sphere-dashboard-window" style={{ width: panelSize.width, height: panelSize.height }} aria-label={`${definition.title} dashboard`}>
          <header className="sphere-dashboard-window-bar"><span className="sphere-window-live-dot"/><span>{definition.eyebrow}</span><strong>{definition.title}</strong><small>ATTACHED DASHBOARD WINDOW</small></header>
          <div className="sphere-dashboard-window-content">{children}</div>
        </section>
      </SphereContextBridge>
    </Html>
  </group>
}

function SphereScene({ activeWindow, activeId, controls, windows, motion, bridge, children, onNavigate }) {
  const assembly = useRef()
  const sphereRef = useRef()
  const { size, camera } = useThree()
  const panelSize = dashboardPanelSize(size.width, size.height)
  const distance = AUTH_CAMERA_Z - AUTH_WINDOW_RADIUS
  const navigationDistanceFactor = 400 * 2 * Math.tan(rad(AUTH_CAMERA_FOV / 2)) * distance / Math.max(1, size.height)
  const panelDistanceFactor = dashboardPanelDistanceFactor(AUTH_CAMERA_FOV, distance)

  useFrame((_, delta) => {
    if (!assembly.current) return
    const cameraTargetZ = AUTH_CAMERA_Z + (controls.isDragging || controls.snapPending.current ? 0.85 : 0)
    camera.position.z += (cameraTargetZ - camera.position.z) * (1 - Math.exp(-3.8 * delta))
    assembly.current.rotation.order = SPHERE_ROTATION_ORDER
    if (!controls.isDragging) {
      controls.targetRotation.current.x = clamp(controls.targetRotation.current.x + controls.inertia.current.x * delta, -1.35, 1.35)
      controls.targetRotation.current.y += controls.inertia.current.y * delta
      const friction = Math.exp(-4.4 * delta)
      controls.inertia.current.x *= friction
      controls.inertia.current.y *= friction
      if (Math.abs(controls.inertia.current.x) < 0.002) controls.inertia.current.x = 0
      if (Math.abs(controls.inertia.current.y) < 0.002) controls.inertia.current.y = 0
    }
    if (!controls.isDragging && controls.snapPending.current
      && Math.abs(controls.inertia.current.x) < 0.002
      && Math.abs(controls.inertia.current.y) < 0.002) {
      controls.snapPending.current = false
      controls.snapToNearest()
    }
    const damping = motion ? 1 - Math.exp(-5.2 * delta) : 1
    assembly.current.rotation.x += (controls.targetRotation.current.x - assembly.current.rotation.x) * damping
    assembly.current.rotation.y += (controls.targetRotation.current.y - assembly.current.rotation.y) * damping
  })

  return <group ref={assembly}>
    <SphericalMesh sphereRef={sphereRef} motion={motion}/>
    <OrbitalRing radius={AUTH_SPHERE_RADIUS + 0.54} rotation={[0.82, 0.2, -0.3]} color="#52dff2" speed={0.035} motion={motion}/>
    <OrbitalRing radius={AUTH_SPHERE_RADIUS + 0.9} rotation={[1.12, -0.7, 0.16]} color="#a58fff" speed={-0.027} motion={motion}/>
    <IntelligenceCore focused={activeId} motion={motion}/>
    {windows.filter((item) => item.id !== activeId).map((item) => <AttachedNavigationWindow key={item.id} definition={item} distanceFactor={navigationDistanceFactor} onNavigate={onNavigate}/>) }
    <ActiveDashboardWindow key={activeWindow.id} definition={activeWindow} sphereRef={sphereRef} distanceFactor={panelDistanceFactor} panelSize={panelSize} bridge={bridge}>{children}</ActiveDashboardWindow>
  </group>
}

function SphereLoading() {
  return <div className="sphere-page-loading"><i/><span>POSITIONING DASHBOARD WINDOW</span></div>
}

function SphereDOMFallback({ definition, bridge, children, status, retry, reducedMotion }) {
  const contextLost = status === 'context-lost'
  const initializing = status === 'initializing'
  return <div className="sphere-dom-fallback">
    <div className="sphere-dom-fallback-visual"><GatewayVisualFallback reducedMotion={reducedMotion}/></div>
    <div className="sphere-dom-fallback-message" role="status" aria-live="polite">
      <strong>{contextLost ? '3D graphics paused' : initializing ? 'Preparing the 3D workspace' : '3D workspace unavailable'}</strong>
      <span>{contextLost ? 'The standard dashboard remains available while graphics recover.' : initializing ? 'Your standard dashboard is ready while the scene starts.' : 'Using a lightweight gateway view. Dashboard actions remain available.'}</span>
      <button type="button" onClick={retry}>Try 3D again</button>
    </div>
    <SphereContextBridge {...bridge}>
      <section className="sphere-dashboard-window sphere-dashboard-window-fallback" aria-label={`${definition.title} dashboard`}>
        <header className="sphere-dashboard-window-bar"><span className="sphere-window-live-dot"/><span>{definition.eyebrow}</span><strong>{definition.title}</strong><small>STANDARD VIEW</small></header>
        <div className="sphere-dashboard-window-content">{children}</div>
      </section>
    </SphereContextBridge>
  </div>
}

export default function AuthenticatedSphere({ children, reducedMotion }) {
  const location = useLocation()
  const navigate = useNavigate()
  const activeWindow = resolveDashboardWindow(location.pathname)
  const [selectedWindow, setSelectedWindow] = useState(null)
  const navigation = useContext(UNSAFE_NavigationContext)
  const routerLocation = useContext(UNSAFE_LocationContext)
  const route = useContext(UNSAFE_RouteContext)
  const auth = useAuth()
  const toast = useToast()
  const dashboardWindows = useMemo(() => authenticatedWindows.filter((item) => !item.admin || auth.user?.role === 'ADMIN'), [auth.user?.role])
  const navigateWindow = useCallback((window) => navigate(window.to), [navigate])
  const bridge = useMemo(() => {
    return {
      navigation,
      location: routerLocation,
      route: getSphereBridgeRouteContext(route),
      auth,
      toast,
    }
  }, [navigation, routerLocation, route, auth, toast])
  const onSelectWindow = useCallback((id) => setSelectedWindow(id), [])
  const controls = useSphereControls({ selectedWindow, onSelectWindow, onClearSelection: onSelectWindow, onNavigateWindow: navigateWindow, windows: dashboardWindows, reducedMotion, focusLift: 0 })
  const activeId = activeWindow.id
  const resetToActive = useCallback(() => controls.focusWindow(activeId), [activeId, controls.focusWindow])

  useEffect(() => {
    if (selectedWindow !== activeId) controls.focusWindow(activeId)
  }, [activeId, controls.focusWindow, selectedWindow])

  return <div
    className={`sphere-dashboard-viewport${controls.isDragging ? ' is-dragging' : ''}${reducedMotion ? ' is-reduced-motion' : ''}`}
    ref={controls.viewportRef}
    aria-label="Spherical application workspace"
    tabIndex={0}
    onKeyDown={controls.onKeyDown}
  >
    <div className="sphere-dashboard-atmosphere" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/></div>
    <div className="sphere-orbit-canvas">
      <AdaptiveCanvas
        fallback={({ status, retry }) => <SphereDOMFallback definition={activeWindow} bridge={bridge} status={status} retry={retry} reducedMotion={reducedMotion}>{children}</SphereDOMFallback>}
        canvasProps={{ camera: { position: [0, 0, AUTH_CAMERA_Z], fov: AUTH_CAMERA_FOV, near: 0.1, far: 65 }, dpr: reducedMotion ? [1, 1.1] : [1, 1.4], gl: { antialias: false, alpha: true, powerPreference: 'high-performance' } }}
        onCreated={({ gl }) => gl.setClearColor(new THREE.Color('#03080f'), 0)}
        className="sphere-orbit-renderer"
      >
          <ambientLight intensity={0.7}/>
          <directionalLight position={[7, 6, 12]} intensity={1.15} color="#c4f5ff"/>
          <pointLight position={[-7, -4, -8]} intensity={1.2} color="#315cff" distance={28}/>
          <pointLight position={[3, 0, 0]} intensity={0.8} color="#6b75ff" distance={17}/>
          <SphereScene activeWindow={activeWindow} activeId={activeId} controls={controls} windows={dashboardWindows} motion={!reducedMotion} bridge={bridge} onNavigate={navigate}>{children || <Suspense fallback={<SphereLoading/>}>Loading workspace</Suspense>}</SphereScene>
      </AdaptiveCanvas>
    </div>
    <div className="sphere-dashboard-vignette" aria-hidden="true"/>
    <div className="sphere-workspace-label"><span>SPHERICAL WORKSPACE</span><i>/</i><strong>{activeWindow.title}</strong></div>
    <div className="sphere-workspace-controls">
      <div className="sphere-workspace-orientation"><Compass size={16}/><span><small>ORIENTATION</small><strong>{controls.direction.pitch}° PITCH · {controls.direction.yaw}° YAW</strong></span></div>
      <div className="sphere-workspace-hint"><span>DRAG THE WINDOW OR BACKGROUND TO EXPLORE</span><small>Swipe vertically in dashboard content to scroll</small></div>
      <div className="sphere-workspace-navigation" aria-label="Dashboard navigation">
        <button type="button" className="sphere-workspace-step" onClick={() => controls.navigateStep(-1)} aria-label="Previous dashboard"><ChevronLeft size={15}/><span>PREVIOUS</span></button>
        <button type="button" className="sphere-workspace-step" onClick={() => controls.navigateStep(1)} aria-label="Next dashboard"><span>NEXT</span><ChevronRight size={15}/></button>
      </div>
      <button type="button" className="sphere-workspace-reset" onClick={resetToActive}><RotateCcw size={14}/> CENTER CURRENT WINDOW</button>
    </div>
  </div>
}
