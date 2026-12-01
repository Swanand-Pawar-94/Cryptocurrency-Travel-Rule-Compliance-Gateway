import { useEffect, useId, useRef, useState } from 'react'
import { RotateCcw, Sparkles } from 'lucide-react'
import './exchangeVisualization.css'

const FIELD_PATHS = [
  'M 90 142 C 214 12, 344 28, 450 142 S 678 272, 810 142',
  'M 90 142 C 218 268, 341 254, 450 142 S 684 18, 810 142',
  'M 90 142 C 232 70, 317 82, 450 142 S 681 212, 810 142',
  'M 90 142 C 227 215, 328 194, 450 142 S 684 64, 810 142',
  'M 90 142 C 243 -4, 362 58, 450 142 S 660 288, 810 142',
  'M 90 142 C 233 291, 357 218, 450 142 S 683 -8, 810 142',
  'M 90 142 C 260 108, 337 2, 450 142 S 655 263, 810 142',
  'M 90 142 C 246 178, 348 280, 450 142 S 656 22, 810 142',
]

function selectWithKeyboard(event, select) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    select()
  }
}

export default function WebGLFallbackVisualization({
  config,
  reducedMotion = false,
  senderName,
  receiverName,
  onNodeSelect,
  resetKey = 0,
  autoRotate = false,
  retry,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const pointer = useRef(null)
  const [view, setView] = useState({ yaw: -5, pitch: 4, zoom: 1 })

  useEffect(() => setView({ yaw: -5, pitch: 4, zoom: 1 }), [resetKey])

  useEffect(() => {
    if (!autoRotate || reducedMotion) return undefined
    let frame = 0
    let previous = 0
    const rotate = (time) => {
      if (time - previous > 40) {
        setView((current) => ({ ...current, yaw: current.yaw + 0.18 }))
        previous = time
      }
      frame = window.requestAnimationFrame(rotate)
    }
    frame = window.requestAnimationFrame(rotate)
    return () => window.cancelAnimationFrame(frame)
  }, [autoRotate, reducedMotion])

  function onPointerDown(event) {
    if (event.target.closest('[data-exchange-node]')) return
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: view.yaw, pitch: view.pitch }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event) {
    if (!pointer.current || pointer.current.id !== event.pointerId) return
    const deltaX = event.clientX - pointer.current.x
    const deltaY = event.clientY - pointer.current.y
    setView((current) => ({
      ...current,
      yaw: Math.max(-35, Math.min(35, pointer.current.yaw + deltaX * 0.18)),
      pitch: Math.max(-20, Math.min(20, pointer.current.pitch - deltaY * 0.14)),
    }))
  }

  function onPointerUp(event) {
    if (pointer.current?.id !== event.pointerId) return
    pointer.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function onWheel(event) {
    event.preventDefault()
    const delta = event.deltaY > 0 ? -0.055 : 0.055
    setView((current) => ({ ...current, zoom: Math.max(0.82, Math.min(1.2, current.zoom + delta)) }))
  }

  const transform = `perspective(900px) rotateX(${view.pitch}deg) rotateY(${view.yaw}deg) scale(${view.zoom})`
  const motionDirection = config?.direction === -1 ? 'reverse' : 'normal'
  const moving = Boolean(config?.particleMotion) && !reducedMotion

  return <div
    className={`exchange-fallback${reducedMotion ? ' is-static' : ''}`}
    role="group"
    aria-label="Interactive two-dimensional exchange route fallback"
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerUp}
    onWheel={onWheel}
    onDoubleClick={() => setView({ yaw: -5, pitch: 4, zoom: 1 })}
  >
    <div className="exchange-fallback-grid" aria-hidden="true"/>
    <div className="exchange-fallback-world" style={{ transform }}>
      <svg className={`exchange-fallback-svg tone-${config?.tone || 'muted'}`} viewBox="0 0 900 285" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <radialGradient id={`exchange-alpha-${uid}`}><stop stopColor="#c9fbff"/><stop offset=".36" stopColor="#58dff1"/><stop offset="1" stopColor="#1875a6" stopOpacity=".15"/></radialGradient>
          <radialGradient id={`exchange-beta-${uid}`}><stop stopColor="#eee5ff"/><stop offset=".38" stopColor="#9f91ff"/><stop offset="1" stopColor="#5964b9" stopOpacity=".12"/></radialGradient>
          <filter id={`exchange-glow-${uid}`} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <mask id={`exchange-gap-${uid}`}><rect width="900" height="285" fill="white"/><rect x="441" y="103" width="18" height="78" rx="8" fill="black"/></mask>
        </defs>
        {FIELD_PATHS.map((path, index) => <path
          key={path}
          id={`exchange-path-${uid}-${index}`}
          d={path}
          className={`exchange-fallback-field field-${index}`}
          mask={config?.breakLines ? `url(#exchange-gap-${uid})` : undefined}
          style={{ opacity: config?.lineOpacity ?? 0.28 }}
        />)}
        <ellipse className="exchange-fallback-orbit orbit-one" cx="450" cy="142" rx="337" ry="82"/>
        <ellipse className="exchange-fallback-orbit orbit-two" cx="450" cy="142" rx="276" ry="119"/>
        <g className="exchange-fallback-gateway" role="button" tabIndex="0" data-exchange-node="gateway" aria-label="View Northstar Gateway details" onClick={() => onNodeSelect?.('gateway')} onKeyDown={(event) => selectWithKeyboard(event, () => onNodeSelect?.('gateway'))}>
          <circle cx="450" cy="142" r="29"/><circle cx="450" cy="142" r="15"/><text x="450" y="207" textAnchor="middle">NORTHSTAR GATEWAY</text>
        </g>
        <g className="exchange-fallback-node alpha" role="button" tabIndex="0" data-exchange-node="alpha" aria-label={`View sending VASP ${senderName || 'details'}`} onClick={() => onNodeSelect?.('alpha')} onKeyDown={(event) => selectWithKeyboard(event, () => onNodeSelect?.('alpha'))}>
          <circle className="node-halo" cx="112" cy="142" r="51"/><circle className="node-core" cx="112" cy="142" r="35" fill={`url(#exchange-alpha-${uid})`}/><ellipse className="node-ring" cx="112" cy="142" rx="54" ry="18"/><text x="112" y="210" textAnchor="middle">SENDING VASP</text><text className="node-name" x="112" y="229" textAnchor="middle">{senderName || 'EXCHANGE ALPHA'}</text>
        </g>
        <g className="exchange-fallback-node beta" role="button" tabIndex="0" data-exchange-node="beta" aria-label={`View receiving VASP ${receiverName || 'details'}`} onClick={() => onNodeSelect?.('beta')} onKeyDown={(event) => selectWithKeyboard(event, () => onNodeSelect?.('beta'))}>
          <circle className="node-halo" cx="788" cy="142" r="51"/><circle className="node-core" cx="788" cy="142" r="35" fill={`url(#exchange-beta-${uid})`}/><ellipse className="node-ring" cx="788" cy="142" rx="54" ry="18"/><text x="788" y="210" textAnchor="middle">RECEIVING VASP</text><text className="node-name" x="788" y="229" textAnchor="middle">{receiverName || 'EXCHANGE BETA'}</text>
        </g>
        {FIELD_PATHS.slice(0, 8).map((path, index) => {
          const staticX = config?.particleMode === 'gateway' ? 435 + index * 4 : config?.particleMode === 'origin' ? 126 + index * 7 : config?.particleMode === 'paused' ? 275 + index * 45 : index % 2 ? 350 : 550
          const staticY = config?.particleMode === 'gateway' ? 140 + (index % 2 ? 5 : -5) : 142
          return <circle key={`particle-${index}`} className={`exchange-fallback-particle particle-${index}`} cx={moving ? 0 : staticX} cy={moving ? 0 : staticY} r={index % 3 === 0 ? 3.2 : 2.2}>
          {moving && <animateMotion dur={`${Math.min(24, Math.max(3.5, 1.2 / Math.max(config?.speed || 0.1, 0.05)))}s`} repeatCount="indefinite" keyPoints={motionDirection === 'reverse' ? '1;0' : '0;1'} keyTimes="0;1" calcMode="linear"><mpath href={`#exchange-path-${uid}-${index}`}/></animateMotion>}
          {!reducedMotion && <animate attributeName="opacity" values=".55;1;.55" dur="2.8s" repeatCount="indefinite"/>}
        </circle>
        })}
      </svg>
    </div>
    <div className="exchange-fallback-caption"><Sparkles size={13}/><span>Interactive holographic route view</span></div>
    <div className="exchange-fallback-mobile-labels">
      <button type="button" data-exchange-node="alpha" onClick={() => onNodeSelect?.('alpha')}><span>SENDING VASP</span><strong>{senderName || 'EXCHANGE ALPHA'}</strong></button>
      <button type="button" data-exchange-node="beta" onClick={() => onNodeSelect?.('beta')}><span>RECEIVING VASP</span><strong>{receiverName || 'EXCHANGE BETA'}</strong></button>
    </div>
    {retry && <button className="exchange-fallback-retry" type="button" onClick={retry}><RotateCcw size={12}/> Retry 3D rendering</button>}
  </div>
}

