import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Activity, ArrowRight, BadgeCheck, Building2, Clock3, Inbox, Network, Plus, ShieldAlert, XCircle } from 'lucide-react'
import { endpoints } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { Card, EmptyState, ErrorPanel, Loading, MetricCard, PageHeading, StatusBadge } from '../../components/ui'
import StatusDonut from '../../components/charts/StatusDonut'
import ActivityTimeline from '../../components/charts/ActivityTimeline'
import { dateTime, shortId, titleCase } from '../../utils/format'
import { useAuth } from '../../context/AuthContext'
import LiveTransactionDemo from '../cinematic/components/LiveTransactionDemo'

const severityColors = { LOW: '#68d6a4', MEDIUM: '#67cad3', HIGH: '#e8bd69', CRITICAL: '#f38b91' }
const periods = [['24h', '24 hours'], ['7d', '7 days'], ['30d', '30 days'], ['all', 'All time']]

function SeveritySummary({ stats }) {
  if (!stats) return <div className="chart-empty">Finding severity totals are not returned by the current API.</div>
  const total = Object.values(stats).reduce((sum, value) => sum + Number(value || 0), 0)
  return <div className="severity-summary">
    {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((severity) => <Link key={severity} to={`/risk?severity=${severity}`} className="severity-summary-row">
      <span className="legend-swatch" style={{ background: severityColors[severity] }}/><span>{severity.toLowerCase()} findings</span><strong>{stats[severity] ?? 0}</strong>
    </Link>)}
    {total === 0 && <p className="settings-help">No persisted findings are visible for this workspace.</p>}
    <div className="severity-summary-total"><span>Stored findings</span><strong>{total}</strong></div>
  </div>
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [period, setPeriod] = useState('7d')
  const { data, loading, error, reload } = useLoad(async () => (await endpoints.analytics({ period })).data, [period])

  return <div className="page-wrap">
    <PageHeading eyebrow="MONITORING / LIVE OVERVIEW" title="Compliance operations" description="Live information-exchange workflow totals, persisted event history, and local rule findings."
      action={<button className="btn btn-primary" onClick={() => navigate('/transactions/new')}><Plus size={17}/> New exchange</button>}/>
    {loading ? <Loading/> : error ? <ErrorPanel message={error} onRetry={reload}/> : <>
      <div className="metric-grid dashboard-metrics">
        <MetricCard label="Total exchanges" value={data.total_requests} note="Requests visible to your VASP" icon={Activity} to="/transactions"/>
        <MetricCard label="Completed" value={data.completed} note="Information workflow completed" icon={BadgeCheck} tone="green" to="/transactions?status=COMPLETED"/>
        <MetricCard label="In progress" value={data.pending} note="Current non-terminal workflow states" icon={Clock3} tone="blue" to="/transactions"/>
        <MetricCard label="Review required" value={data.review_required} note="Manual attention in the workflow" icon={ShieldAlert} tone="amber" to="/transactions?status=REVIEW_REQUIRED"/>
        <MetricCard label="Rejected" value={data.rejected} note="Information exchange was rejected" icon={XCircle} tone="red" to="/transactions?status=REJECTED"/>
        <MetricCard label="Open findings" value={data.open_findings ?? 'N/A'} note={data.open_findings == null ? 'Aggregate unavailable from the current API' : 'Persisted local rule results'} icon={ShieldAlert} tone="amber" to="/risk?resolution=OPEN"/>
        <MetricCard label="Active VASPs" value={data.active_vasps} note={`${data.total_vasps} participant records in scope`} icon={Building2} tone="purple" to="/vasps"/>
      </div>

      <div className="dashboard-insights-grid">
        <Card className="chart-card dashboard-timeline-card">
          <div className="card-heading"><div><span className="section-kicker">PERSISTED STATUS EVENTS</span><h2>Exchange activity</h2></div>
            <label className="period-select"><span className="sr-only">Activity time range</span><select value={period} onChange={(event) => setPeriod(event.target.value)}>{periods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          </div>
          <ActivityTimeline series={data.activity_series}/>
          <p className="chart-footnote">Counts show request starts and terminal workflow events recorded by the gateway. They are not transaction volume or a projected balance.</p>
        </Card>
        <Card className="chart-card dashboard-status-card">
          <div className="card-heading"><div><span className="section-kicker">CURRENT WORKFLOW STATE</span><h2>Exchange status mix</h2></div><Link to="/analytics" className="text-link">Analytics <ArrowRight size={14}/></Link></div>
          <StatusDonut stats={data.status_statistics}/>
        </Card>
      </div>

      <div className="dashboard-ops-strip">
        <Card className="network-overview-card"><div className="ops-card-icon"><Network size={17}/></div><div><span className="section-kicker">VASP NETWORK</span><strong>{data.active_vasps} active directory records</strong><p>External VASP connectivity is not active. Requests are delivered through the local in-process adapter.</p></div><Link className="text-link" to="/vasps">Directory <ArrowRight size={13}/></Link></Card>
        <Card className="quick-actions-card"><span className="section-kicker">QUICK ACTIONS</span><div><Link to="/transactions/new" className="btn btn-secondary btn-sm"><Plus size={14}/> New exchange</Link><Link to="/received" className="btn btn-secondary btn-sm"><Inbox size={14}/> Review inbox</Link><Link to="/analytics" className="btn btn-secondary btn-sm"><Activity size={14}/> Analytics</Link></div></Card>
      </div>

      <div className="dashboard-bottom-grid">
        <Card className="chart-card risk-summary-card"><div className="card-heading"><div><span className="section-kicker">DETERMINISTIC RULE RESULTS</span><h2>Finding severity</h2></div><Link to="/risk" className="text-link">Review findings <ArrowRight size={14}/></Link></div><SeveritySummary stats={data.finding_statistics}/><p className="chart-footnote">Findings and risk scores use configured local rules; they are not AML or sanctions decisions.</p></Card>
        <Card className="activity-card dashboard-recent-card"><div className="card-heading"><div><span className="section-kicker">AUDIT METADATA</span><h2>Recent activity</h2></div><Link to={user?.role === 'ADMIN' ? '/audit' : '/transactions'} className="text-link">Open records <ArrowRight size={14}/></Link></div>
          {data.recent_activities?.length ? <div className="activity-list">{data.recent_activities.slice(0, 6).map((item, index) => <Link className="activity-row" key={`${item.action}-${item.resource_id}-${index}`} to={item.resource_type === 'compliance_request' ? `/transactions/${item.resource_id}` : user?.role === 'ADMIN' ? '/audit' : '/analytics'}>
            <div className="activity-mark"><Activity size={15}/></div><div className="activity-main"><strong>{titleCase(item.action)}</strong><span>{item.transaction_reference || shortId(item.resource_id || '')}{item.sending_vasp && item.receiving_vasp ? ` · ${item.sending_vasp} → ${item.receiving_vasp}` : ` · ${titleCase(item.resource_type)}`}</span></div>
            {item.request_status && <StatusBadge status={item.request_status}/>}<time>{dateTime(item.at)}</time><ArrowRight size={14}/>
          </Link>)}</div> : <EmptyState icon={Activity} title="No recent activity" description="Audit events appear here after an exchange or administrative action."/>}
        </Card>
      </div>
      <div className="dashboard-note"><ShieldAlert size={15}/><span>Information-exchange completion does not approve or execute a blockchain transfer.</span><span className="note-spacer"/><span>Every count is derived from API data visible to your account.</span></div>
      <LiveTransactionDemo/>
    </>}
  </div>
}
