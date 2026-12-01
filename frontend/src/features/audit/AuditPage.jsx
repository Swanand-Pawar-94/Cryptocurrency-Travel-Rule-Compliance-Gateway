import { useState } from 'react'
import { ClipboardList, Eye, ShieldAlert } from 'lucide-react'
import { endpoints, apiError } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Card, EmptyState, ErrorPanel, Loading, Modal, PageHeading, SearchBox } from '../../components/ui'
import { dateTime, shortId, titleCase } from '../../utils/format'

const PAGE_SIZE = 50

export default function AuditPage() {
  const { user } = useAuth(); const toast = useToast(); const [query, setQuery] = useState(''); const [action, setAction] = useState(''); const [offset, setOffset] = useState(0); const [selected, setSelected] = useState(null); const [detailLoading, setDetailLoading] = useState(false)
  const { data, loading, error, reload } = useLoad(async () => {
    const params = { limit: PAGE_SIZE, offset }
    if (query.trim()) params.search = query.trim()
    if (action) params.action = action
    const response = await endpoints.audit(params)
    return { rows: response.data, total: Number(response.headers['x-total-count'] || response.data.length) }
  }, [query, action, offset])
  const rows = data?.rows || []; const total = data?.total || 0
  async function openDetails(id) {
    setSelected({ loading: true }); setDetailLoading(true)
    try { setSelected((await endpoints.auditEvent(id)).data) }
    catch (err) { setSelected(null); toast(apiError(err), 'error') }
    finally { setDetailLoading(false) }
  }
  return <div className="page-wrap"><PageHeading eyebrow="GOVERNANCE / EVENT RECORDS" title="Audit trail" description="Searchable, paginated metadata for administrative and exchange workflow events."/>
    {user?.role !== 'ADMIN' ? <div className="risk-disclaimer"><ShieldAlert size={17}/><div><strong>Administrator access required</strong><p>The backend restricts audit access to administrators.</p></div></div> : <Card className="table-card"><div className="table-toolbar"><SearchBox value={query} onChange={(value) => { setQuery(value); setOffset(0) }} placeholder="Search action, actor email, or resource"/><select aria-label="Filter audit action" value={action} onChange={(event) => { setAction(event.target.value); setOffset(0) }}><option value="">All actions</option>{['LOGIN_SUCCEEDED','LOGIN_FAILED','USER_CREATED','VASP_PROFILE_UPDATED','COMPLIANCE_REQUEST_CREATED','LOCAL_ADAPTER_DELIVERED','IDENTITY_PAYLOAD_ACCESSED','RECEIVER_DECISION_ACKNOWLEDGED','RECEIVER_DECISION_REJECTED','COMPLIANCE_FINDING_RESOLVED'].map((item) => <option key={item}>{item}</option>)}</select><span className="record-count">{total} events</span></div>
      {loading ? <Loading label="Loading audit events"/> : error ? <ErrorPanel message={error} onRetry={reload}/> : rows.length ? <><div className="table-scroll"><table><thead><tr><th>Event</th><th>Entity</th><th>Actor</th><th>VASP</th><th>Result</th><th>Timestamp</th><th/></tr></thead><tbody>{rows.map((event) => <tr key={event.id}><td><span className="event-cell"><i/><strong>{titleCase(event.action)}</strong></span><small className="block-subtext">{event.action}</small></td><td>{titleCase(event.resource_type)} · <span className="mono-text">{event.resource_id ? shortId(event.resource_id) : '—'}</span></td><td>{event.actor_email || (event.actor_id ? `User ${event.actor_id}` : 'System')}</td><td>{event.vasp_identifier || (event.vasp_id ? `VASP ${event.vasp_id}` : '—')}</td><td><span className={`user-active-state ${event.result === 'FAILURE' ? 'user-disabled' : 'user-active'}`}>{event.result}</span></td><td>{dateTime(event.at)}</td><td><button className="row-action" onClick={() => openDetails(event.id)}><Eye size={14}/> Details</button></td></tr>)}</tbody></table></div><div className="pagination-row"><span>Showing {offset + 1}–{Math.min(offset + rows.length, total)} of {total}</span><div><button className="btn btn-secondary btn-sm" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button><button className="btn btn-secondary btn-sm" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button></div></div></> : <EmptyState icon={ClipboardList} title="No audit events found" description={query || action ? 'Try a different search or filter.' : 'Audit entries appear as users interact with the gateway.'}/>}</Card>}
    <div className="dashboard-note"><ShieldAlert size={15}/><span>Audit details contain metadata only. Identity payloads, passwords, and token values are excluded.</span></div>
    {selected && <Modal wide title={selected.loading ? 'Loading event details' : titleCase(selected.action)} description={selected.loading ? undefined : `Event ${selected.id} · ${dateTime(selected.at)}`} onClose={() => !detailLoading && setSelected(null)}>{detailLoading ? <Loading label="Loading audit details"/> : <div className="audit-detail-grid"><div><span>Action</span><strong>{selected.action}</strong></div><div><span>Entity</span><strong>{selected.resource_type} · {selected.resource_id || '—'}</strong></div><div><span>Actor</span><strong>{selected.actor_email || (selected.actor_id ? `User ${selected.actor_id}` : 'System')}</strong></div><div><span>VASP</span><strong>{selected.vasp_identifier || '—'}</strong></div><div><span>Result</span><strong>{selected.result}</strong></div><div><span>Context</span><pre>{JSON.stringify(selected.details || {}, null, 2)}</pre></div></div>}</Modal>}
  </div>
}
