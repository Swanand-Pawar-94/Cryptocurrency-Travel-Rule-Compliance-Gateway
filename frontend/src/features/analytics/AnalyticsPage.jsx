import { Activity, BadgeCheck, Building2, Clock3, ShieldAlert, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { endpoints } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { Card, EmptyState, ErrorPanel, Loading, MetricCard, PageHeading } from '../../components/ui'
import StatusDonut from '../../components/charts/StatusDonut'
import ActivityBars from '../../components/charts/ActivityBars'
import { dateTime, shortId, titleCase } from '../../utils/format'
import { useAuth } from '../../context/AuthContext'

const severityColors = { LOW: '#68d6a4', MEDIUM: '#67cad3', HIGH: '#e8bd69', CRITICAL: '#f38b91' }

function DistributionCard({ title, kicker, values, description, unavailableLabel }) {
  const available = values && typeof values === 'object'
  const entries = Object.entries(severityColors).map(([severity, color]) => ({ severity, color, count: Number(values?.[severity] || 0) }))
  const total = available ? entries.reduce((sum, item) => sum + item.count, 0) : 0
  return <Card className="chart-card distribution-card">
    <div className="card-heading"><div><span className="section-kicker">{kicker}</span><h2>{title}</h2></div><span className="chart-label">{available ? `${total} RECORDS` : 'UNAVAILABLE'}</span></div>
    {!available ? <div className="chart-empty">{unavailableLabel}</div> : total === 0 ? <div className="chart-empty">No persisted records are available for this distribution yet.</div> : <>
      <div className="distribution-list">{entries.map(({ severity, color, count }) => <div className="distribution-row" key={severity}>
        <div className="distribution-label"><span className="legend-swatch" style={{ background: color }}/><span>{severity}</span><strong>{count}</strong></div>
        <div className="distribution-track" role="progressbar" aria-label={`${severity} ${title.toLowerCase()}`} aria-valuemin="0" aria-valuemax={total} aria-valuenow={count}><span style={{ width: `${Math.round(count / total * 100)}%`, background: color }}/></div>
      </div>)}</div>
      <p className="chart-footnote">{description}</p>
    </>}
  </Card>
}

export default function AnalyticsPage() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useLoad(async () => (await endpoints.analytics()).data, [])
  return <div className="page-wrap"><PageHeading eyebrow="REPORTING / WORKSPACE TOTALS" title="Analytics" description="Current request, finding, risk, and participant totals provided by persisted gateway records."/>
    {loading ? <Loading/> : error ? <ErrorPanel message={error} onRetry={reload}/> : <>
      <div className="metric-grid analytics-metrics">
        <MetricCard label="Requests" value={data.total_requests} note="Visible to your account" icon={Activity}/>
        <MetricCard label="Completed" value={data.completed} note="Information workflow completed" icon={BadgeCheck} tone="green"/>
        <MetricCard label="Pending" value={data.pending} note="Current workflow statuses" icon={Clock3} tone="blue"/>
        <MetricCard label="Review required" value={data.review_required} note="Manual review queue" icon={ShieldAlert} tone="amber"/>
        <MetricCard label="Rejected" value={data.rejected} note="Terminal exchange status" icon={XCircle} tone="red"/>
        <MetricCard label="Open findings" value={data.open_findings ?? 'N/A'} note={data.open_findings == null ? 'Not returned by the current API' : 'Persisted local rule results'} icon={ShieldAlert} tone="amber"/>
        <MetricCard label="Resolved findings" value={data.resolved_findings ?? 'N/A'} note={data.resolved_findings == null ? 'Not returned by the current API' : 'Administrator resolutions recorded'} icon={BadgeCheck} tone="green"/>
        <MetricCard label="Active VASPs" value={data.active_vasps} note={`${data.total_vasps} visible in directory`} icon={Building2} tone="purple"/>
      </div>
      <div className="dashboard-charts analytics-charts">
        <Card className="chart-card"><div className="card-heading"><div><span className="section-kicker">STATUS MIX</span><h2>Request status</h2></div></div><StatusDonut stats={data.status_statistics}/></Card>
        <Card className="chart-card"><div className="card-heading"><div><span className="section-kicker">CURRENT COUNTS</span><h2>Requests by status</h2></div></div><div className="bar-chart"><ActivityBars stats={data.status_statistics}/></div></Card>
      </div>
      <div className="analytics-distributions">
        <DistributionCard title="Compliance findings" kicker="PERSISTED RULE RESULTS" values={data.finding_statistics} description="Counts include open and resolved findings, grouped by stored severity." unavailableLabel="The current API did not return finding severity counts."/>
        <DistributionCard title="Risk assessments" kicker="DETERMINISTIC SCORE BANDS" values={data.risk_statistics} description="Bands reflect local scores: LOW 0–24, MEDIUM 25–54, HIGH 55–79, CRITICAL 80–100." unavailableLabel="The current API did not return risk assessment counts."/>
      </div>
      <Card className="activity-card"><div className="card-heading"><div><span className="section-kicker">AUDIT METADATA</span><h2>Recent activity</h2></div><span className="chart-label">LATEST EVENTS</span></div>
        {data.recent_activities?.length ? <div className="activity-list">{data.recent_activities.slice(0, 6).map((item, index) => <Link className="activity-row" key={`${item.action}-${item.resource_id}-${index}`} to={item.resource_type === 'compliance_request' ? `/transactions/${item.resource_id}` : user?.role === 'ADMIN' ? '/audit' : '/analytics'}><div className="activity-mark"><Activity size={15}/></div><div className="activity-main"><strong>{titleCase(item.action)}</strong><span>{titleCase(item.resource_type)} · {shortId(item.resource_id || '')}</span></div><time>{dateTime(item.at)}</time></Link>)}</div> : <EmptyState icon={Activity} title="No recent activity" description="Audit events will appear here when this workspace records an exchange."/>}
      </Card>
      <div className="risk-disclaimer"><Activity size={17}/><div><strong>No historical time series is available</strong><p>The API returns current aggregate counts only. Trend charts and VASP-by-VASP activity are not fabricated.</p></div></div>
    </>}
  </div>
}
