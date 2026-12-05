import { useMemo, useRef } from 'react'
import { Html, Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import AdaptiveCanvas from '../cinematic/AdaptiveCanvas'
import GatewayVisualFallback from '../cinematic/GatewayVisualFallback'

function createStarPositions(count) {
  const positions = new Float32Array(count * 3)
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  for (let index = 0; index < count; index += 1) {
    const y = 1 - (index / Math.max(1, count - 1)) * 2
    const radius = Math.sqrt(1 - y * y)
    const angle = goldenAngle * index
    positions[index * 3] = Math.cos(angle) * radius * 8.5
    positions[index * 3 + 1] = y * 5.2
    positions[index * 3 + 2] = Math.sin(angle) * radius * 5.5 - 3
  }
  return positions
}

function Starfield({ compact }) {
  const positions = useMemo(() => createStarPositions(compact ? 100 : 210), [compact])
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]}/></bufferGeometry>
    <pointsMaterial color="#a4dced" size={compact ? 0.018 : 0.022} transparent opacity={0.56} sizeAttenuation depthWrite={false}/>
  </points>
}

function NetworkEndpoint({ position, color, letter, compact, motion }) {
  const root = useRef()
  const ring = useRef()
  useFrame(({ clock }, delta) => {
    if (!motion) return
    if (root.current) root.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.35 + (letter === 'B' ? 0.8 : 0)) * 0.025)
    if (ring.current) ring.current.rotation.z += delta * 0.14
  })
  const radius = compact ? 0.35 : 0.43
  return <group ref={root} position={position}>
    <mesh>
      <icosahedronGeometry args={[compact ? 0.24 : 0.29, 1]}/>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.45} metalness={0.72} roughness={0.22}/>
    </mesh>
    <mesh ref={ring} rotation={[0.6, 0.25, 0]}>
      <torusGeometry args={[radius, 0.012, 8, 64]}/>
      <meshBasicMaterial color={color} transparent opacity={0.76}/>
    </mesh>
    <mesh rotation={[1.1, 0.8, 0.2]}>
      <torusGeometry args={[radius * 1.2, 0.006, 6, 64]}/>
      <meshBasicMaterial color={color} transparent opacity={0.27}/>
    </mesh>
    <pointLight color={color} intensity={compact ? 0.7 : 1} distance={2.4}/>
    <Html position={[0, -0.72, 0]} center distanceFactor={9} transform sprite>
      <span className="landing-3d-label" aria-hidden="true">{letter === 'A' ? 'EXCHANGE ALPHA' : 'EXCHANGE BETA'}</span>
    </Html>
  </group>
}

function GatewayCore({ compact, motion }) {
  const outer = useRef()
  const inner = useRef()
  const core = useRef()
  useFrame(({ clock }, delta) => {
    if (!motion) return
    if (outer.current) outer.current.rotation.z += delta * 0.1
    if (inner.current) inner.current.rotation.y -= delta * 0.16
    if (core.current) core.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.65) * 0.04)
  })
  const radius = compact ? 0.72 : 0.88
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[radius * 0.76, radius * 0.76, 0.14, 10]}/>
      <meshStandardMaterial color="#10283d" metalness={0.9} roughness={0.22} emissive="#0c526d" emissiveIntensity={0.45}/>
    </mesh>
    <mesh ref={outer} rotation={[0.32, 0.2, 0]}>
      <torusGeometry args={[radius, compact ? 0.04 : 0.052, 12, 72]}/>
      <meshStandardMaterial color="#76e8f4" emissive="#27b6d0" emissiveIntensity={1.6} metalness={0.68} roughness={0.2}/>
    </mesh>
    <mesh ref={inner} rotation={[1.1, 0.45, 0.7]}>
      <torusGeometry args={[radius * 1.28, 0.013, 8, 84]}/>
      <meshBasicMaterial color="#a99aff" transparent opacity={0.65}/>
    </mesh>
    <mesh rotation={[0.7, 0.2, 1.2]}>
      <torusGeometry args={[radius * 1.55, 0.007, 8, 84]}/>
      <meshBasicMaterial color="#5bbfe1" transparent opacity={0.3}/>
    </mesh>
    <mesh ref={core}>
      <octahedronGeometry args={[compact ? 0.34 : 0.42, 1]}/>
      <meshStandardMaterial color="#c1faff" emissive="#52d9ed" emissiveIntensity={2.1} metalness={0.55} roughness={0.16}/>
    </mesh>
    <pointLight color="#56d8ec" intensity={1.8} distance={4.3}/>
    <Html position={[0, -1.34, 0]} center distanceFactor={9} transform sprite>
      <span className="landing-3d-label landing-3d-label-core" aria-hidden="true">NORTHSTAR GATEWAY</span>
    </Html>
  </group>
}

function InformationParticles({ count, motion }) {
  const instances = useRef()
  const object = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    if (!instances.current) return
    const time = motion ? clock.elapsedTime : 0
    for (let index = 0; index < count; index += 1) {
      const progress = motion ? (time * 0.12 + index / count) % 1 : (index + 0.5) / count
      const x = -3.22 + progress * 6.44
      const y = Math.sin(progress * Math.PI * 3 + index * 0.8) * 0.09
      object.position.set(x, y, 0.12 + Math.cos(progress * Math.PI * 2) * 0.06)
      object.scale.setScalar(index % 5 === 0 ? 0.95 : 0.62)
      object.updateMatrix()
      instances.current.setMatrixAt(index, object.matrix)
    }
    instances.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={instances} args={[null, null, count]}>
    <sphereGeometry args={[0.034, 7, 7]}/>
    <meshBasicMaterial color="#b5faff" transparent opacity={0.88}/>
  </instancedMesh>
}

function GatewayNetwork({ compact, motion, pointer }) {
  const root = useRef()
  useFrame((_, delta) => {
    if (!motion || !root.current) return
    const targetX = -pointer.current.y * 0.045
    const targetY = pointer.current.x * 0.09
    root.current.rotation.x += (targetX - root.current.rotation.x) * Math.min(1, delta * 1.8)
    root.current.rotation.y += (targetY - root.current.rotation.y) * Math.min(1, delta * 1.8)
    root.current.position.y = Math.sin(performance.now() * 0.00045) * 0.08
  })
  const alphaX = compact ? -3.05 : -3.55
  const betaX = -alphaX
  const trackLeft = [[alphaX + 0.3, 0, 0], [-1.18, 0, 0], [-0.78, 0, 0]]
  const trackRight = [[0.78, 0, 0], [1.18, 0, 0], [betaX - 0.3, 0, 0]]
  return <group ref={root}>
    <Starfield compact={compact}/>
    <ambientLight intensity={0.42}/>
    <directionalLight position={[0.5, 2.8, 5]} intensity={1.15} color="#b4eaf9"/>
    <gridHelper args={[16, 28, '#17415b', '#0d293e']} position={[0, -1.8, -0.8]}/>
    <Line points={trackLeft} color="#61d7e9" lineWidth={1.15} transparent opacity={0.6}/>
    <Line points={trackRight} color="#a99aff" lineWidth={1.15} transparent opacity={0.55}/>
    <NetworkEndpoint position={[alphaX, 0, 0]} color="#69dff0" letter="A" compact={compact} motion={motion}/>
    <NetworkEndpoint position={[betaX, 0, 0]} color="#ad9aff" letter="B" compact={compact} motion={motion}/>
    <GatewayCore compact={compact} motion={motion}/>
    <InformationParticles count={compact ? 16 : 26} motion={motion}/>
  </group>
}

export default function PublicGatewayScene({ compact = false, reducedMotion = false }) {
  const pointer = useRef({ x: 0, y: 0 })

  function updatePointer(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    pointer.current = {
      x: ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * 2 - 1,
      y: ((event.clientY - bounds.top) / Math.max(1, bounds.height)) * 2 - 1,
    }
  }

  return <div className="public-gateway-stage" onPointerMove={updatePointer} onPointerLeave={() => { pointer.current = { x: 0, y: 0 } }}>
    <AdaptiveCanvas
      className="public-gateway-canvas"
      canvasProps={{
        camera: { position: [0, 0, compact ? 9.4 : 9.1], fov: compact ? 49 : 45 },
        dpr: compact ? 1 : [1, 1.35],
        frameloop: reducedMotion ? 'demand' : 'always',
        gl: { antialias: !compact, alpha: true, powerPreference: 'low-power' },
        'aria-hidden': true,
      }}
      fallback={<GatewayVisualFallback compact decorative reducedMotion={reducedMotion}/>}
    >
      <GatewayNetwork compact={compact} motion={!reducedMotion} pointer={pointer}/>
    </AdaptiveCanvas>
  </div>
}
