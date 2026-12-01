import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Search, ShieldAlert, ShieldCheck } from 'lucide-react'
import { endpoints } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { Card, EmptyState, ErrorPanel, Loading, Modal, PageHeading, SearchBox, StatusBadge } from '../../components/ui'
import { amount, dateTime, shortId } from '../../utils/format'
import { categoryForFindingType, findingGuidance, scoreBand, SEVERITIES } from './riskPresentation'

const PAGE_SIZE = 25
const severityColors = { LOW: '#68d6a4', MEDIUM: '#67cad3', HIGH: '#e8bd69', CRITICAL: '#f38b91' }

function ScoreGauge({ score }) {
  if (score == null) return <div className="risk-gauge risk-gauge-empty"><span className="risk-gauge-center"><strong>{score === null ? '—' : 'N/A'}</strong><small>{score === null ? 'NO SCORES' : 'NOT RETURNED'}</small></span></div>
  const band = scoreBand(score)
  return <div className={`risk-gauge risk-gauge-${band.toLowerCase()}`} style={{ '--score-angle': `${Number(score) * 3.6}deg` }} aria-label={`Highest local request score is ${score} out of 100, ${band}`}>
    <span className="risk-gauge-center"><strong>{score}</strong><small>{band} · LOCAL RULES</small></span>
  </div>
}

function SeverityDistribution({ stats, onSelect }) {
  if (!stats) return <div className="chart-empty">Finding severity totals are not returned by the current API.</div>
  const total = SEVERITIES.reduce((sum, severity) => sum + Number(stats[severity] || 0), 0)
  return <div className="risk-severity-list">{SEVERITIES.map((severity) => {
    const count = Number(stats[severity] || 0)
    return <button className="risk-severity-row" key={severity} onClick={() => onSelect(severity)}>
      <span className="legend-swatch" style={{ background: severityColors[severity] }}/><span>{severity}</span><strong>{count}</strong>
      <span className="risk-distribution-track" role="progressbar" aria-label={`${severity} findings`} aria-valuemin="0" aria-valuemax={total} aria-valuenow={count}><i style={{ width: total ? `${count / total * 100}%` : '0%', background: severityColors[severity] }}/></span>
    </button>
  })}</div>
}

function FindingMatrix({ matrix, onCellSelect }) {
  if (!matrix) return <div className="chart-empty">Rule category counts are not returned by the current API.</div>
  const rows = Object.entries(matrix).sort(([a], [b]) => a.localeCompare(b))
  if (!rows.length) return <div className="chart-empty">No stored rule results are available for this workspace.</div>
  return <div className="finding-matrix-wrap"><table className="finding-matrix"><thead><tr><th>Configured rule</th>{SEVERITIES.map((severity) => <th key={severity}>{severity.slice(0, 1)}</th>)}</tr></thead><tbody>
    {rows.map(([type, values]) => <tr key={type}><th><span>{type.replaceAll('_', ' ')}</span><small>{categoryForFindingType(type)}</small></th>{SEVERITIES.map((severity) => {
      const count = Number(values[severity] || 0)
      return <td key={severity}><button disabled={!count} onClick={() => onCellSelect(type, severity)} aria-label={`${count} ${severity} ${type} findings`} className={`matrix-cell ${count ? `matrix-${severity.toLowerCase()}` : ''}`}>{count}</button></td>
    })}</tr>)}
  </tbody></table></div>
}

function FindingDetail({ finding, onClose }) {
  if (!finding) return null
  return <Modal title={finding.title} description={`${finding.finding_type.replaceAll('_', ' ')} · deterministic local rule`} onClose={onClose} wide>
    <div className="finding-detail-top"><span className={`risk-level risk-${finding.severity.toLowerCase()}`}>{finding.severity}</span><StatusBadge status={finding.resolution_state}/><span className="chart-label">Request score {finding.risk_score ?? '—'} / 100</span></div>
    <div className="finding-detail-grid">
      <div><span>Transaction reference</span><strong>{finding.transaction_reference || shortId(finding.request_id)}</strong></div>
      <div><span>Exchange route</span><strong>{finding.sending_vasp?.name || 'Sending VASP'} → {finding.receiving_vasp?.name || 'Receiving VASP'}</strong></div>
      <div><span>Asset / amount</span><strong>{amount(finding.amount, finding.asset)}</strong></div>
      <div><span>Network</span><strong>{finding.network || 'UNSPECIFIED'}</strong></div>
      <div><span>Workflow state</span><strong>{finding.request_status?.replaceAll('_', ' ') || 'Not returned'}</strong></div>
      <div><span>Finding created</span><strong>{dateTime(finding.created_at)}</strong></div>
    </div>
    <div className="finding-explanation"><span className="section-kicker">RULE EXPLANATION</span><p>{finding.description}</p><p>{finding.reason}</p></div>
    <div className="finding-guidance"><strong>Suggested operator review</strong><p>{findingGuidance(finding)}</p></div>
    {finding.resolution_note && <div className="finding-resolution-note"><strong>Recorded resolution note</strong><p>{finding.resolution_note}</p><small>{finding.resolved_at ? `Resolved ${dateTime(finding.resolved_at)}` : 'Resolution timestamp unavailable'}</small></div>}
    <p className="settings-help">The gateway presents stored rule results and heuristic scores. It does not make an AML or sanctions determination or take action on a blockchain transfer.</p>
    <div className="modal-actions"><Link className="btn btn-secondary" to={`/transactions/${finding.request_id}`} onClick={onClose}>Open exchange record <ArrowRight size={14}/></Link><button className="btn btn-ghost" onClick={onClose}>Close</button></div>
  </Modal>
}

export default function RiskPage() {
  const [queryParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [severity, setSeverity] = useState(queryParams.get('severity') || '')
  const [resolution, setResolution] = useState(queryParams.get('resolution') || 'OPEN')
  const [findingType, setFindingType] = useState('')
  const [offset, setOffset] = useState(0)
  const [target, setTarget] = useState(null)
  const analyticsData = useLoad(async () => (await endpoints.analytics()).data, [])
  const findingData = useLoad(async () => {
    const params = { limit: PAGE_SIZE, offset }
    if (query.trim()) params.search = query.trim()
    if (severity) params.severity = severity
    if (resolution) params.resolution_state = resolution
    if (findingType) params.finding_type = findingType
    const response = await endpoints.findings(params)
    return { rows: response.data, total: Number(response.headers['x-total-count'] || response.data.length) }
  }, [query, severity, resolution, findingType, offset])
  const rows = findingData.data?.rows || []
  const total = findingData.data?.total || 0
  const metrics = analyticsData.data || {}
  const activeFilters = Boolean(query || severity || findingType || (resolution && resolution !== 'OPEN'))

  function setFilter(setter, value) { setter(value); setOffset(0) }
  function clearFilters() { setQuery(''); setSeverity(''); setResolution(''); setFindingType(''); setOffset(0) }
  function selectMatrixCell(type, selectedSeverity) { setFindingType(type); setSeverity(selectedSeverity); setResolution(''); setOffset(0) }

  return <div className="page-wrap">
    <PageHeading eyebrow="MONITORING / EXPLAINABLE RULES" title="Risk assessment & findings" description="Inspect persisted local rule findings, deterministic score bands, and request context for your visible workspace."/>
    <div className="risk-disclaimer"><AlertTriangle size={17}/><div><strong>Configured local rules only</strong><p>Scores summarize amount thresholds and asset/network catalog checks. No sanctions, AML, blockchain analytics, or external VASP screening is connected.</p></div></div>

    {analyticsData.loading ? <Loading label="Loading scoped risk totals"/> : analyticsData.error ? <ErrorPanel message={analyticsData.error} onRetry={analyticsData.reload}/> : <>
      <div className="risk-overview-grid">
        <Card className="risk-score-card"><div><span className="section-kicker">HIGHEST VISIBLE REQUEST SCORE</span><h2>Local risk score</h2><p>Maximum persisted heuristic score across requests visible to this account.</p></div><ScoreGauge score={metrics.maximum_risk_score}/><Link className="text-link" to="/transactions?risk_band=CRITICAL">Inspect critical score band <ArrowRight size={13}/></Link></Card>
        <Card className="risk-severity-card"><div className="card-heading"><div><span className="section-kicker">PERSISTED COMPLIANCE FINDINGS</span><h2>Severity distribution</h2></div><span className="chart-label">{Object.values(metrics.finding_statistics || {}).reduce((sum, value) => sum + Number(value || 0), 0)} TOTAL</span></div><SeverityDistribution stats={metrics.finding_statistics} onSelect={(value) => { setFilter(setSeverity, severity === value ? '' : value); setResolution('') }}/><p className="chart-footnote">Counts include open and resolved findings. Select a row to filter the list.</p></Card>
        <Card className="risk-band-card"><div className="card-heading"><div><span className="section-kicker">REQUEST SCORES</span><h2>Score bands</h2></div></div>{metrics.risk_statistics ? <div className="risk-band-list">{SEVERITIES.map((band) => <Link key={band} to={`/transactions?risk_band=${band}`} className={`risk-band-row risk-band-${band.toLowerCase()}`}><span>{band}</span><strong>{metrics.risk_statistics[band] ?? 0}</strong></Link>)}</div> : <div className="chart-empty">Score bands are not returned by the current API.</div>}<div className="risk-band-foot">Bands: 0–24 · 25–54 · 55–79 · 80–100</div></Card>
      </div>

      <Card className="finding-matrix-card"><div className="card-heading"><div><span className="section-kicker">SUPPORTED RULE CATEGORIES</span><h2>Rule severity matrix</h2></div><span className="chart-label">SELECT A CELL TO FILTER</span></div><FindingMatrix matrix={metrics.finding_type_statistics} onCellSelect={selectMatrixCell}/><p className="chart-footnote">Only finding types returned by persisted local rule records are shown. Empty cells have no matching records.</p></Card>
    </>}

    <Card className="table-card risk-findings-card"><div className="card-heading risk-list-heading"><div><span className="section-kicker">STORED RULE RESULTS</span><h2>Findings and explanations</h2></div><Link to="/compliance" className="text-link">Compliance center <ArrowRight size={14}/></Link></div>
      <div className="table-toolbar risk-toolbar"><SearchBox value={query} onChange={(value) => { setQuery(value); setOffset(0) }} placeholder="Search rule, reason, reference, or request"/>
        <label className="filter-select"><Search size={14}/><span className="sr-only">Finding severity</span><select aria-label="Filter finding severity" value={severity} onChange={(event) => setFilter(setSeverity, event.target.value)}><option value="">All severities</option>{SEVERITIES.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="filter-select"><ShieldCheck size={14}/><span className="sr-only">Finding status</span><select aria-label="Filter finding status" value={resolution} onChange={(event) => setFilter(setResolution, event.target.value)}><option value="">All states</option><option value="OPEN">Open</option><option value="RESOLVED">Resolved</option></select></label>
        <label className="filter-select"><span className="sr-only">Finding type</span><select aria-label="Filter finding type" value={findingType} onChange={(event) => setFilter(setFindingType, event.target.value)}><option value="">All rules</option>{Object.keys(metrics.finding_type_statistics || {}).map((type) => <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>)}</select></label>
        <button className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear filters</button><span className="record-count">{total} findings</span>
      </div>
      {findingData.loading ? <Loading label="Loading visible findings"/> : findingData.error ? <ErrorPanel message={findingData.error} onRetry={findingData.reload}/> : rows.length ? <>
        <div className="table-scroll"><table className="risk-findings-table"><thead><tr><th>Severity / score</th><th>Rule</th><th>Exchange route</th><th>Explanation</th><th>State</th><th>Created</th><th/></tr></thead><tbody>{rows.map((finding) => <tr key={finding.id}>
          <td><span className={`risk-level risk-${finding.severity.toLowerCase()}`}>{finding.severity}</span><small className="block-subtext">Score {finding.risk_score ?? '—'} / 100</small></td>
          <td><strong>{finding.title}</strong><small className="block-subtext">{finding.finding_type.replaceAll('_', ' ')}</small></td>
          <td><span className="finding-route">{finding.sending_vasp?.name || 'Sending VASP'}<ArrowRight size={12}/>{finding.receiving_vasp?.name || 'Receiving VASP'}<small>{finding.transaction_reference || shortId(finding.request_id)} · {finding.asset} · {finding.network}</small></span></td>
          <td><span className="finding-reason">{finding.description}<small>{finding.reason}</small></span></td><td><StatusBadge status={finding.resolution_state}/></td><td>{dateTime(finding.created_at)}</td>
          <td><button className="row-action" onClick={() => setTarget(finding)}>Details <ArrowRight size={13}/></button></td>
        </tr>)}</tbody></table></div>
        <div className="pagination-row"><span>Showing {offset + 1}–{Math.min(offset + rows.length, total)} of {total}</span><div><button className="btn btn-secondary btn-sm" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button><button className="btn btn-secondary btn-sm" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button></div></div>
      </> : <EmptyState icon={ShieldAlert} title={activeFilters ? 'No findings match these filters' : 'No local rule findings'} description={activeFilters ? 'Clear or adjust the selected filters to view other persisted findings.' : 'The gateway has not stored a matching rule finding for the requests visible to this account.'} action={activeFilters && <button className="btn btn-secondary btn-sm" onClick={clearFilters}>Clear filters</button>}/>}
    </Card>
    <FindingDetail finding={target} onClose={() => setTarget(null)}/>
  </div>
}
