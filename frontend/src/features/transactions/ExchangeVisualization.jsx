import { useEffect, useMemo, useRef, useState } from 'react'
import { Html, Line, OrbitControls } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  Activity, BadgeCheck, CircleAlert, CircleCheck, CircleDot, Clock3, LockKeyhole,
  Pause, Play, Radio, RotateCcw, ShieldAlert, ShieldCheck, Sparkles, Target,
} from 'lucide-react'
import AdaptiveCanvas from '../cinematic/AdaptiveCanvas'
import { amount, dateTime } from '../../utils/format'
import {
  buildExchangeTimeline, findStatusEvent, getExchangeStatusVisual,
} from './exchangeVisualization'
import WebGLFallbackVisualization from './WebGLFallbackVisualization'
import './exchangeVisualization.css'

const FIELD_SHAPES = [
  [1.56, -1.1], [-1.48, -0.75], [0.88, 0.92], [-0.92, 1.16],
  [2.05, 0.32], [-2.08, -0.28], [0.42, -1.62], [-0.36, 1.72],
]

function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false)
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!query) return undefined
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])
  return reducedMotion
}

function useSceneWidth(ref) {
  const [width, setWidth] = useState(900)
  useEffect(() => {
    if (!ref.current) return undefined
    const measure = () => setWidth(ref.current?.getBoundingClientRect().width || 900)
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return width
}

function createFieldCurves() {
  const reach = 3.35
  return FIELD_SHAPES.map(([lift, depth]) => new THREE.CatmullRomCurve3([
    new THREE.Vector3(-reach, 0, 0),
    new THREE.Vector3(-reach * 0.45, lift, depth),
    new THREE.Vector3(reach * 0.45, -lift * 0.8, -depth * 0.68),
    new THREE.Vector3(reach, 0, 0),
  ]))
}

function createStarPositions(count) {
  const points = new Float32Array(count * 3)
  for (let index = 0; index < count; index += 1) {
    const x = ((index * 37) % 101) / 100 - 0.5
    const y = ((index * 61 + 9) % 97) / 96 - 0.5
    const z = ((index * 29 + 17) % 89) / 88 - 0.5
    points[index * 3] = x * 12
    points[index * 3 + 1] = y * 7
    points[index * 3 + 2] = -3 - Math.abs(z * 8)
  }
  return points
}

function Starfield({ compact }) {
  const positions = useMemo(() => createStarPositions(compact ? 90 : 190), [compact])
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]}/></bufferGeometry>
    <pointsMaterial color="#8bdcf5" size={compact ? 0.025 : 0.032} transparent opacity={0.58} sizeAttenuation depthWrite={false}/>
  </points>
}

function SceneNode({ name, role, position, color, glow, selected, onSelect, reducedMotion, steady, compact, flowProgress, reactsOnArrival = false }) {
  const root = useRef()
  const rings = useRef([])
  const core = useRef()
  const light = useRef()
  useFrame(({ clock }, delta) => {
    const phase = clock.elapsedTime
    const arrival = reactsOnArrival ? flowProgress.current.value : 0
    if (!reducedMotion && !steady && core.current) core.current.scale.setScalar(1 + Math.sin(phase * 1.8 + (position[0] > 0 ? 0.7 : 0)) * 0.028 + arrival * 0.045)
    if (!reducedMotion) rings.current.forEach((ring, index) => {
      if (ring) ring.rotation.z += delta * (index % 2 ? -0.13 : 0.1) * (position[0] > 0 ? -1 : 1)
    })
    if (light.current) light.current.intensity = glow * (reducedMotion || steady ? 1 : 0.82 + Math.sin(phase * 1.55) * 0.08 + arrival * 0.22)
    if (root.current) root.current.scale.setScalar(selected ? 1.045 : 1)
  })
  return <group ref={root} position={position} onClick={(event) => { event.stopPropagation(); onSelect() }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
    <mesh ref={core}>
      <sphereGeometry args={[compact ? 0.42 : 0.49, 28, 28]}/>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={selected ? 1.55 : 1.1} roughness={0.24} metalness={0.34}/>
    </mesh>
    <mesh scale={1.17}>
      <sphereGeometry args={[compact ? 0.42 : 0.49, 20, 20]}/>
      <meshBasicMaterial color={color} wireframe transparent opacity={0.13}/>
    </mesh>
    {[0, 1, 2].map((index) => <mesh key={index} ref={(node) => { rings.current[index] = node }} rotation={[0.42 + index * 0.68, 0.5 + index * 0.51, 0.1 + index * 0.8]}>
      <torusGeometry args={[0.68 + index * 0.105, compact ? 0.009 : 0.012, 8, 76]}/>
      <meshBasicMaterial color={index === 2 ? '#b49aff' : color} transparent opacity={index === 1 ? 0.48 : 0.72}/>
    </mesh>)}
    <mesh rotation={[0.3, 0.8, 0]}>
      <torusGeometry args={[0.83, 0.006, 6, 80]}/><meshBasicMaterial color={color} transparent opacity={0.26}/>
    </mesh>
    <pointLight ref={light} color={color} intensity={glow} distance={3.2}/>
    <mesh onClick={(event) => { event.stopPropagation(); onSelect() }}>
      <sphereGeometry args={[0.96, 12, 12]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
    </mesh>
    <Html position={[0, -1.05, 0]} center distanceFactor={8} zIndexRange={[10, 0]}>
      <div className={`exchange-3d-label${selected ? ' is-selected' : ''}`}>
        <span>{role}</span><strong>{name}</strong>
      </div>
    </Html>
  </group>
}

function GatewayNode({ glow, reducedMotion, steady }) {
  const root = useRef()
  const rings = useRef([])
  useFrame(({ clock }, delta) => {
    if (!reducedMotion && !steady) rings.current.forEach((ring, index) => {
      if (ring) ring.rotation.z += delta * (index % 2 ? -0.2 : 0.16)
    })
    if (root.current) root.current.scale.setScalar(1 + (reducedMotion || steady ? 0 : Math.sin(clock.elapsedTime * 1.5) * 0.025))
  })
  return <group ref={root}>
    {[0, 1, 2].map((index) => <mesh key={index} ref={(node) => { rings.current[index] = node }} rotation={[0.28 + index * 0.6, 0.25 + index * 0.56, index * 0.72]}>
      <torusGeometry args={[0.43 + index * 0.1, 0.009, 8, 64]}/>
      <meshBasicMaterial color={index === 1 ? '#b49aff' : '#72e8f4'} transparent opacity={0.64 - index * 0.11}/>
    </mesh>)}
    <mesh rotation={[0.4, 0.55, 0]}><octahedronGeometry args={[0.22, 0]}/><meshStandardMaterial color="#bbf7ff" emissive="#52dbea" emissiveIntensity={1.7} metalness={0.58} roughness={0.25}/></mesh>
    <pointLight color="#48d9ed" intensity={glow} distance={2.6}/>
    <Html position={[0, -0.74, 0]} center distanceFactor={7} zIndexRange={[9, 0]}><div className="exchange-gateway-label"><LockKeyhole size={10}/> NORTHSTAR GATEWAY</div></Html>
  </group>
}

function DataParticles({ curves, config, reducedMotion, compact, flowProgress }) {
  const mesh = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const count = compact ? 16 : 32
  useFrame(({ clock }) => {
    if (!mesh.current) return
    const elapsed = clock.elapsedTime
    flowProgress.current.value = config.particleMode === 'forward' || config.particleMode === 'reverse'
      ? (elapsed * config.speed) % 1
      : 0
    for (let index = 0; index < count; index += 1) {
      const curve = curves[index % curves.length]
      const lane = Math.floor(index / curves.length)
      let progress
      if (config.particleMode === 'origin') progress = 0.018 + lane * 0.012
      else if (config.particleMode === 'gateway') progress = 0.47 + (reducedMotion ? 0 : Math.sin(elapsed * 0.55 + lane) * 0.028)
      else if (config.particleMode === 'paused') progress = 0.2 + ((lane * 19 + index * 7) % 57) / 100
      else if (config.particleMode === 'stopped') progress = 0.14 + ((lane * 13 + index * 11) % 68) / 100
      else {
        const phase = (elapsed * config.speed + lane / Math.max(1, count / curves.length)) % 1
        progress = config.direction < 0 ? 1 - phase : phase
      }
      const point = curve.getPointAt(THREE.MathUtils.clamp(progress, 0.01, 0.99))
      dummy.position.copy(point)
      const size = index % 8 === 0 ? 0.09 : index % 3 === 0 ? 0.063 : 0.046
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(index, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[null, null, count]}>
    <sphereGeometry args={[1, 8, 8]}/><meshBasicMaterial color={config.particleColor} transparent opacity={config.particleMode === 'stopped' ? 0.5 : 0.92} depthWrite={false}/>
  </instancedMesh>
}

function ExchangeScene({ status, config, senderName, receiverName, compact, reducedMotion, selectedNode, onNodeSelect, controlsRef, autoRotate }) {
  const network = useRef()
  const flowProgress = useRef({ value: 0 })
  const curves = useMemo(() => createFieldCurves(), [])
  const routePoints = useMemo(() => curves.map((curve) => curve.getPoints(64)), [curves])
  useFrame(({ clock }, delta) => {
    if (network.current) network.current.scale.setScalar(compact ? 0.84 : 1)
    if (network.current && !reducedMotion) {
      const steady = ['ACKNOWLEDGED', 'COMPLETED'].includes(status)
      network.current.rotation.z = steady ? 0 : Math.sin(clock.elapsedTime * 0.12) * 0.012
      network.current.position.y = steady ? 0 : Math.sin(clock.elapsedTime * 0.32) * 0.045
    }
    void delta
  })
  return <>
    <color attach="background" args={['#050c16']}/>
    <fog attach="fog" args={['#050c16', 11, 21]}/>
    <ambientLight intensity={0.34}/><directionalLight position={[0, 3, 5]} intensity={0.62} color="#c4edff"/>
    <Starfield compact={compact}/>
    <gridHelper args={[15, 30, '#15506a', '#0c293d']} position={[0, -2.15, -1.1]}/>
    <group ref={network}>
      {routePoints.map((points, index) => {
        if (!config.breakLines) return <Line key={index} points={points} color={index % 3 === 1 ? '#a38eff' : config.color} lineWidth={index % 3 === 0 ? 1.35 : 0.95} transparent opacity={config.lineOpacity * (index % 2 ? 0.76 : 1)}/>
        return <group key={index}>
          <Line points={points.slice(0, 30)} color={config.color} lineWidth={1.15} transparent opacity={config.lineOpacity}/>
          <Line points={points.slice(35)} color={config.color} lineWidth={1.15} transparent opacity={config.lineOpacity}/>
        </group>
      })}
      <SceneNode name={senderName} role="SENDING VASP" position={[-3.35, 0, 0]} color="#58dff2" glow={config.alphaGlow} selected={selectedNode === 'alpha'} onSelect={() => onNodeSelect('alpha')} reducedMotion={reducedMotion} steady={config.steady} compact={compact} flowProgress={flowProgress} reactsOnArrival={config.particleMode === 'reverse'}/>
      <SceneNode name={receiverName} role="RECEIVING VASP" position={[3.35, 0, 0]} color={config.tone === 'amber' || config.tone === 'red' ? config.color : '#9c91ff'} glow={config.betaGlow} selected={selectedNode === 'beta'} onSelect={() => onNodeSelect('beta')} reducedMotion={reducedMotion} steady={config.steady} compact={compact} flowProgress={flowProgress} reactsOnArrival={config.particleMode === 'forward' && config.speed > 0.05}/>
      <group onClick={(event) => { event.stopPropagation(); onNodeSelect('gateway') }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
        <GatewayNode glow={config.gatewayGlow} reducedMotion={reducedMotion} steady={config.steady}/>
        <mesh><sphereGeometry args={[0.62, 12, 12]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
      </group>
      <DataParticles curves={curves} config={config} reducedMotion={reducedMotion} compact={compact} flowProgress={flowProgress}/>
    </group>
    <OrbitControls ref={controlsRef} makeDefault enablePan={false} enableZoom minDistance={compact ? 8.7 : 7.5} maxDistance={16} enableDamping dampingFactor={0.065} autoRotate={autoRotate && !reducedMotion} autoRotateSpeed={0.22} rotateSpeed={0.52} zoomSpeed={0.58}/>
    <mesh visible={false} position={[0, 0, -20]}><planeGeometry args={[1, 1]}/><meshBasicMaterial/></mesh>
  </>
}

function stateIcon(status) {
  if (status === 'REVIEW_REQUIRED') return CircleAlert
  if (status === 'REJECTED') return ShieldAlert
  if (status === 'COMPLETED') return CircleCheck
  if (status === 'ACKNOWLEDGED') return BadgeCheck
  if (status === 'TRANSMITTED') return Radio
  if (status === 'VALIDATING') return Activity
  if (status === 'INITIATED') return CircleDot
  return Clock3
}

function ProfileValue({ label, value }) {
  return <div className="exchange-profile-value"><span>{label}</span><strong>{value || 'Not returned'}</strong></div>
}

export default function ExchangeVisualization({ detail, vaspDirectory = [], fullScreen = false }) {
  const sceneRef = useRef(null)
  const controlsRef = useRef(null)
  const reducedMotion = useReducedMotion()
  const sceneWidth = useSceneWidth(sceneRef)
  const compact = sceneWidth < 720
  const narrow = sceneWidth < 460
  const [selectedNode, setSelectedNode] = useState('alpha')
  const [resetKey, setResetKey] = useState(0)
  const [autoRotate, setAutoRotate] = useState(false)
  const config = useMemo(() => getExchangeStatusVisual(detail?.status, reducedMotion), [detail?.status, reducedMotion])
  const timeline = useMemo(() => buildExchangeTimeline(detail), [detail])
  const sender = detail?.sending_vasp || {}
  const receiver = detail?.receiving_vasp || {}
  const senderProfile = vaspDirectory.find((vasp) => vasp.identifier === sender.identifier)
  const receiverProfile = vaspDirectory.find((vasp) => vasp.identifier === receiver.identifier)
  const selectedProfile = selectedNode === 'beta' ? receiverProfile : selectedNode === 'gateway' ? null : senderProfile
  const selectedRequestNode = selectedNode === 'beta' ? receiver : sender
  const lastEvent = detail?.history?.at(-1)
  const transmitted = findStatusEvent(detail?.history, 'TRANSMITTED')
  const acknowledged = findStatusEvent(detail?.history, 'ACKNOWLEDGED')

  useEffect(() => {
    if (reducedMotion) setAutoRotate(false)
  }, [reducedMotion])

  useEffect(() => () => { document.body.style.cursor = '' }, [])

  function resetView() {
    controlsRef.current?.reset()
    setResetKey((value) => value + 1)
  }

  function centerScene() {
    controlsRef.current?.target?.set(0, 0, 0)
    controlsRef.current?.update()
    setResetKey((value) => value + 1)
  }

  function selectNode(node) {
    setSelectedNode(node)
  }

  const fallback = ({ retry }) => <WebGLFallbackVisualization
    config={config}
    reducedMotion={reducedMotion}
    senderName={sender.name || 'EXCHANGE ALPHA'}
    receiverName={receiver.name || 'EXCHANGE BETA'}
    onNodeSelect={selectNode}
    resetKey={resetKey}
    autoRotate={autoRotate}
    retry={retry}
  />

  return <section className={`exchange-visualization${fullScreen ? ' exchange-visualization-fullscreen' : ''}`} aria-label="Interactive Travel Rule information exchange visualization">
    {!fullScreen && <div className="exchange-visual-heading">
      <div><span className="section-kicker">LIVE ROUTE / API-RETURNED STATUS</span><h3>VASP information exchange</h3></div>
      <span className={`exchange-status-light tone-${config.tone}`}><i aria-hidden="true"/>{config.label}</span>
    </div>}
    <div className="exchange-scene-frame" ref={sceneRef} onDoubleClick={resetView}>
      <AdaptiveCanvas
        className="exchange-scene-canvas"
        canvasProps={{
          camera: { position: [0, 0, narrow ? 13.8 : compact ? 11.8 : 10.4], fov: narrow ? 43 : 40 },
          dpr: compact ? 1 : [1, 1.3],
          gl: { antialias: !compact, alpha: false, powerPreference: 'high-performance' },
        }}
        fallback={fallback}
      >
        <ExchangeScene
          status={detail.status}
          config={config}
          senderName={sender.name || 'EXCHANGE ALPHA'}
          receiverName={receiver.name || 'EXCHANGE BETA'}
          compact={compact}
          reducedMotion={reducedMotion}
          selectedNode={selectedNode}
          onNodeSelect={selectNode}
          controlsRef={controlsRef}
          autoRotate={autoRotate}
        />
      </AdaptiveCanvas>
      <div className="exchange-scene-tools">
        <span><Sparkles size={12}/> Drag to rotate · scroll or pinch to zoom</span>
        <div className="exchange-camera-actions">
          <button className="exchange-reset-button" type="button" onClick={() => setAutoRotate((value) => !value)} aria-label={autoRotate ? 'Pause automatic rotation' : 'Start automatic rotation'} aria-pressed={autoRotate} disabled={reducedMotion} title={reducedMotion ? 'Automatic rotation is disabled by your reduced motion preference' : undefined}>{autoRotate ? <Pause size={15}/> : <Play size={15}/>} <span>{autoRotate ? 'Pause rotation' : 'Auto rotate'}</span></button>
          <button className="exchange-reset-button" type="button" onClick={centerScene} aria-label="Center exchange scene" title="Center scene"><Target size={15}/> <span>Center scene</span></button>
          <button className="exchange-reset-button" type="button" onClick={resetView} aria-label="Reset exchange visualization view" title="Reset view"><RotateCcw size={15}/> <span>Reset view</span></button>
        </div>
      </div>
      <div className="exchange-scene-disclaimer"><ShieldCheck size={12}/> COMPLETED applies to information exchange only; it is not an approval or confirmation of blockchain execution.</div>
    </div>

    {!fullScreen && <><div className="exchange-information-grid">
      <div className="exchange-selected-node">
        <div className="exchange-card-heading"><span className="section-kicker">NODE INTELLIGENCE</span><div className="exchange-node-switcher">
          <button type="button" className={selectedNode === 'alpha' ? 'is-active' : ''} onClick={() => selectNode('alpha')}>Alpha</button>
          <button type="button" className={selectedNode === 'gateway' ? 'is-active' : ''} onClick={() => selectNode('gateway')}>Gateway</button>
          <button type="button" className={selectedNode === 'beta' ? 'is-active' : ''} onClick={() => selectNode('beta')}>Beta</button>
        </div></div>
        {selectedNode === 'gateway' ? <div className="exchange-profile-grid"><ProfileValue label="Role" value="Travel Rule gateway"/><ProfileValue label="Delivery adapter" value="In-process adapter"/><ProfileValue label="Blockchain action" value="None"/></div> : <>
          <h4>{selectedRequestNode?.name || (selectedNode === 'beta' ? 'Exchange Beta' : 'Exchange Alpha')}</h4>
          <div className="exchange-profile-grid">
            <ProfileValue label="Role" value={selectedNode === 'beta' ? 'Receiving VASP' : 'Sending VASP'}/>
            <ProfileValue label="VASP identifier" value={selectedRequestNode?.identifier}/>
            <ProfileValue label="Jurisdiction" value={selectedProfile?.jurisdiction}/>
            <ProfileValue label="Adapter" value={selectedProfile?.integration_status}/>
            <ProfileValue label="Connection" value={selectedProfile?.connection_status}/>
            <ProfileValue label={selectedNode === 'beta' ? 'Receipt / acknowledgment' : 'Current request'} value={selectedNode === 'beta' ? acknowledged ? 'Acknowledged' : 'Not acknowledged in history' : detail.transaction_reference}/>
          </div>
        </>}
      </div>
      <div className="exchange-transaction-telemetry">
        <div className="exchange-card-heading"><span className="section-kicker">REQUEST TELEMETRY</span><span className="exchange-telemetry-reference">{detail.transaction_reference || detail.request_id}</span></div>
        <div className="exchange-telemetry-grid">
          <ProfileValue label="Current status" value={detail.status?.replaceAll('_', ' ') || 'Not returned'}/>
          <ProfileValue label="Asset / amount / network" value={`${detail.asset || 'N/A'} · ${detail.amount ? amount(detail.amount, detail.asset) : 'N/A'} · ${detail.network || 'UNSPECIFIED'}`}/>
          <ProfileValue label="Created" value={dateTime(detail.created_at)}/>
          <ProfileValue label="Last status event" value={lastEvent?.at ? dateTime(lastEvent.at) : detail.updated_at ? dateTime(detail.updated_at) : 'Not returned'}/>
          <ProfileValue label="Originator field validation" value="Not separately returned by API"/>
          <ProfileValue label="Beneficiary field validation" value="Not separately returned by API"/>
          <ProfileValue label="Transmission" value={transmitted?.at ? `Recorded · ${dateTime(transmitted.at)}` : transmitted ? 'Recorded · timestamp unavailable' : 'No transmitted event returned'}/>
          <ProfileValue label="Acknowledgment" value={acknowledged?.at ? `Recorded · ${dateTime(acknowledged.at)}` : acknowledged ? 'Recorded · timestamp unavailable' : 'No acknowledgment event returned'}/>
        </div>
      </div>
    </div>

    <div className="exchange-timeline-wrap">
      <div className="exchange-card-heading"><span className="section-kicker">PERSISTED WORKFLOW TIMELINE</span><span className="chart-label">SERVER HISTORY ONLY</span></div>
      {timeline.length ? <ol className="exchange-timeline" aria-label="Persisted transaction status timeline">
        {timeline.map((event, index) => {
          const Icon = stateIcon(event.to)
          const current = event.current
          return <li className={`${current ? 'is-current' : 'is-complete'}${event.source === 'status-snapshot' ? ' is-snapshot' : ''} tone-${getExchangeStatusVisual(event.to).tone}`} key={event.key}>
            <span className="exchange-timeline-icon"><Icon size={13}/></span>
                <span className="exchange-timeline-copy"><strong>{event.to.replaceAll('_', ' ')}</strong><small>{event.source === 'status-snapshot' ? 'Current API status · event time not returned' : event.at ? dateTime(event.at) : 'Timestamp not returned'}</small>{event.note && <em>{event.note}</em>}</span>
            {index < timeline.length - 1 && <span className="exchange-timeline-link" aria-hidden="true"/>}
          </li>
        })}
      </ol> : <p className="exchange-timeline-empty">The request has a current status, but the API did not return persisted status-history events for the timeline.</p>}
    </div>
    <p className="exchange-explainability-note"><LockKeyhole size={12}/> The scene illustrates the selected request’s current API status. Identity data remains protected and is not loaded into this visualization.</p>
    </>}
  </section>
}

