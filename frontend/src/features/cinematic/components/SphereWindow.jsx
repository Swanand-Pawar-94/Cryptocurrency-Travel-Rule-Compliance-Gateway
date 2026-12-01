import { Html } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import { sphereWindowPosition, WINDOW_RADIUS } from '../sphereConfig'

const demoData = {
  analytics: { total_requests: 128, completed: 96, pending: 19, review_required: 8, rejected: 5, active_vasps: 2, total_vasps: 3 },
  vasps: [
    { identifier: 'EXCHANGE-ALPHA', name: 'Exchange Alpha', jurisdiction: 'US', status: 'ACTIVE' },
    { identifier: 'EXCHANGE-BETA', name: 'Exchange Beta', jurisdiction: 'GB', status: 'ACTIVE' },
    { identifier: 'EXCHANGE-GAMMA', name: 'Exchange Gamma', jurisdiction: 'SG', status: 'PENDING' },
  ],
  requests: [{ request_id: 'DEMO-TR-2026-0842', asset: 'BTC', amount: '0.042', status: 'ACKNOWLEDGED' }],
  audit: [
    { action: 'STATUS_UPDATED', resource_type: 'compliance_request', resource_id: 'DEMO-TR-2026-0842', at: null },
    { action: 'VASP_REGISTERED', resource_type: 'vasp', resource_id: 'EXCHANGE-GAMMA', at: null },
  ],
}

const count = (value) => Number.isFinite(Number(value)) ? new Intl.NumberFormat().format(Number(value)) : '—'
const shortRef = (value = '') => value.length > 20 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value || '—'
const dateLabel = (value) => value ? new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : 'Illustrative'
const statusLabel = (value = 'UNKNOWN') => value.replaceAll('_', ' ')

function sourceFor(id, snapshot) {
  if (id === 'ivms') return 'MODEL'
  if (id === 'security') return snapshot.user ? 'SESSION' : 'LOCAL'
  if (id === 'audit' && snapshot.user?.role !== 'ADMIN') return 'RESTRICTED'
  if (snapshot.loading) return 'SYNC'
  const key = id === 'network' || id === 'vasps' ? 'vasps'
    : id === 'transactions' ? 'requests'
      : id === 'analytics' ? 'analytics'
        : id === 'audit' ? 'audit' : null
  return key && snapshot[key] !== null ? 'API' : 'DEMO'
}

function PanelBody({ id, snapshot, source }) {
  if (source === 'SYNC') return <div className="sphere-window-empty"><span>SYNCING WORKSPACE DATA</span><p>Waiting for the gateway API response.</p></div>
  const analytics = snapshot.analytics || demoData.analytics
  const vasps = snapshot.vasps || demoData.vasps
  const requests = snapshot.requests || demoData.requests
  const audit = snapshot.audit || demoData.audit
  const active = vasps.filter((vasp) => vasp.status === 'ACTIVE')
  const inactive = vasps.length - active.length
  const latest = requests[0]
  const reviewCount = snapshot.analytics?.review_required ?? requests.filter((request) => request.status === 'REVIEW_REQUIRED').length

  if (source === 'RESTRICTED') return <div className="sphere-window-empty"><span>ADMINISTRATOR SESSION REQUIRED</span><p>Audit events are restricted by the gateway API.</p></div>

  switch (id) {
    case 'network':
      return <>
        <div className="sphere-window-stat"><strong>{count(active.length)}</strong><span>active participants</span></div>
        <div className="sphere-window-peer-list">
          {['EXCHANGE-ALPHA', 'EXCHANGE-BETA'].map((identifier) => {
            const peer = vasps.find((item) => item.identifier === identifier)
            return <div className="sphere-peer-row" key={identifier}><i className={peer?.status === 'ACTIVE' ? 'is-up' : ''}/><span>{peer?.name || identifier.replace('EXCHANGE-', 'Exchange ')}</span><b>{peer ? statusLabel(peer.status) : source === 'DEMO' ? 'DEMO' : 'NOT LISTED'}</b></div>
          })}
        </div>
        <div className="sphere-window-footnote">Health endpoint: {snapshot.healthStatus}</div>
      </>
    case 'vasps':
      return <>
        <div className="sphere-window-stat"><strong>{count(vasps.length)}</strong><span>directory entries</span></div>
        <div className="sphere-window-mini-metrics"><span><i className="cyan"/>{count(active.length)} active</span><span><i className="muted"/>{count(inactive)} other</span></div>
        <div className="sphere-window-list">
          {vasps.slice(0, 2).map((vasp) => <div key={vasp.identifier}><span>{vasp.name}</span><b>{statusLabel(vasp.status)}</b></div>)}
        </div>
      </>
    case 'transactions':
      return latest ? <>
        <div className="sphere-window-kv"><span>Latest request</span><strong>{shortRef(latest.request_id)}</strong></div>
        <div className="sphere-window-kv"><span>Asset reference</span><strong>{latest.amount} {latest.asset}</strong></div>
        <div className="sphere-window-status"><i/>{statusLabel(latest.status)}</div>
        <div className="sphere-window-footnote">Current request status is returned by the gateway API.</div>
      </> : <div className="sphere-window-empty"><span>NO EXCHANGE REQUESTS</span><p>No requests are visible in the current account scope.</p></div>
    case 'compliance':
      return <>
        <div className="sphere-window-stat amber"><strong>{count(reviewCount)}</strong><span>requests for review</span></div>
        <div className="sphere-window-review-track"><i style={{ width: `${Math.min(100, (Number(reviewCount) / Math.max(1, Number(analytics.total_requests))) * 100)}%` }}/></div>
        <div className="sphere-window-kv"><span>Review status</span><strong>{reviewCount ? 'QUEUE ACTIVE' : 'NO OPEN REVIEWS'}</strong></div>
        <div className="sphere-window-footnote">Identity details are not exposed in the overview response.</div>
      </>
    case 'ivms':
      return <>
        <div className="sphere-window-schema"><span>ORIGINATOR</span><i/><span>BENEFICIARY</span></div>
        <div className="sphere-window-kv"><span>Representation</span><strong>IVMS 101 style subset</strong></div>
        <div className="sphere-window-kv"><span>Personal fields</span><strong>Not shown in this view</strong></div>
        <div className="sphere-window-footnote">Model view · the API does not expose identity payloads here.</div>
      </>
    case 'security':
      return <>
        <div className="sphere-window-security-state"><i className={snapshot.user ? 'is-up' : ''}/><strong>{snapshot.user ? 'AUTHENTICATED SESSION' : 'GUEST SESSION'}</strong></div>
        <div className="sphere-window-kv"><span>Browser transport</span><strong>{window.location.protocol === 'https:' ? 'HTTPS' : 'LOCAL HTTP'}</strong></div>
        <div className="sphere-window-kv"><span>API reachability</span><strong>{snapshot.healthStatus}</strong></div>
        <div className="sphere-window-footnote">No cryptographic attestation is exposed by the overview API.</div>
      </>
    case 'audit':
      return audit.length ? <div className="sphere-window-audit-list">
        {audit.slice(0, 2).map((event, index) => <div key={`${event.action}-${event.resource_id}-${index}`}><i/><span><strong>{statusLabel(event.action)}</strong><small>{event.resource_type} · {dateLabel(event.at)}</small></span></div>)}
      </div> : <div className="sphere-window-empty"><span>NO RECENT EVENTS</span><p>No audit events are currently available.</p></div>
    case 'analytics': {
      const total = Number(analytics.total_requests) || 0
      const completed = Number(analytics.completed) || 0
      const completion = total ? Math.round(completed / total * 100) : 0
      return <>
        <div className="sphere-window-stat"><strong>{count(analytics.total_requests)}</strong><span>exchange requests</span></div>
        <div className="sphere-window-mini-metrics"><span><i className="green"/>{count(analytics.completed)} completed</span><span><i className="amber-dot"/>{count(analytics.pending)} pending</span><span><i className="muted"/>{count(analytics.rejected)} rejected</span></div>
        <div className="sphere-window-progress"><i style={{ width: `${completion}%` }}/></div>
        <div className="sphere-window-footnote">{completion}% completed · current account totals</div>
      </>
    }
    default:
      return null
  }
}

export default function SphereWindow({ definition, snapshot, selected, dimmed, sphereRef, onSelect }) {
  const Icon = definition.icon
  const source = sourceFor(definition.id, snapshot)
  const { position, orientation } = useMemo(() => {
    const normal = new THREE.Vector3(...sphereWindowPosition(definition, 1))
    return {
      position: sphereWindowPosition(definition, WINDOW_RADIUS - (dimmed ? 0.17 : 0)),
      orientation: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal),
    }
  }, [definition, dimmed])

  return <group position={position} quaternion={orientation} scale={selected ? 1.13 : dimmed ? 0.94 : 1}>
    <Html transform center distanceFactor={3.5} sprite={false} occlude={[sphereRef]} zIndexRange={selected ? [22, 2] : [18, 1]} className="sphere-html-anchor">
      <button
        type="button"
        className={`sphere-window${selected ? ' is-selected' : ''}${dimmed ? ' is-dimmed' : ''}`}
        aria-pressed={selected}
        aria-label={`Focus ${definition.title}`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => { event.stopPropagation(); onSelect(definition.id) }}
      >
        <span className="sphere-window-head"><span className="sphere-window-icon"><Icon size={15}/></span><span className="sphere-window-headcopy"><small>{definition.eyebrow}</small><strong>{definition.title}</strong></span><i className={`sphere-source-tag source-${source.toLowerCase()}`}>{source}</i></span>
        <div className="sphere-window-content"><PanelBody id={definition.id} snapshot={snapshot} source={source}/></div>
        <span className="sphere-window-action">{selected ? 'FOCUSED · ESC TO RESET' : 'SELECT WINDOW'} <span>↗</span></span>
      </button>
    </Html>
  </group>
}

