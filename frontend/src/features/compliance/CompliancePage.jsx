import { useState } from 'react'
import { AlertTriangle, BadgeCheck, CheckCircle2, Clock3, Filter, ShieldAlert, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { endpoints, apiError } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Card, EmptyState, ErrorPanel, Loading, Modal, PageHeading, SearchBox, StatusBadge } from '../../components/ui'
import { amount, dateTime, shortId } from '../../utils/format'

const PAGE_SIZE = 50

export default function CompliancePage() {
  const { user } = useAuth(); const toast = useToast()
  const [view, setView] = useState('FINDINGS'); const [query, setQuery] = useState(''); const [severity, setSeverity] = useState(''); const [resolution, setResolution] = useState('OPEN'); const [offset, setOffset] = useState(0); const [target, setTarget] = useState(null); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false)
  const requestData = useLoad(async () => {
    const params = { limit: PAGE_SIZE, offset }
    if (!['FINDINGS', 'ALL_REQUESTS'].includes(view)) params.status = view
    if (query.trim()) params.search = query.trim()
    const [requests, analytics] = await Promise.all([endpoints.requests(params), endpoints.analytics()])
    return { rows: requests.data, total: Number(requests.headers['x-total-count'] || requests.data.length), statuses: analytics.data.status_statistics }
  }, [view, query, offset])
  const findingData = useLoad(async () => {
    const params = { limit: PAGE_SIZE, offset }
    if (query.trim()) params.search = query.trim()
    if (severity) params.severity = severity
    if (resolution) params.resolution_state = resolution
    const response = await endpoints.findings(params)
    return { rows: response.data, total: Number(response.headers['x-total-count'] || response.data.length) }
  }, [query, severity, resolution, offset])
  const active = view === 'FINDINGS' ? findingData : requestData
  const rows = view === 'FINDINGS' ? findingData.data?.rows || [] : requestData.data?.rows || []
  const total = view === 'FINDINGS' ? findingData.data?.total || 0 : requestData.data?.total || 0
  const counts = requestData.data?.statuses || {}
  function switchView(next) { setView(next); setOffset(0) }
  async function resolveFinding() {
    setBusy(true)
    try { await endpoints.resolveFinding(target.id, { note }); toast('Finding resolution recorded.', 'success'); setTarget(null); setNote(''); await findingData.reload() }
    catch (error) { toast(apiError(error), 'error') }
    finally { setBusy(false) }
  }

  return <div className="page-wrap"><PageHeading eyebrow="COMPLIANCE / VALIDATION FINDINGS" title="Compliance center" description="Review deterministic gateway checks, data-validation outcomes, and information-exchange workflow states."/>
    <div className="compliance-tiles"><Card className="compliance-tile tile-amber"><div><ShieldAlert size={18}/><span>Open findings</span></div><strong>{requestData.loading ? '—' : requestData.data?.open_findings ?? 'N/A'}</strong><small>{requestData.data?.open_findings == null && !requestData.loading ? 'Not returned by the current API' : 'Persisted rule results'}</small></Card><Card className="compliance-tile tile-cyan"><div><Clock3 size={18}/><span>Review required</span></div><strong>{requestData.loading ? '—' : counts.REVIEW_REQUIRED ?? 0}</strong><small>Exchange workflow state</small></Card><Card className="compliance-tile tile-red"><div><XCircle size={18}/><span>Rejected exchanges</span></div><strong>{requestData.loading ? '—' : counts.REJECTED ?? 0}</strong><small>Receiver or admin decision</small></Card></div>
    <Card className="table-card"><div className="compliance-toolbar"><div className="tab-row"><button className={`tab-button ${view === 'FINDINGS' ? 'tab-active' : ''}`} onClick={() => switchView('FINDINGS')}>Findings</button>{[['REVIEW_REQUIRED','Review queue'],['ACKNOWLEDGED','Acknowledged'],['REJECTED','Rejected'],['ALL_REQUESTS','All requests']].map(([key,label]) => <button key={key} className={`tab-button ${view === key ? 'tab-active' : ''}`} onClick={() => switchView(key)}>{label}{key !== 'ALL_REQUESTS' && <span>{counts[key] ?? 0}</span>}</button>)}</div>
      <div className="table-toolbar"><SearchBox value={query} onChange={(value) => { setQuery(value); setOffset(0) }} placeholder={view === 'FINDINGS' ? 'Search finding, reference, or request' : 'Search request, asset, reference, or VASP'}/>{view === 'FINDINGS' && <><select aria-label="Filter finding severity" value={severity} onChange={(event) => { setSeverity(event.target.value); setOffset(0) }}><option value="">All severities</option>{['CRITICAL','HIGH','MEDIUM','LOW'].map((item) => <option key={item}>{item}</option>)}</select><select aria-label="Filter finding resolution" value={resolution} onChange={(event) => { setResolution(event.target.value); setOffset(0) }}><option value="">All resolution states</option><option value="OPEN">Open</option><option value="RESOLVED">Resolved</option></select></>}<span className="record-count">{total} results</span></div></div>
      {active.loading ? <Loading label={view === 'FINDINGS' ? 'Loading compliance findings' : 'Loading exchange requests'}/> : active.error ? <ErrorPanel message={active.error} onRetry={active.reload}/> : rows.length ? <><div className="table-scroll">{view === 'FINDINGS' ? <table><thead><tr><th>Finding</th><th>Severity</th><th>Related exchange</th><th>Reason</th><th>Resolution</th><th>Created</th><th/></tr></thead><tbody>{rows.map((finding) => <tr key={finding.id}><td><strong>{finding.title}</strong><small className="block-subtext">{finding.finding_type}</small></td><td><span className={`risk-level risk-${finding.severity.toLowerCase()}`}>{finding.severity}</span></td><td><Link className="mono-link" to={`/transactions/${finding.request_id}`}>{finding.transaction_reference || shortId(finding.request_id)}<small>{finding.asset} · {finding.network} · {amount(finding.amount, finding.asset)}</small></Link></td><td><span className="finding-reason">{finding.reason}</span></td><td><StatusBadge status={finding.resolution_state}/></td><td>{dateTime(finding.created_at)}</td><td>{user?.role === 'ADMIN' && finding.resolution_state === 'OPEN' && <button className="btn btn-secondary btn-sm" onClick={() => { setTarget(finding); setNote('') }}>Resolve</button>}</td></tr>)}</tbody></table> : <table><thead><tr><th>Request</th><th>VASP route</th><th>Asset / amount</th><th>Exchange status</th><th>Created</th><th/></tr></thead><tbody>{rows.map((request) => <tr key={request.request_id}><td><Link className="mono-link" to={`/transactions/${request.request_id}`}>{shortId(request.request_id)}<small>{request.request_id}</small></Link></td><td>{request.sending_vasp?.name} → {request.receiving_vasp?.name}</td><td><strong>{amount(request.amount, request.asset)}</strong><small className="block-subtext">{request.network}</small></td><td><StatusBadge status={request.status}/></td><td>{dateTime(request.created_at)}</td><td><Link className="row-action" to={`/transactions/${request.request_id}`}>Open <span>→</span></Link></td></tr>)}</tbody></table>}</div><div className="pagination-row"><span>Showing {offset + 1}–{Math.min(offset + rows.length, total)} of {total}</span><div><button className="btn btn-secondary btn-sm" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button><button className="btn btn-secondary btn-sm" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button></div></div></> : <EmptyState icon={view === 'FINDINGS' ? BadgeCheck : Filter} title={view === 'FINDINGS' ? 'No findings in this view' : 'No requests in this view'} description={view === 'FINDINGS' ? 'Findings are generated from configured local rules. They do not include external AML or sanctions screening.' : 'The queue reflects current information-exchange status from the gateway API.'}/>}
    </Card><div className="dashboard-note"><AlertTriangle size={15}/><span>Gateway validation and rule findings do not establish legal compliance or approve a blockchain transfer. Receiver decisions are separate workflow events.</span></div>
    {target && <Modal title="Resolve compliance finding" description={`${target.title} · ${target.request_id}`} onClose={() => !busy && setTarget(null)}><p className="modal-copy">Record the operational reason for resolution. This does not erase the original finding.</p><label className="field-label">Resolution note<textarea rows={4} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Describe the review outcome" required/></label><div className="modal-actions"><button className="btn btn-ghost" disabled={busy} onClick={() => setTarget(null)}>Cancel</button><button className="btn btn-primary" disabled={busy || note.trim().length < 3} onClick={resolveFinding}>{busy ? 'Saving…' : 'Record resolution'}<CheckCircle2 size={15}/></button></div></Modal>}
  </div>
}
