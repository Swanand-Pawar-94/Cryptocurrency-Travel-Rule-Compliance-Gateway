import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowLeftRight, ArrowRight, ArrowUpDown, Box, Filter, Plus, RotateCcw } from 'lucide-react'
import { endpoints } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { useAuth } from '../../context/AuthContext'
import { Card, EmptyState, ErrorPanel, Loading, PageHeading, SearchBox, StatusBadge } from '../../components/ui'
import { amount, dateTime, shortId } from '../../utils/format'
import { buildRequestParams, PAGE_SIZE } from './requestFilters'
import { scoreBand } from '../risk/riskPresentation'
import StatusTimeline from '../../components/StatusTimeline'
import { EXCHANGE_VISUALIZER_PATH } from './visualizerNavigation'

const statuses = ['INITIATED', 'VALIDATING', 'TRANSMITTED', 'ACKNOWLEDGED', 'REVIEW_REQUIRED', 'REJECTED', 'COMPLETED']
const statusOptions = new Set(statuses)
const sortOptions = [['created_at', 'Created'], ['amount', 'Amount'], ['risk_score', 'Risk'], ['status', 'Status'], ['transaction_reference', 'Reference']]

function RiskScore({ score }) {
  if (score == null) return <span className="risk-unavailable">Not assessed</span>
  const band = scoreBand(score)
  return <span className={`risk-score-pill risk-${band.toLowerCase()}`}><strong>{score}</strong><small>{band}</small></span>
}

function FlowPanel({ requestId, detail, loading, error, location }) {
  if (!requestId) return <Card className="flow-panel flow-panel-empty"><div><span className="section-kicker">EXCHANGE ROUTE</span><h2>Select an exchange to inspect its route</h2><p>Choose a row below to view the actual sending VASP, gateway delivery, receiving VASP, and stored status history.</p></div></Card>
  if (loading) return <Card className="flow-panel"><Loading label="Loading selected exchange route"/></Card>
  if (error || !detail) return <Card className="flow-panel"><div className="flow-panel-error"><strong>Exchange route unavailable</strong><span>{error || 'Select a visible request to inspect its stored route.'}</span></div></Card>
  return <Card className="flow-panel">
    <div className="flow-panel-heading"><div><span className="section-kicker">SELECTED EXCHANGE / ROUTE ANALYZER</span><h2>{detail.transaction_reference || `Request ${shortId(detail.request_id)}`}</h2><p>Travel Rule information exchange through the gateway. No blockchain transfer is initiated here.</p></div><div className="flow-current-status"><span>Current status</span><StatusBadge status={detail.status}/><Link className="text-link" to={`/transactions/${detail.request_id}`}>Full record <ArrowRight size={13}/></Link></div></div>
    <div className="transaction-route-overview" aria-label="Selected exchange route">
      <div className="transaction-route-stops"><div><span>SENDING VASP</span><strong>{detail.sending_vasp?.name || detail.sending_vasp?.identifier || 'Not returned'}</strong></div><ArrowRight size={18}/><div><span>NORTHSTAR GATEWAY</span><strong>Information exchange</strong></div><ArrowRight size={18}/><div><span>RECEIVING VASP</span><strong>{detail.receiving_vasp?.name || detail.receiving_vasp?.identifier || 'Not returned'}</strong></div></div>
      <div className="transaction-route-facts"><span><small>Asset / amount</small><strong>{detail.asset || 'N/A'} · {detail.amount ? amount(detail.amount, detail.asset) : 'N/A'}</strong></span><span><small>Network</small><strong>{detail.network || 'Not returned'}</strong></span><span><small>Created</small><strong>{dateTime(detail.created_at)}</strong></span><span><small>Updated</small><strong>{dateTime(detail.updated_at)}</strong></span></div>
      <div className="transaction-route-history"><div><span className="section-kicker">STATUS HISTORY</span><StatusTimeline history={detail.history}/></div><Link className="btn btn-secondary transaction-visualizer-action" to={EXCHANGE_VISUALIZER_PATH} state={{ from: `${location.pathname}${location.search}`, requestId: detail.request_id }}><Box size={15}/> Explore Exchange in 3D <ArrowRight size={14}/></Link></div>
    </div>
  </Card>
}

export default function TransactionsPage() {
  const location = useLocation()
  const [queryParams] = useSearchParams()
  const { user } = useAuth()
  const initialStatus = statusOptions.has(queryParams.get('status')) ? queryParams.get('status') : 'ALL'
  const [query, setQuery] = useState(queryParams.get('q') || '')
  const [search, setSearch] = useState(queryParams.get('q') || '')
  const [status, setStatus] = useState(initialStatus)
  const [direction, setDirection] = useState(queryParams.get('direction') || 'ALL')
  const [riskBandFilter, setRiskBandFilter] = useState(queryParams.get('risk_band') || 'ALL')
  const [sendingVasp, setSendingVasp] = useState('')
  const [receivingVasp, setReceivingVasp] = useState('')
  const [asset, setAsset] = useState('')
  const [createdFrom, setCreatedFrom] = useState('')
  const [createdTo, setCreatedTo] = useState('')
  const [sortBy, setSortBy] = useState('created_at')
  const [sortOrder, setSortOrder] = useState('desc')
  const [showFilters, setShowFilters] = useState(Boolean(queryParams.get('risk_band')))
  const [offset, setOffset] = useState(0)
  const [selectedRequestId, setSelectedRequestId] = useState(queryParams.get('request') || '')

  useEffect(() => {
    setOffset(0)
    const timer = window.setTimeout(() => setSearch(query.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [query])

  const requestData = useLoad(async () => {
    const params = buildRequestParams({ search, status, direction, riskBand: riskBandFilter, sendingVasp, receivingVasp, asset, createdFrom, createdTo, sortBy, sortOrder }, offset)
    const response = await endpoints.requests(params)
    return { rows: response.data, total: Number(response.headers['x-total-count'] || response.data.length) }
  }, [search, status, direction, riskBandFilter, sendingVasp, receivingVasp, asset, createdFrom, createdTo, sortBy, sortOrder, offset])
  const vaspData = useLoad(async () => (await endpoints.vasps({ status: 'ACTIVE' })).data, [])
  const rows = requestData.data?.rows || []
  const total = requestData.data?.total || 0
  const detailData = useLoad(async () => selectedRequestId ? (await endpoints.request(selectedRequestId)).data : null, [selectedRequestId])

  useEffect(() => {
    if (!rows.length) { if (selectedRequestId) setSelectedRequestId(''); return }
    if (!rows.some((row) => row.request_id === selectedRequestId)) setSelectedRequestId(rows[0].request_id)
  }, [rows, selectedRequestId])

  function changeFilter(setter, value) { setter(value); setOffset(0) }
  function changeSort(key) { setSortOrder(sortBy === key ? (sortOrder === 'asc' ? 'desc' : 'asc') : key === 'created_at' ? 'desc' : 'asc'); setSortBy(key); setOffset(0) }
  function clearFilters() { setStatus('ALL'); setDirection('ALL'); setRiskBandFilter('ALL'); setSendingVasp(''); setReceivingVasp(''); setAsset(''); setCreatedFrom(''); setCreatedTo(''); setOffset(0) }
  const activeFilterCount = [status !== 'ALL', direction !== 'ALL', riskBandFilter !== 'ALL', sendingVasp, receivingVasp, asset, createdFrom, createdTo].filter(Boolean).length

  return <div className="page-wrap">
    <PageHeading eyebrow="WORKFLOW / INFORMATION EXCHANGE" title="Transaction flow analyzer" description="Filter and inspect persisted Travel Rule exchange requests. This view does not approve or initiate blockchain transfers." action={<Link to="/transactions/new" className="btn btn-primary"><Plus size={17}/> Initiate exchange</Link>}/>
    <FlowPanel requestId={selectedRequestId} detail={detailData.data} loading={detailData.loading} error={detailData.error} location={location}/>
    <Card className="table-card transaction-table-card"><div className="table-toolbar transaction-toolbar">
      <SearchBox value={query} onChange={(value) => { setQuery(value); setOffset(0) }} placeholder="Search reference, request, asset, or VASP"/>
      <label className="filter-select"><Filter size={15}/><span className="sr-only">Filter status</span><select aria-label="Filter status" value={status} onChange={(event) => changeFilter(setStatus, event.target.value)}><option value="ALL">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label>
      {user?.role !== 'ADMIN' && <label className="filter-select"><ArrowRight size={15}/><span className="sr-only">Filter direction</span><select aria-label="Filter direction" value={direction} onChange={(event) => changeFilter(setDirection, event.target.value)}><option value="ALL">Sent and received</option><option value="SENT">Sent by my VASP</option><option value="RECEIVED">Received by my VASP</option></select></label>}
      <button className={`btn btn-secondary btn-sm filter-toggle ${showFilters ? 'filter-toggle-active' : ''}`} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><Filter size={14}/> Filters {activeFilterCount > 0 && <span>{activeFilterCount}</span>}</button>
      <span className="record-count">{total} records</span>
    </div>
    {showFilters && <div className="advanced-filters">
      <label className="advanced-filter-field"><span>Risk band</span><select value={riskBandFilter} onChange={(event) => changeFilter(setRiskBandFilter, event.target.value)}><option value="ALL">All scores</option>{['CRITICAL','HIGH','MEDIUM','LOW'].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="advanced-filter-field"><span>Sending VASP</span><select value={sendingVasp} onChange={(event) => changeFilter(setSendingVasp, event.target.value)}><option value="">All sending VASPs</option>{(vaspData.data || []).map((vasp) => <option key={vasp.identifier} value={vasp.identifier}>{vasp.name}</option>)}</select></label>
      <label className="advanced-filter-field"><span>Receiving VASP</span><select value={receivingVasp} onChange={(event) => changeFilter(setReceivingVasp, event.target.value)}><option value="">All receiving VASPs</option>{(vaspData.data || []).map((vasp) => <option key={vasp.identifier} value={vasp.identifier}>{vasp.name}</option>)}</select></label>
      <label className="advanced-filter-field"><span>Asset</span><input value={asset} maxLength={16} placeholder="e.g. BTC" onChange={(event) => changeFilter(setAsset, event.target.value)}/></label>
      <label className="advanced-filter-field"><span>From date</span><input type="date" value={createdFrom} onChange={(event) => changeFilter(setCreatedFrom, event.target.value)}/></label>
      <label className="advanced-filter-field"><span>To date</span><input type="date" value={createdTo} onChange={(event) => changeFilter(setCreatedTo, event.target.value)}/></label>
      <button className="btn btn-ghost btn-sm clear-filters" onClick={clearFilters}><RotateCcw size={13}/> Clear filters</button>
    </div>}
    {requestData.loading ? <Loading label="Loading scoped exchange requests"/> : requestData.error ? <ErrorPanel message={requestData.error} onRetry={requestData.reload}/> : rows.length ? <>
      <div className="table-scroll"><table className="flow-table"><thead><tr>{sortOptions.map(([key,label]) => <th key={key} aria-sort={sortBy === key ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}><button className="sort-button" onClick={() => changeSort(key)}>{label}{sortBy === key ? sortOrder === 'asc' ? <ArrowDown size={12}/> : <ArrowUpDown size={12}/> : <ArrowUpDown size={12}/>}</button></th>)}<th>Workflow</th><th>Created</th><th/></tr></thead>
        <tbody>{rows.map((item) => <tr key={item.request_id} className={selectedRequestId === item.request_id ? 'selected-flow-row' : ''}>
          <td><button className="select-request-button" onClick={() => setSelectedRequestId(item.request_id)}>{item.transaction_reference || shortId(item.request_id)}<small>{shortId(item.request_id)}</small></button></td>
          <td><span className="transaction-route"><strong>{item.sending_vasp?.name || item.sending_vasp?.identifier}</strong><ArrowRight size={13}/><strong>{item.receiving_vasp?.name || item.receiving_vasp?.identifier}</strong><small>{item.direction}</small></span></td>
          <td><strong>{amount(item.amount, item.asset)}</strong><small className="block-subtext">{item.asset} · {item.network || 'UNSPECIFIED'}</small></td>
          <td><RiskScore score={item.risk_score}/></td><td><StatusBadge status={item.status}/></td><td>{dateTime(item.created_at)}</td>
          <td><Link to={`/transactions/${item.request_id}`} className="row-action" aria-label="Open exchange record"><ArrowRight size={15}/></Link></td>
        </tr>)}</tbody></table></div>
      <div className="pagination-row"><span>Showing {offset + 1}–{Math.min(offset + rows.length, total)} of {total}</span><div><button className="btn btn-secondary btn-sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button><button className="btn btn-secondary btn-sm" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button></div></div>
    </> : <EmptyState icon={ArrowLeftRight} title="No exchange requests found" description={query || activeFilterCount ? 'No visible requests match these filters. Adjust your search or clear some filters.' : 'No exchange requests are visible to this VASP yet.'} action={!query && !activeFilterCount && <Link className="btn btn-primary btn-sm" to="/transactions/new"><Plus size={15}/> Initiate exchange</Link>}/>}
    </Card>
    <div className="dashboard-note"><span>Routes and risk scores are returned from the scoped gateway API. Acknowledgment records information receipt only.</span></div>
  </div>
}
