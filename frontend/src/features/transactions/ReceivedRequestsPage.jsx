import { useState } from 'react'
import { ArrowRight, Inbox, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { endpoints } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { Card, EmptyState, ErrorPanel, Loading, PageHeading, SearchBox, StatusBadge } from '../../components/ui'
import { amount, dateTime, shortId } from '../../utils/format'

const PAGE_SIZE = 50

export default function ReceivedRequestsPage() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [offset, setOffset] = useState(0)
  const { data, loading, error, reload } = useLoad(async () => {
    const params = { limit: PAGE_SIZE, offset }
    if (query.trim()) params.search = query.trim()
    if (status) params.status = status
    const response = await endpoints.inbox(params)
    return { rows: response.data, total: Number(response.headers['x-total-count'] || response.data.length) }
  }, [query, status, offset])
  const rows = data?.rows || []
  const total = data?.total || 0
  return <div className="page-wrap">
    <PageHeading eyebrow="EXCHANGE WORKFLOW / RECEIVER INBOX" title="Received requests" description="Incoming Travel Rule information delivered to your VASP through the local gateway adapter."/>
    <div className="risk-disclaimer"><Inbox size={17}/><div><strong>Review and decide explicitly</strong><p>Opening a request does not acknowledge it. Receiver decisions update the information exchange workflow only.</p></div></div>
    <Card className="table-card"><div className="table-toolbar"><SearchBox value={query} onChange={(value) => { setQuery(value); setOffset(0) }} placeholder="Search sender, reference, asset, or request"/><select aria-label="Filter received request status" value={status} onChange={(event) => { setStatus(event.target.value); setOffset(0) }}><option value="">Pending receiver action</option><option value="TRANSMITTED">Transmitted</option><option value="REVIEW_REQUIRED">Review required</option></select><span className="record-count">{total} requests</span></div>
      {loading ? <Loading label="Loading received requests"/> : error ? <ErrorPanel message={error} onRetry={reload}/> : rows.length ? <><div className="table-scroll"><table><thead><tr><th>Sender</th><th>Transaction reference</th><th>Asset / amount</th><th>Network</th><th>Validation</th><th>Status</th><th>Received</th><th/></tr></thead><tbody>{rows.map((request) => <tr key={request.request_id}><td><strong>{request.sending_vasp?.name}</strong><small className="block-subtext">{request.sending_vasp?.identifier}</small></td><td><Link className="mono-link" to={`/transactions/${request.request_id}`}>{request.transaction_reference}<small>{shortId(request.request_id)}</small></Link></td><td><strong>{amount(request.amount, request.asset)}</strong></td><td>{request.network || 'UNSPECIFIED'}</td><td><span className="user-active-state user-active"><ShieldCheck size={13}/> VALIDATED</span></td><td><StatusBadge status={request.status}/></td><td>{dateTime(request.created_at)}</td><td><Link className="row-action" to={`/transactions/${request.request_id}`}>Review <ArrowRight size={13}/></Link></td></tr>)}</tbody></table></div><div className="pagination-row"><span>Showing {offset + 1}–{Math.min(offset + rows.length, total)} of {total}</span><div><button className="btn btn-secondary btn-sm" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button><button className="btn btn-secondary btn-sm" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button></div></div></> : <EmptyState icon={Inbox} title="No incoming requests" description="Requests sent to this VASP will appear here after the gateway delivers them."/>}
    </Card>
  </div>
}
