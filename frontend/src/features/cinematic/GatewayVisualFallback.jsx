import { ArrowRightLeft, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useId } from 'react'
import './gatewayVisualFallback.css'

export default function GatewayVisualFallback({ decorative = false, compact = false, reducedMotion = false }) {
  const gradientId = `gateway-route-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return <div
    className={`gateway-visual-fallback${compact ? ' is-compact' : ''}${reducedMotion ? ' is-static' : ''}${decorative ? ' is-decorative' : ''}`}
    role={decorative ? undefined : 'img'}
    aria-label={decorative ? undefined : 'Illustrative information exchange path from Exchange Alpha through the Northstar gateway to Exchange Beta'}
    aria-hidden={decorative ? 'true' : undefined}
  >
    <div className="gateway-visual-grid" aria-hidden="true"/>
    <div className="gateway-visual-orbit orbit-a" aria-hidden="true"/>
    <div className="gateway-visual-orbit orbit-b" aria-hidden="true"/>
    <svg className="gateway-visual-route" viewBox="0 0 900 260" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1">
          <stop offset="0" stopColor="#55dff2" stopOpacity=".08"/>
          <stop offset=".48" stopColor="#7fefff" stopOpacity=".85"/>
          <stop offset="1" stopColor="#9b8cff" stopOpacity=".12"/>
        </linearGradient>
      </defs>
      <path className="gateway-route-track" d="M76 132 C220 42 301 213 450 130 S688 50 824 130"/>
      <path className="gateway-route-flow" d="M76 132 C220 42 301 213 450 130 S688 50 824 130" style={{ stroke: `url(#${gradientId})` }}/>
    </svg>
    <div className="gateway-visual-node node-alpha">
      <i aria-hidden="true"/><small>SENDING VASP</small><strong>EXCHANGE ALPHA</strong><span>Originator information</span>
    </div>
    <div className="gateway-visual-core">
      <span className="gateway-core-halo" aria-hidden="true"/>
      <span className="gateway-core-icon"><ShieldCheck size={compact ? 20 : 26}/></span>
      <small>NORTHSTAR</small><strong>TRAVEL RULE GATEWAY</strong>
      <span className="gateway-core-lock"><LockKeyhole size={11}/> PROTECTED DATA EXCHANGE</span>
    </div>
    <div className="gateway-visual-node node-beta">
      <i aria-hidden="true"/><small>RECEIVING VASP</small><strong>EXCHANGE BETA</strong><span>Beneficiary information</span>
    </div>
    {!compact && <>
      <span className="gateway-flow-indicator indicator-originator" aria-hidden="true">ORIGINATOR DATA</span>
      <span className="gateway-flow-indicator indicator-route" aria-hidden="true">ROUTE METADATA</span>
    </>}
    <div className="gateway-visual-packets" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    {!compact && <div className="gateway-visual-caption"><span><ArrowRightLeft size={12}/> INFORMATION EXCHANGE PATH</span><small>Illustrative network view · no funds or blockchain activity</small></div>}
  </div>
}
