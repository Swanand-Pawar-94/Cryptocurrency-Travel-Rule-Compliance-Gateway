import { Html } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import { sphereWindowPosition, WINDOW_RADIUS } from '../sphereConfig'
import { apiVaspRows, spherePanelSource } from '../spherePanelData.js'

const count = (value) => value !== null && value !== undefined && Number.isFinite(Number(value)) ? new Intl.NumberFormat().format(Number(value)) : 'N/A'
const shortRef = (value = '') => value.length > 20 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value || '—'
const dateLabel = (value) => value ? new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : 'Time not returned'
const statusLabel = (value = 'UNKNOWN') => value.replaceAll('_', ' ')

function PanelBody({ id, snapshot, source }) {
  if (source === 'SYNC') return <div className="sphere-window-empty"><span>SYNCING WORKSPACE DATA</span><p>Waiting for the gateway API response.</p></div>
  if (source === 'UNAVAILABLE') return <div className="sphere-window-empty"><span>API DATA UNAVAILABLE</span><p>This panel has no response data. Retry after the gateway is reachable.</p></div>
  const analytics = snapshot.analytics || {}
  const vasps = apiVaspRows(snapshot) || []
  const requests = Array.isArray(snapshot.requests) ? snapshot.requests : []
  const audit = Array.isArray(snapshot.audit) ? snapshot.audit : []
  const active = vasps.filter((vasp) => vasp.status === 'ACTIVE')
  const inactive = vasps.length - active.length
  const latest = requests[0]
  const reviewCount = snapshot.analytics?.review_required ?? requests.filter((request) => request.status === 'REVIEW_REQUIRED').length

  if (source === 'RESTRICTED') return <div className="sphere-window-empty"><span>ADMINISTRATOR SESSION REQUIRED</span><p>Audit events are restricted by the gateway API.</p></div>

  switch (id) {
    case 'network':
      return <>
        <div className="sphere-window-stat"><strong>{count(active.length)}</strong><span>active participants</span></div>
        {active.length ? <div className="sphere-window-peer-list">{active.slice(0, 3).map((peer) => <div className="sphere-peer-row" key={peer.identifier}><i className="is-up"/><span>{peer.name || peer.identifier}</span><b>{statusLabel(peer.status)}</b></div>)}</div> : <div className="sphere-window-empty"><span>NO ACTIVE PARTICIPANTS</span><p>The API directory returned no active VASPs.</p></div>}
        <div className="sphere-window-footnote">Health endpoint: {snapshot.healthStatus}</div>
      </>
    case 'vasps':
      return <>
        <div className="sphere-window-stat"><strong>{count(vasps.length)}</strong><span>directory entries</span></div>
        <div className="sphere-window-mini-metrics"><span><i className="cyan"/>{count(active.length)} active</span><span><i className="muted"/>{count(inactive)} other</span></div>
        {vasps.length ? <div className="sphere-window-list">{vasps.slice(0, 2).map((vasp) => <div key={vasp.identifier}><span>{vasp.name || vasp.identifier}</span><b>{statusLabel(vasp.status)}</b></div>)}</div> : <div className="sphere-window-empty"><span>DIRECTORY EMPTY</span><p>No VASP records were returned by the API.</p></div>}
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
  const source = spherePanelSource(definition.id, snapshot)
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

