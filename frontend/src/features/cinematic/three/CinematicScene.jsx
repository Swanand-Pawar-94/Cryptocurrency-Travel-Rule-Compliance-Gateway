import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import AdaptiveCanvas from '../AdaptiveCanvas'
import GatewayVisualFallback from '../GatewayVisualFallback'

function createStars(count) {
  const values = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    values[i * 3] = (Math.random() - 0.5) * 22
    values[i * 3 + 1] = (Math.random() - 0.5) * 14
    values[i * 3 + 2] = -5 - Math.random() * 12
  }
  return values
}

function Atmosphere({ compact }) {
  const positions = useMemo(() => createStars(compact ? 150 : 430), [compact])
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]}/></bufferGeometry>
    <pointsMaterial color="#91dff6" size={compact ? 0.022 : 0.03} sizeAttenuation transparent opacity={0.62} depthWrite={false}/>
  </points>
}

function NetworkNode3D({ position, color, compact, onSelect }) {
  const ring = useRef()
  useFrame((_, delta) => { if (ring.current) ring.current.rotation.z += delta * 0.12 })
  return <group position={position} onClick={onSelect} onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
    <mesh><sphereGeometry args={[compact ? 0.115 : 0.145, 18, 18]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.4} roughness={0.24} metalness={0.4}/></mesh>
    <mesh ref={ring}><torusGeometry args={[compact ? 0.23 : 0.3, 0.008, 8, 56]}/><meshBasicMaterial color={color} transparent opacity={0.76}/></mesh>
    <pointLight color={color} intensity={compact ? 0.4 : 0.75} distance={1.9}/>
  </group>
}

function ComplianceGateway({ compact, progress }) {
  const rings = useRef([])
  useFrame((_, delta) => {
    const value = progress.current.value
    const motionScale = value > 0.38 && value < 0.56 ? 1.45 : 1
    rings.current.forEach((ring, index) => { if (ring) ring.rotation.z += delta * (index % 2 ? -0.075 : 0.11) * motionScale })
  })
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[compact ? 0.61 : 0.74, compact ? 0.61 : 0.74, 0.12, 8]}/>
      <meshStandardMaterial color="#112d46" metalness={0.9} roughness={0.28} emissive="#0f7596" emissiveIntensity={0.42}/>
    </mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[compact ? 0.63 : 0.76, 0.035, 10, 72]}/><meshStandardMaterial color="#4cdeed" emissive="#25d5ed" emissiveIntensity={1.8} metalness={0.7} roughness={0.2}/>
    </mesh>
    {[0, 1, 2].map((index) => <mesh key={index} ref={(node) => { rings.current[index] = node }} rotation={[0.58 + index * 0.45, 0.25 + index * 0.16, 0]}>
      <torusGeometry args={[0.95 + index * 0.16, compact ? 0.008 : 0.012, 8, 100]}/><meshBasicMaterial color={index === 1 ? '#af9aff' : '#55dded'} transparent opacity={0.48 - index * 0.07}/>
    </mesh>)}
    <mesh position={[0, 0, 0.13]}><circleGeometry args={[compact ? 0.44 : 0.54, 48]}/><meshBasicMaterial color="#0a1a2b" transparent opacity={0.92}/></mesh>
    <mesh position={[0, 0, 0.15]}><circleGeometry args={[compact ? 0.12 : 0.15, 6]}/><meshStandardMaterial color="#7deaff" emissive="#58d9ff" emissiveIntensity={1.8} metalness={0.35} roughness={0.25}/></mesh>
    <pointLight color="#20cde3" intensity={1.25} distance={3.3}/>
  </group>
}

function DataParticles({ count }) {
  const instanced = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    if (!instanced.current) return
    const time = clock.elapsedTime
    for (let i = 0; i < count; i += 1) {
      const progress = (time * 0.19 + i / count) % 1
      const x = -4.45 + progress * 8.9
      const y = Math.sin(progress * Math.PI * 4 + i) * 0.095
      const z = 0.18 + Math.cos(progress * Math.PI * 2) * 0.1
      dummy.position.set(x, y, z)
      dummy.scale.setScalar((i % 5 === 0 ? 0.75 : 0.42) + 0.08 * Math.sin(time * 2 + i))
      dummy.updateMatrix(); instanced.current.setMatrixAt(i, dummy.matrix)
    }
    instanced.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={instanced} args={[null, null, count]}>
    <sphereGeometry args={[0.035, 6, 6]}/><meshBasicMaterial color="#78edff" transparent opacity={0.86}/>
  </instancedMesh>
}

function SceneLighting({ progress }) {
  const directional = useRef()
  const ambience = useRef()
  const cyan = useMemo(() => new THREE.Color('#9be9ff'), [])
  const violet = useMemo(() => new THREE.Color('#c4aaff'), [])
  useFrame(() => {
    const value = progress.current.value
    const activate = THREE.MathUtils.smoothstep(value, 0.22, 0.5)
    const finish = THREE.MathUtils.smoothstep(value, 0.78, 1)
    if (directional.current) {
      directional.current.intensity = 0.55 + activate * 0.32 + finish * 0.14
      directional.current.color.copy(cyan).lerp(violet, Math.max(0, Math.sin(value * Math.PI * 1.25) * 0.3))
    }
    if (ambience.current) ambience.current.intensity = 0.24 + activate * 0.08
  })
  return <><ambientLight ref={ambience} intensity={0.3}/><directionalLight ref={directional} position={[1.5, 3.5, 5]} intensity={0.75} color="#9be9ff"/></>
}

function NetworkEnvironment({ compact, progress, onNodeSelect }) {
  const root = useRef()
  const gatewayPulse = useRef()
  const left = useRef()
  const right = useRef()
  useFrame(({ camera, clock }) => {
    const p = progress.current.value
    if (root.current) {
      root.current.position.y = Math.sin(p * Math.PI * 2) * 0.13
      root.current.rotation.y = Math.sin(p * Math.PI) * 0.045
    }
    camera.position.x = Math.sin(p * Math.PI * 1.5) * 0.18
    camera.position.y = Math.sin(p * Math.PI * 2) * 0.16
    camera.lookAt(0, 0, 0)
    const converge = THREE.MathUtils.smoothstep(p, 0.25, 0.46)
    if (left.current) left.current.position.x = THREE.MathUtils.lerp(compact ? -2.8 : -4.0, compact ? -1.95 : -3.35, converge)
    if (right.current) right.current.position.x = THREE.MathUtils.lerp(compact ? 2.8 : 4.0, compact ? 1.95 : 3.35, converge)
    if (gatewayPulse.current) gatewayPulse.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.7) * 0.025)
  })
  const alpha = compact ? -2.8 : -4.0
  const beta = -alpha
  const route = [[alpha + (compact ? 0.27 : 0.32), 0, 0], [-1.13, 0, 0], [-0.78, 0, 0]]
  const routeRight = [[0.78, 0, 0], [1.13, 0, 0], [beta - (compact ? 0.27 : 0.32), 0, 0]]
  return <group ref={root}>
    <Atmosphere compact={compact}/>
    <gridHelper args={[20, 34, '#1a4967', '#102b42']} position={[0, -2.25, -0.2]} rotation={[0, 0, 0]}/>
    <group ref={left}><NetworkNode3D position={[0, 0, 0]} color="#70baff" compact={compact} onSelect={() => onNodeSelect?.('Exchange Alpha')}/></group>
    <group ref={right}><NetworkNode3D position={[0, 0.03, 0]} color="#b59aff" compact={compact} onSelect={() => onNodeSelect?.('Exchange Beta')}/></group>
    <group ref={gatewayPulse}><ComplianceGateway compact={compact} progress={progress}/></group>
    <Line points={route} color="#65cbed" lineWidth={1.05} transparent opacity={0.48}/>
    <Line points={routeRight} color="#ad93ef" lineWidth={1.05} transparent opacity={0.48}/>
    <DataParticles count={compact ? 16 : 34}/>
  </group>
}

export function StaticGatewayArt({ reducedMotion = false }) {
  return <GatewayVisualFallback decorative reducedMotion={reducedMotion}/>
}

export default function CinematicScene({ progress, compact = false, reducedMotion = false }) {
  return <div className="cin-scene" aria-hidden="true">
    <AdaptiveCanvas className="cin-scene-canvas" canvasProps={{ camera: { position: [0, 0, compact ? 10.2 : 9.7], fov: compact ? 50 : 46 }, dpr: compact ? 1 : [1, 1.4], gl: { antialias: !compact, alpha: true, powerPreference: 'high-performance' } }} fallback={<StaticGatewayArt reducedMotion={reducedMotion}/> }>
      <SceneLighting progress={progress}/><fog attach="fog" args={['#050b15', 9, 24]}/>
      <NetworkEnvironment compact={compact} progress={progress} onNodeSelect={(name) => { window.dispatchEvent(new CustomEvent('cinematic:network-node', { detail: name })) }}/>
    </AdaptiveCanvas>
    <div className="cin-scene-vignette"/>
  </div>
}
