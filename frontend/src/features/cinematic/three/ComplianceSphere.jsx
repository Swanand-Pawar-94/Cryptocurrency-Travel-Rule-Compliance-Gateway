import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import SphereWindow from '../components/SphereWindow'
import AdaptiveCanvas from '../AdaptiveCanvas'
import GatewayVisualFallback from '../GatewayVisualFallback'
import { SPHERE_RADIUS, SPHERE_ROTATION_ORDER, WINDOW_RADIUS, sphereWindows } from '../sphereConfig'

const tau = Math.PI * 2
const toRadians = (degrees) => degrees * Math.PI / 180
const surfacePosition = (latitude, longitude, radius) => {
  const lat = toRadians(latitude)
  const lon = toRadians(longitude)
  return [Math.sin(lon) * Math.cos(lat) * radius, Math.sin(lat) * radius, Math.cos(lon) * Math.cos(lat) * radius]
}

function makeSphereLines() {
  const lines = []
  const segments = 100
  for (const latitude of [-66, -42, -20, 0, 20, 42, 66]) {
    const points = []
    for (let index = 0; index <= segments; index += 1) {
      const longitude = index / segments * 360
      points.push(surfacePosition(latitude, longitude, SPHERE_RADIUS + 0.008))
    }
    lines.push({ id: `latitude-${latitude}`, points, color: latitude === 0 ? '#39d9f5' : '#247bad', opacity: latitude === 0 ? 0.38 : 0.2 })
  }
  for (let index = 0; index < 16; index += 1) {
    const points = []
    const longitude = index / 16 * 360
    for (let segment = 0; segment <= segments; segment += 1) {
      points.push(surfacePosition(-90 + segment / segments * 180, longitude, SPHERE_RADIUS + 0.012))
    }
    lines.push({ id: `meridian-${index}`, points, color: index % 4 === 0 ? '#51e8f4' : '#2b85b4', opacity: index % 4 === 0 ? 0.32 : 0.16 })
  }
  return lines
}

function SphereSurface({ sphereRef }) {
  const lines = useMemo(makeSphereLines, [])
  return <group>
    <mesh ref={sphereRef}>
      <sphereGeometry args={[SPHERE_RADIUS, 64, 48]}/>
      <meshPhysicalMaterial color="#071a2b" metalness={0.58} roughness={0.29} clearcoat={0.88} clearcoatRoughness={0.22} transparent opacity={0.56} emissive="#061b2a" emissiveIntensity={0.28} side={THREE.FrontSide}/>
    </mesh>
    <mesh>
      <sphereGeometry args={[SPHERE_RADIUS - 0.075, 48, 36]}/>
      <meshBasicMaterial color="#061321" transparent opacity={0.14} side={THREE.BackSide} depthWrite={false}/>
    </mesh>
    {lines.map((line) => <Line key={line.id} points={line.points} color={line.color} lineWidth={line.id === 'latitude-0' ? 1.1 : 0.62} transparent opacity={line.opacity}/>) }
  </group>
}

export function NetworkNode({ position, color = '#6fe9ff', size = 0.045, pulse = 0, motion = true }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current || !motion) return
    const scale = 1 + (Math.sin(clock.elapsedTime * 1.6 + pulse) + 1) * 0.12
    ref.current.scale.setScalar(scale)
  })
  return <mesh ref={ref} position={position}>
    <sphereGeometry args={[size, 10, 10]}/>
    <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.65} roughness={0.24} metalness={0.28}/>
  </mesh>
}

function SphereNetworkNodes({ motion }) {
  const nodes = useMemo(() => Array.from({ length: 38 }, (_, index) => {
    const y = 1 - (index / 37) * 2
    const radiusAtY = Math.sqrt(1 - y * y)
    const angle = Math.PI * (3 - Math.sqrt(5)) * index
    return {
      position: [Math.cos(angle) * radiusAtY * (SPHERE_RADIUS + 0.025), y * (SPHERE_RADIUS + 0.025), Math.sin(angle) * radiusAtY * (SPHERE_RADIUS + 0.025)],
      color: index % 7 === 0 ? '#a395ff' : index % 3 === 0 ? '#38baff' : '#74efff',
      pulse: index * 0.37,
    }
  }), [])
  return <group>{nodes.map((node, index) => <NetworkNode key={index} {...node} motion={motion}/>)}</group>
}

export function DataParticle({ count = 40, motion = true }) {
  const instances = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const particles = useMemo(() => Array.from({ length: count }, (_, index) => ({
    phase: index / count * tau,
    latitude: Math.sin(index * 2.399) * 0.76,
    direction: index % 2 ? -1 : 1,
    scale: index % 6 === 0 ? 0.052 : 0.028,
  })), [count])

  useFrame(({ clock }) => {
    if (!instances.current || !motion) return
    const time = clock.elapsedTime * 0.13
    particles.forEach((particle, index) => {
      const longitude = particle.phase + time * particle.direction
      const position = surfacePosition(particle.latitude * 180 / Math.PI, longitude * 180 / Math.PI, SPHERE_RADIUS + 0.07)
      dummy.position.set(...position)
      dummy.scale.setScalar(particle.scale * (0.82 + 0.18 * Math.sin(clock.elapsedTime * 2 + index)))
      dummy.updateMatrix()
      instances.current.setMatrixAt(index, dummy.matrix)
    })
    instances.current.instanceMatrix.needsUpdate = true
  })

  return <instancedMesh ref={instances} args={[undefined, undefined, count]}>
    <sphereGeometry args={[1, 7, 7]}/>
    <meshBasicMaterial color="#a2f8ff" transparent opacity={0.9} depthWrite={false}/>
  </instancedMesh>
}

export function OrbitalRing({ radius, rotation, color, speed = 0.08, opacity = 0.48, motion = true }) {
  const group = useRef()
  useFrame((_, delta) => { if (group.current && motion) group.current.rotation.y += delta * speed })
  return <group ref={group} rotation={rotation}>
    <mesh>
      <torusGeometry args={[radius, 0.012, 8, 180]}/>
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false}/>
    </mesh>
    <mesh position={[radius, 0, 0]}>
      <sphereGeometry args={[0.055, 12, 12]}/>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} roughness={0.2}/>
    </mesh>
  </group>
}

export function ComplianceCore({ activeWindow, motion = true }) {
  const core = useRef()
  const ringA = useRef()
  const ringB = useRef()
  const ringC = useRef()
  const color = activeWindow === 'security' ? '#8c9cff' : activeWindow === 'compliance' ? '#90f6ce' : activeWindow === 'analytics' ? '#a8a0ff' : '#59e6ff'

  useFrame(({ clock }, delta) => {
    if (!motion) return
    if (core.current) {
      core.current.rotation.y += delta * 0.2
      core.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.7) * 0.035)
    }
    if (ringA.current) ringA.current.rotation.z += delta * 0.34
    if (ringB.current) ringB.current.rotation.x -= delta * 0.26
    if (ringC.current) ringC.current.rotation.y += delta * 0.18
  })

  return <group>
    <pointLight color={color} intensity={1.15} distance={5.2}/>
    <mesh ref={core}>
      <icosahedronGeometry args={[0.39, 2]}/>
      <meshPhysicalMaterial color="#0b3044" emissive={color} emissiveIntensity={1.28} metalness={0.58} roughness={0.18} clearcoat={1}/>
    </mesh>
    <mesh>
      <sphereGeometry args={[0.18, 24, 24]}/>
      <meshBasicMaterial color="#d3ffff" toneMapped={false}/>
    </mesh>
    <mesh ref={ringA} rotation={[0.3, 0.4, 0.2]}>
      <torusGeometry args={[0.62, 0.018, 10, 100]}/>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} metalness={0.65} roughness={0.24}/>
    </mesh>
    <mesh ref={ringB} rotation={[0.9, 0.15, 0.4]}>
      <torusGeometry args={[0.8, 0.009, 8, 100]}/>
      <meshBasicMaterial color="#79caff" transparent opacity={0.68} depthWrite={false}/>
    </mesh>
    <mesh ref={ringC} rotation={[0.2, 0.8, 0.95]}>
      <torusGeometry args={[0.49, 0.008, 8, 100]}/>
      <meshBasicMaterial color="#c0a0ff" transparent opacity={0.7} depthWrite={false}/>
    </mesh>
    <mesh>
      <icosahedronGeometry args={[0.72, 1]}/>
      <meshBasicMaterial color={color} wireframe transparent opacity={0.22}/>
    </mesh>
  </group>
}

function StreamLink({ definition, active, motion }) {
  const particle = useRef()
  const curve = useMemo(() => {
    const end = new THREE.Vector3(...surfacePosition(definition.latitude, definition.longitude, WINDOW_RADIUS - 0.1))
    const mid = end.clone().multiplyScalar(0.58)
    mid.z += 0.34
    return new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), mid, end])
  }, [definition])
  useFrame(({ clock }) => {
    if (!particle.current || !motion) return
    const progress = (clock.elapsedTime * 0.11 + (Math.abs(definition.latitude) + Math.abs(definition.longitude)) / 520) % 1
    particle.current.position.copy(curve.getPointAt(progress))
  })
  return <group>
    <Line points={curve.getPoints(24)} color={active ? '#a0fbff' : '#318db3'} lineWidth={active ? 1.25 : 0.65} transparent opacity={active ? 0.72 : 0.18}/>
    {motion && <mesh ref={particle}>
      <sphereGeometry args={[active ? 0.045 : 0.026, 8, 8]}/>
      <meshBasicMaterial color={active ? '#d7ffff' : '#69cdf2'} toneMapped={false}/>
    </mesh>}
  </group>
}

function SphereAssembly({ snapshot, selectedWindow, sphereRotation, inertia, isDragging, onSelectWindow, motion }) {
  const root = useRef()
  const sphereRef = useRef()
  useFrame((_, delta) => {
    if (!root.current) return
    if (root.current.rotation.order !== SPHERE_ROTATION_ORDER) root.current.rotation.order = SPHERE_ROTATION_ORDER
    if (!isDragging) {
      sphereRotation.current.x = THREE.MathUtils.clamp(sphereRotation.current.x + inertia.current.x * delta, -1.42, 1.42)
      sphereRotation.current.y += inertia.current.y * delta
      const decay = Math.exp(-4.2 * delta)
      inertia.current.x *= decay
      inertia.current.y *= decay
      if (Math.abs(inertia.current.x) < 0.002) inertia.current.x = 0
      if (Math.abs(inertia.current.y) < 0.002) inertia.current.y = 0
    }
    const blend = 1 - Math.exp(-4.8 * delta)
    root.current.rotation.x += (sphereRotation.current.x - root.current.rotation.x) * blend
    root.current.rotation.y += (sphereRotation.current.y - root.current.rotation.y) * blend
  })

  return <group ref={root}>
    <SphereSurface sphereRef={sphereRef}/>
    <SphereNetworkNodes motion={motion}/>
    <DataParticle count={54} motion={motion}/>
    <OrbitalRing radius={3.62} rotation={[0.84, 0.25, -0.28]} color="#43d7f1" speed={0.055} opacity={0.34} motion={motion}/>
    <OrbitalRing radius={3.82} rotation={[1.16, -0.62, 0.16]} color="#9c8dff" speed={-0.045} opacity={0.25} motion={motion}/>
    {sphereWindows.map((definition) => <StreamLink key={definition.id} definition={definition} active={selectedWindow === definition.id} motion={motion}/>) }
    <ComplianceCore activeWindow={selectedWindow} motion={motion}/>
    {sphereWindows.map((definition) => <SphereWindow key={definition.id} definition={definition} snapshot={snapshot} selected={selectedWindow === definition.id} dimmed={Boolean(selectedWindow && selectedWindow !== definition.id)} sphereRef={sphereRef} onSelect={onSelectWindow}/>) }
  </group>
}

function SceneLighting() {
  const keyLight = useRef()
  useFrame(({ clock }) => {
    if (keyLight.current) keyLight.current.intensity = 1.05 + Math.sin(clock.elapsedTime * 0.4) * 0.12
  })
  return <>
    <ambientLight intensity={0.68}/>
    <directionalLight ref={keyLight} position={[4, 5, 8]} intensity={1.05} color="#bdeeff"/>
    <pointLight position={[-5, -2, -3]} color="#215dff" intensity={1.1} distance={12}/>
  </>
}

export default function ComplianceSphere({ snapshot, selectedWindow, sphereRotation, inertia, isDragging, compact, motion = true, onSelectWindow }) {
  return <AdaptiveCanvas
    className="sphere-canvas"
    canvasProps={{ camera: { position: [0, 0, compact ? 14.8 : 14.2], fov: compact ? 44 : 36, near: 0.1, far: 50 }, dpr: compact ? [1, 1.2] : [1, 1.55], gl: { antialias: !compact, alpha: true, powerPreference: 'high-performance' } }}
    fallback={({ status, retry }) => <div className="sphere-webgl-fallback">
      <GatewayVisualFallback compact={compact} reducedMotion={!motion}/>
      <span className="sphere-fallback-caption" role="status" aria-live="polite">{status === 'context-lost' ? '3D context lost · view remains available' : '3D unavailable · lightweight gateway view active'}</span>
      <button type="button" onClick={retry}>Try 3D again</button>
    </div>}
    onCreated={({ gl }) => gl.setClearColor(new THREE.Color('#03080f'), 0)}
  >
    <SceneLighting/>
    <fog attach="fog" args={['#03080f', 15, 27]}/>
    <SphereAssembly snapshot={snapshot} selectedWindow={selectedWindow} sphereRotation={sphereRotation} inertia={inertia} isDragging={isDragging} onSelectWindow={onSelectWindow} motion={motion}/>
  </AdaptiveCanvas>
}

